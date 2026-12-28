import { environments } from './config.js';
import { esc, button, sw, segment, row, stamp, cover, icon, num } from './ui.js';
import { themes, today, md, schedule, changes, flags } from './model.js';
import { week, stats } from './usage.js';
import { games } from './games.js';
import { shop } from './shop.js';
import { news, plan, rejected } from './messages.js';

export const envTitle = (s) => (s.env === 'test' ? '테스트 서버' : '본 서버');
const note = (s) =>
  s.env === 'test'
    ? '연습용이에요. 실제 사용자에게 보이지 않아요'
    : '저장하면 실제 사용자 앱이 바로 바뀌어요';
const servers = [
  ['test', '테스트 서버'],
  ['production', '본 서버'],
];
const logo = '<img class="logo" alt="모시겜" src="../assets/logo.svg">';
function login(s) {
  const pending = ['checking', 'popup'].includes(s.phase);
  return `<div class="gate"><div class="login">
    <section><img src="../assets/mark.svg" width="44" height="44" alt="모시겜"><div><h1>${envTitle(s)}</h1>${note(s)}</div></section>
    <div><h2>관리페이지 로그인</h2><p>어느 서버를 관리할지 고르고 로그인하세요.</p>
    ${servers.map(([key, label]) => button('env', key, `<b>${label}</b>${key === 'test' ? '바꿔도 실제 사용자에게 보이지 않아요' : '저장하면 실제 사용자 앱이 바뀌어요'}`, `aria-pressed="${s.env === key}" ${s.phase === 'popup' ? 'disabled' : ''}`)).join('')}
    ${s.account ? `<p>${esc(s.account)}</p>` : ''}
    ${s.message ? `<p class="invalid" role="alert">${esc(s.message)}</p>` : ''}
    ${button('login', '', pending ? (s.phase === 'popup' ? 'Google 로그인 대기 중…' : '로그인 확인 중…') : 'Google로 로그인', 'class="primary" ' + (pending ? 'disabled' : ''))}
    ${s.account ? button('logout', '', '로그아웃', 'class="link"') : ''}</div></div></div>`;
}
function devicePreview(s, current) {
  const { maintenance: m, notice: n, games } = s.edit;
  const content = m?.active ? m : n?.active ? n : null;
  const modal = (phone) =>
    content
      ? `<div class="shade"><div><b>${esc(content.localized.ko.title)}</b><p>${esc(content.localized.ko.body)}</p>${m?.active ? `<strong>${esc(m.maintenancePeriod)}</strong>` : `<div class="choices"><b>닫기</b>${!phone && n.showStoreButton ? '<b>상점으로</b>' : ''}</div>`}</div></div>`
      : '';
  return `<section class="preview"><h2>${changes(s).length ? '변경 후 화면 미리보기' : '지금 사용자에게 보이는 화면'}</h2><div class="devices">
    <div class="tablet"><div>${
      current
        ? `<img class="scene" src="../assets/seasonal-${current.id}.png" alt="${themes[current.id]} 로비">`
        : logo +
          `<div class="shelf">${(games ?? [])
            .filter((g) => flags(g).enabled)
            .slice(0, 3)
            .map((g) => cover(g.id))
            .join('')}</div>`
    }${modal(false)}</div></div>
    <div class="phone"><div>${logo}<div class="scanner"></div>${modal(true)}</div></div>
  </div></section>`;
}
const shortcut = (key, text) => button('nav', key, text, 'class="quiet"');
function now(s) {
  const { maintenance: m, notice: n, games, themes: entries } = s.edit;
  const timeline = schedule(entries),
    current = timeline.find((t) => t.enabled && t.startDate <= today());
  const next = timeline.find((t) => t.startDate > today()),
    featured = current || timeline[0];
  const r = s.metrics[7]?.data?.current?.rooms,
    failures = r?.failures?.slice().sort((a, b) => b.count - a.count);
  const top = failures?.[0],
    rejectedCount = rejected(s);
  const reason =
    { room_not_found: '방을 찾지 못함', room_full: '방 정원 초과' }[top?.reason] || top?.reason;
  const task = (type, title, desc, key, label) =>
    row(
      `<div class="task"><span class="${type === 'plan' ? '' : 'warn'}">${icon(type)}</span><div><b>${esc(title)}</b><br>${esc(desc)}</div></div>`,
      type === 'plan'
        ? button('nav', key, label, `class="quiet" data-theme="${next.id}"`)
        : shortcut(key, label),
    );
  const links = [
    [
      'Firebase',
      'https://console.firebase.google.com/project/' + environments[s.env].projectId + '/overview',
    ],
    ['GitHub', 'https://github.com/WarmhanDongne/Mosigame_Management'],
    ['App Store Connect', 'https://appstoreconnect.apple.com/'],
    ['Play Console', 'https://play.google.com/console/'],
    ['Google Play', 'https://play.google.com/store/apps/details?id=com.warmhandongne.msg'],
    ['App Store', 'https://apps.apple.com/kr/app/id6828464086'],
  ];
  const title = s.errors.maintenance
    ? '점검 상태 확인 필요'
    : !s.base.maintenance
      ? '운영 상태 확인 중'
      : s.base.maintenance.active
        ? '점검 중이에요'
        : '정상 운영 중이에요';
  return `<div class="line"><h1 class="headline">${title}</h1><span>${stamp(new Date())} · KST</span></div>
  <div class="split dashboard">${devicePreview(s, current)}
  <section class="quick"><h2>바로 켜고 끄기</h2>
  ${row(`<b>서버 점검</b><br>${!m ? '확인 중' : m.active ? '새 방 만들기와 참가 차단' : '꺼져 있어요. 켜면 새 방을 막아요'}`, sw('maintenance', '서버 점검', m?.active))}
  ${row(`<b>앱 안 공지</b><br>${!n ? '확인 중' : n.active ? esc(n.localized.ko.title) : '꺼져 있어요'}`, sw('notice', '앱 안 공지', n?.active))}
  ${featured ? row(`<b>${themes[featured.id]} 테마</b><br>${md(featured.startDate)} – ${md(featured.endDate)}`, sw(featured.id, themes[featured.id] + ' 테마', entries?.[featured.id]?.enabled, 'season')) : ''}
  ${row(`<b>플레이할 수 있는 게임</b><br>${games ? games.length + '개 중 ' + games.filter((g) => flags(g).enabled).length + '개' : '확인 중'}`, shortcut('games', '게임 관리'))}
  ${button('nav', 'news', '새 소식 쓰기', 'class="primary"')}</section></div>
  <div class="split block"><section><h2>확인할 것</h2>
  ${task('warning', top ? reason + ' · ' + num(top.count, '번') : r ? '기록된 방 오류가 없습니다' : '방 생성·입장 현황', r ? `최근 7일 방 생성 실패 ${num(r.create.failure, '번')} · 입장 실패 ${num(r.join.failure, '번')}` : s.metrics[7]?.error || '통계에서 조회 상태를 확인하세요', 'stats', '통계 보기')}
  ${task('push', s.automatic ? '앱이 보낸 알림 ' + num(rejectedCount, '건') + ' 거절' : '자동 알림 현황', '게임 시작 · 내 차례 · 게임 종료 누적 집계', 'automatic', '소식 보기')}
  ${next ? task('plan', md(next.startDate) + ' ' + themes[next.id] + ' 테마', entries ? (next.enabled ? md(next.endDate) + '까지 적용돼요' : '현재 꺼져 있어요') : '확인 중', 'plan', '일정 보기') : ''}
  </section><section class="week"><h2>최근 7일</h2>${week(s)}</section></div>
  <footer>${links.map(([text, url]) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`).join('')}</footer>`;
}
export function saveBar(s) {
  const items = changes(s);
  return !items.length
    ? s.conflicts.size
      ? button('undo', '', '최신 설정 불러오기', 'class="primary"')
      : ''
    : `<div class="save"><div><b>아직 저장하지 않은 변경 ${items.length}개</b><br>${esc(
        items
          .slice(0, 3)
          .map((i) => i.label + ' ' + i.value)
          .join(' · '),
      )}${items.length > 3 ? ' 외 ' + (items.length - 3) + '개' : ''}</div>${button('undo', '', '되돌리기')}${button('save', '', envTitle(s) + '에 저장', 'class="primary"')}</div>`;
}
export function dialogContent(s, action, items) {
  const push = action === 'push';
  return `<h2 id="dialog-title">${push ? '알림을 지금 보낼까요?' : envTitle(s) + '에 저장할까요?'}</h2><p>${push ? '보낸 뒤에는 취소할 수 없어요.' : note(s)}</p>
    ${items.map((i) => row(esc(i.label), `<b>${esc(i.value)}</b>`)).join('')}
    <div class="actions"><button autofocus data-cancel>돌아가기</button><button class="primary" data-accept>${push ? '지금 보내기' : '저장하기'}</button></div>`;
}
export function view(s, preview) {
  const menu = [
    ['now', '지금 상태'],
    ['games', '게임'],
    ['shop', '상점'],
    ['news', '소식'],
    ['plan', '일정'],
    ['stats', '통계'],
  ];
  const page = ['push', 'history', 'automatic'].includes(s.route) ? 'news' : s.route;
  const banner = preview
    ? '<div class="fixture">미리보기 · 가상 데이터만 사용하며 저장과 발송은 실제로 실행되지 않습니다.</div>'
    : '';
  const names = {
    maintenance: '점검',
    notice: '공지',
    games: '게임',
    themes: '시즌 테마',
    automatic: '자동 알림',
    history: '푸시 기록',
  };
  return (
    banner +
    `<div class="${s.env}">${
      !s.user
        ? login(s)
        : `
  <div class="bar"><div class="wrap">${segment('env', servers, s.env)}<strong>${note(s)}</strong><div class="account">${esc(s.account)}${button('logout', '', '로그아웃', 'class="link"')}</div></div></div>
  <header><div class="wrap">${logo}<nav>${menu.map(([key, text]) => button('nav', key, text + (key === 'now' && s.base.maintenance?.active ? '<small>점검 중</small>' : ''), key === page ? 'aria-current="page"' : '')).join('')}</nav></div></header>
  <main>${Object.entries(s.errors)
    // 판 수 집계 오류는 통계 화면에서만 안내한다.
    .filter(([key]) => key !== 'daily')
    .map(([key, msg]) => `<p role="alert" class="invalid">${names[key]} 조회 실패 · ${esc(msg)}</p>`)
    .join('')}
  ${s.conflicts.size && !s.busy ? '<p class="warn">다른 운영자가 설정을 변경했습니다. 되돌리기를 눌러 최신 상태를 확인하세요.</p>' : ''}
  ${{ now, games, shop, news, plan, stats }[page](s, envTitle(s))}
  <div id="save-area">${saveBar(s)}</div></main>${s.busy ? '<div class="pending" role="status">요청 처리 중…</div>' : ''}`
    }</div>`
  );
}
