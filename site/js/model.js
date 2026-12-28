import { defaults, locales } from './config.js';
export const themes = {
  halloween: '할로윈',
  christmas: '크리스마스',
  'new-year': '새해',
  seollal: '설날',
  spring: '벚꽃 봄',
  chuseok: '추석',
};
// 나중에 더한 테마다. 아직 모르는 서버가 있어 쓰지 않을 때는 보내지 않는다.
const addedThemes = ['seollal', 'spring', 'chuseok'];
const fixedDates = { halloween: '10-31', christmas: '12-25', 'new-year': '01-01', spring: '04-05' };
// 음력 명절의 양력 날짜(한국)다. 앱·서버와 같은 표이고, 표에 없는 해는 자동으로 켜지지 않는다.
const lunarDates = {
  seollal: {
    2026: '02-17', 2027: '02-07', 2028: '01-27', 2029: '02-13', 2030: '02-03',
    2031: '01-23', 2032: '02-11', 2033: '01-31', 2034: '02-19', 2035: '02-08',
  },
  chuseok: {
    2026: '09-25', 2027: '09-15', 2028: '10-03', 2029: '09-22', 2030: '09-12',
    2031: '10-01', 2032: '09-19', 2033: '09-08', 2034: '09-27', 2035: '09-16',
  },
};
export const nameOf = (row) => row.localizedNames?.ko || row.name || row.id;
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const flags = ({ enabled, storeVisible }) => ({
  enabled: enabled ?? true,
  storeVisible: storeVisible === true,
});
// 앱의 bundledFreeGameIds와 같은 기준이다.
export const isFree = (g) =>
  ['liars_poker', 'final_call', 'holdem'].includes(g.id) || g.accessType !== 'paid';
export const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
export const day = (d) => Date.parse(d) / 86400000;
export const md = (d) => (d ? Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8)) + '일' : '미정');
export function annual(id, year) {
  const fixed = fixedDates[id] ?? lunarDates[id]?.[year];
  if (!fixed) return { year, startDate: '', endDate: '' };
  const center = day(year + '-' + fixed);
  const date = (delta) => new Date((center + delta) * 86400000).toISOString().slice(0, 10);
  return { year, startDate: date(-3), endDate: date(3) };
}
export function season(id, entry) {
  const year = Number(today().slice(0, 4));
  if (entry?.override) return entry.override;
  // 설날·봄·추석은 진행 중이거나 다음에 올 날짜를 보여 준다.
  if (addedThemes.includes(id))
    return annual(id, year).endDate >= today() ? annual(id, year) : annual(id, year + 1);
  // 연말 행사를 10월부터 이듬해 1월까지 한 묶음으로 표시한다.
  const target = year - Number(today().slice(5, 7) === '01') + Number(id === 'new-year');
  return annual(id, target);
}
export function windowAt(id, entry, year) {
  return entry?.override?.year === year ? entry.override : annual(id, year);
}
export function schedule(entries) {
  const year = Number(today().slice(0, 4));
  return Object.keys(themes)
    .flatMap((id) => {
      const e = entries?.[id];
      return [year - 1, year, year + 1, year + 2].map((y) => ({
        id,
        enabled: e?.enabled,
        ...windowAt(id, e, y),
      }));
    })
    .filter((item) => item.endDate >= today())
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}
export function normalize(key, value) {
  if (key === 'games')
    return value.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.id.localeCompare(b.id));
  if (key === 'themes')
    return Object.fromEntries(
      Object.keys(themes).map((id) => {
        const t = value?.themes?.[id];
        return [id, { enabled: t?.enabled === true, override: t?.override ?? null }];
      }),
    );
  const data = structuredClone(defaults[key]);
  data.active = value?.active === true;
  if (key === 'maintenance') data.maintenancePeriod = value?.maintenancePeriod ?? '';
  else data.showStoreButton = value?.showStoreButton !== false;
  for (const [lang] of locales) {
    const copy = value?.localized?.[lang];
    if (copy) data.localized[lang] = { title: copy.title ?? '', body: copy.body ?? '' };
  }
  return data;
}
export const validDate = (d) =>
  /^20\d\d-|^2100-/.test(d) &&
  Number.isFinite(day(d)) &&
  new Date(Date.parse(d)).toISOString().slice(0, 10) === d;
export function parsePeriod(text) {
  const m = text?.match(/^(?:(\d{4})년\s*)?(\d+)월\s*(\d+)일\s*(\d\d:\d\d)\s*[-–~]\s*(\d\d:\d\d)/);
  if (!m) return { date: '', from: '', to: '' };
  return {
    date: (m[1] || today().slice(0, 4)) + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0'),
    from: m[4],
    to: m[5],
  };
}
export function formatPeriod({ date, from, to }) {
  return date && from && to
    ? date.slice(0, 4) + '년 ' + md(date) + ' ' + from + '–' + to + ' (KST)'
    : '';
}
export const missing = (data) =>
  locales
    .filter(([lang]) => !data.localized[lang].title.trim() || !data.localized[lang].body.trim())
    .map(([, name]) => name);
export function changes(s) {
  const result = [];
  const add = (key, label, value) => result.push({ key, label, value });
  const flip = (key, label, on) => add(key, label, on ? '켜기' : '끄기');
  for (const [key, title] of [
    ['notice', '앱 안 공지'],
    ['maintenance', '서버 점검'],
  ]) {
    const a = s.base[key],
      b = s.edit[key];
    if (!a) continue;
    if (a.active !== b.active) flip(key, title, b.active);
    if (a.showStoreButton !== b.showStoreButton) flip(key, '공지의 상점으로 버튼', b.showStoreButton);
    if (!same(a.localized, b.localized)) add(key, title + ' 문구', '수정');
    if (key === 'maintenance' && (a.maintenancePeriod !== b.maintenancePeriod || s.periodDirty))
      add(key, '점검 시간', b.maintenancePeriod || '미입력');
  }
  for (const g of s.edit.games ?? []) {
    const original = s.base.games.find((x) => x.id === g.id);
    for (const [k, label] of [
      ['enabled', '플레이'],
      ['storeVisible', '상점 진열'],
    ]) {
      if (flags(g)[k] !== flags(original)[k]) flip('games', nameOf(g) + ' ' + label, flags(g)[k]);
    }
  }
  for (const [id, e] of Object.entries(s.edit.themes ?? {})) {
    const a = s.base.themes[id],
      title = themes[id] + ' 테마';
    if (a.enabled !== e.enabled) flip('themes', title, e.enabled);
    if (!same(a.override, e.override))
      add(
        'themes',
        title + ' 날짜',
        e.override ? e.override.startDate + ' ~ ' + e.override.endDate : '기본값',
      );
  }
  return result;
}
export function validate(s, keys) {
  for (const key of keys) {
    if (s.errors[key] || s.conflicts.has(key))
      throw Error('서버 변경이나 조회 오류가 있습니다. 되돌리기로 최신 설정을 확인해 주세요.');
    const data = s.edit[key];
    if (key === 'notice' || key === 'maintenance') {
      const list = missing(data);
      if (list.length)
        throw Error(
          (key === 'notice' ? '공지' : '점검') + ' 제목과 본문을 채워 주세요. ' + list.join(', '),
        );
      if (
        key === 'maintenance' &&
        ((data.active && !data.maintenancePeriod.trim()) ||
          (s.periodDirty &&
            (!formatPeriod(s.period) || !validDate(s.period.date) || s.period.from >= s.period.to)))
      )
        throw Error('일정에서 점검 날짜와 시작·종료 시간을 확인해 주세요.');
    }
    if (key === 'themes') validateThemes(data);
  }
}
// 서버와 같은 연말·연초 경계로 검사해서 일부 항목을 저장한 뒤 겹침이 발견되는 일을 막는다.
function validateThemes(data) {
  const years = new Set();
  for (const entry of Object.values(data)) {
    const o = entry.override;
    if (
      o &&
      (!validDate(o.startDate) ||
        !validDate(o.endDate) ||
        o.startDate > o.endDate ||
        day(o.endDate) - day(o.startDate) > 30)
    )
      throw Error('시즌 테마 기간은 1~31일로 설정해 주세요.');
    if (o)
      for (const d of [o.startDate, o.endDate]) {
        const y = Number(d.slice(0, 4));
        years.add(y - 1);
        years.add(y);
        years.add(y + 1);
      }
  }
  const windows = [...years]
    .flatMap((year) =>
      Object.entries(data)
        .filter(([, entry]) => entry.enabled)
        .map(([id, entry]) => windowAt(id, entry, year)),
    )
    .filter((w) => w.startDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  if (windows.some((w, i) => i > 0 && w.startDate <= windows[i - 1].endDate))
    throw Error('시즌 테마 기간이 서로 겹칩니다.');
}
export function command(s, key) {
  const data = structuredClone(s.edit[key]);
  if (key === 'games') {
    const changes = data.flatMap((row) => {
      const expected = flags(s.base.games.find((g) => g.id === row.id));
      return same(flags(row), expected) ? [] : [{ id: row.id, ...flags(row), expected }];
    });
    return ['updateOperationsGameVisibility', { changes }];
  }
  if (key === 'themes') {
    // 보내지 않은 새 테마는 서버가 꺼진 것으로 본다.
    for (const id of addedThemes) if (!data[id].enabled && !data[id].override) delete data[id];
    return ['updateSeasonalThemes', { themes: data, expectedRevision: s.revision }];
  }
  if (!data.maintenancePeriod) delete data.maintenancePeriod;
  return ['updatePlatformAnnouncement', { kind: key, ...data }];
}
