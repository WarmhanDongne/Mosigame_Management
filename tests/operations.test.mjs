import test from 'node:test';
import assert from 'node:assert/strict';
import {
  annual, normalize, changes, validate, command, parsePeriod, formatPeriod, missing, schedule, season, themes,
} from '../site/js/model.js';
import { messagePreview } from '../site/js/messages.js';
import { shop } from '../site/js/shop.js';

function draft() {
  const base = {
    notice: normalize('notice', null),
    maintenance: normalize('maintenance', null),
    themes: normalize('themes', null),
    games: normalize('games', [{ id: 'liars_poker' }, { id: 'final_call' }]),
  };
  return { base, edit: structuredClone(base), errors: {}, conflicts: new Set(), revision: 3 };
}

test('점검 시간만 바꿨을 때 공지와 다른 설정을 보내지 않는다', () => {
  const s = draft();
  s.periodDirty = true;
  s.period = { date: '2026-12-29', from: '01:00', to: '04:00' };
  s.edit.maintenance.maintenancePeriod = formatPeriod(s.period);
  assert.deepEqual(parsePeriod(s.edit.maintenance.maintenancePeriod), s.period);
  assert.deepEqual(changes(s).map(c => c.key), ['maintenance']);
  validate(s, ['maintenance']);
  assert.equal(command(s, 'maintenance')[1].kind, 'maintenance');
  s.period.to = '00:10';
  assert.throws(() => validate(s, ['maintenance']), /점검 날짜/);
});

test('게임 설정은 수정한 게임과 원래 표시 상태만 함께 보낸다', () => {
  const s = draft();
  assert.deepEqual(changes(s), []);
  s.edit.games.find(g => g.id === 'final_call').enabled = false;
  assert.deepEqual(command(s, 'games'), ['updateOperationsGameVisibility', { changes: [{
    id: 'final_call', enabled: false, storeVisible: false, expected: {enabled: true, storeVisible: false},
  }] }]);
  s.conflicts.add('games');
  assert.throws(() => validate(s, ['games']), /서버 변경/);
});

test('새해 기간은 전년 12월부터 계산하며 테마 저장에 원래 버전을 포함한다', () => {
  const s = draft();
  assert.deepEqual(annual('new-year', 2027), { year: 2027, startDate: '2026-12-29', endDate: '2027-01-04' });
  s.edit.themes['new-year'].enabled = true;
  validate(s, ['themes']);
  assert.equal(command(s, 'themes')[1].expectedRevision, 3);
});

test('연도 경계의 테마 중복, 잘못된 날짜와 31일 초과 기간을 차단한다', () => {
  const s = draft();
  s.edit.themes['new-year'].enabled = true;
  const entry = s.edit.themes.christmas;
  entry.enabled = true;
  entry.override = { year: 2026, startDate: '2026-12-26', endDate: '2026-12-29' };
  assert.throws(() => validate(s, ['themes']), /겹칩니다/);
  entry.override.endDate = '2026-12-28';
  validate(s, ['themes']);
  entry.override.endDate = '2027-01-26';
  assert.throws(() => validate(s, ['themes']), /31일/);
  entry.override.endDate = '2027-02-30';
  assert.throws(() => validate(s, ['themes']), /31일/);
});

test('네 언어를 모두 검사하고 미리보기의 HTML 문자를 이스케이프한다', () => {
  const s = draft();
  assert.equal(missing(s.edit.notice).length, 4);
  s.edit.notice.localized.ko = { title: '<script>', body: '테스트' };
  assert.throws(() => validate(s, ['notice']), /English/);
  assert.match(messagePreview({...s, lang:'ko', route:'news'}), /&lt;script&gt;/);
});

test('상점은 진열한 게임을 앱과 같은 순서로 보이고 진열 변경만 저장한다', () => {
  const s = { ...draft(), shopKind: 'games', shopPick: {} };
  s.base.games = normalize('games', [
    { id: 'mafia', order: 2, accessType: 'paid', storeVisible: true },
    { id: 'eleven', order: 1, accessType: 'paid', storeVisible: true, name: '<b>' },
    { id: 'holdem', order: 0 },
  ]);
  s.edit.games = structuredClone(s.base.games);
  const html = shop(s);
  assert.match(html, /진열 중 2[\s\S]*data-key="eleven"[\s\S]*data-key="mafia"[\s\S]*진열 안 함 1[\s\S]*data-key="holdem"/);
  assert.match(html, /&lt;b&gt;/);
  s.edit.games.find(g => g.id === 'mafia').storeVisible = false;
  assert.deepEqual(changes(s), [{ key: 'games', label: 'mafia 상점 진열', value: '끄기' }]);
  assert.equal(command(s, 'games')[0], 'updateOperationsGameVisibility');
  assert.match(shop({ ...s, shopPick: { games: 'mafia' } }), /진열하지 않아/);
  assert.match(shop({ ...s, edit: {} }), /불러오는 중/);
  assert.doesNotMatch(shop({ ...s, shopKind: 'characters' }), /role="switch"/);
});

test('설날·봄·추석은 해마다 맞는 날짜를 쓰고, 표에 없는 해는 비워 둔다', () => {
  assert.deepEqual(annual('seollal', 2027), { year: 2027, startDate: '2027-02-04', endDate: '2027-02-10' });
  assert.deepEqual(annual('spring', 2027), { year: 2027, startDate: '2027-04-02', endDate: '2027-04-08' });
  assert.deepEqual(annual('chuseok', 2028), { year: 2028, startDate: '2028-09-30', endDate: '2028-10-06' });
  assert.deepEqual(annual('chuseok', 2036), { year: 2036, startDate: '', endDate: '' });
  const s = draft();
  for (const id of Object.keys(themes)) s.edit.themes[id].enabled = true;
  s.edit.themes.seollal.override = { year: 2036, startDate: '2036-01-25', endDate: '2036-01-31' };
  validate(s, ['themes']);
  assert.ok(schedule(s.edit.themes).every((item) => item.startDate));
});

test('다음에 올 행사를 보여 준다', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T03:00:00Z') });
  assert.equal(season('seollal', null).startDate, '2027-02-04');
  assert.equal(season('chuseok', null).startDate, '2027-09-12');
  assert.equal(season('christmas', null).startDate, '2026-12-22');
  t.mock.timers.setTime(Date.parse('2027-02-10T03:00:00Z'));
  assert.equal(season('seollal', null).startDate, '2027-02-04');
  t.mock.timers.setTime(Date.parse('2027-02-11T03:00:00Z'));
  assert.equal(season('seollal', null).startDate, '2028-01-24');
});

test('쓰지 않는 새 테마는 보내지 않아 예전 서버에도 저장된다', () => {
  const s = draft();
  s.edit.themes.christmas.enabled = true;
  assert.deepEqual(Object.keys(command(s, 'themes')[1].themes), ['halloween', 'christmas', 'new-year']);
  s.edit.themes.spring.enabled = true;
  s.edit.themes.chuseok.override = { year: 2027, startDate: '2027-09-10', endDate: '2027-09-18' };
  assert.deepEqual(Object.keys(command(s, 'themes')[1].themes), [
    'halloween', 'christmas', 'new-year', 'spring', 'chuseok',
  ]);
  assert.ok(s.edit.themes.seollal);
});
