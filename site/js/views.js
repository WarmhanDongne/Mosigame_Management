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
  const pending = ['checking', 'popup'].includes(s.phase),
    test = s.env === 'test';
  const art = ['yut', 'pawn', 'puzzle'].map((id) => `<img alt="" src="../assets/login-${id}.webp">`).join('');
  return `<div class="login"><main>${logo}<div>
    <h1>관리페이지</h1><p>관리할 서버를 고르고 로그인하세요</p>
    <div class="servers" role="group" aria-label="서버 고르기">${servers
      .map(([key, label]) =>
        button(
          'env',
          key,
          `<i></i><span><b>${label}</b><br>${key === 'test' ? '연습용이에요. 실제 사용자에게 보이지 않아요' : '저장하면 실제 사용자 앱이 바로 바뀌어요'}</span>`,
          `aria-pressed="${s.env === key}" ${s.phase === 'popup' ? 'disabled' : ''}`,
        ),
      )
      .join('')}</div>
    ${s.message ? `<div class="refused" role="alert"><b>로그인하지 못했어요</b><br>${esc(s.message)}${s.account ? '<br>' + esc(s.account) : ''}</div>` : ''}
    ${button('login', '', pending ? `<i class="spin"></i>${s.phase === 'popup' ? 'Google 창에서 로그인해 주세요' : '권한을 확인하고 있어요'}` : s.account ? '다른 계정으로 로그인' : s.message ? '다시 로그인' : 'Google로 로그인', 'class="enter" ' + (pending ? 'disabled aria-busy="true"' : ''))}
    ${s.account ? button('logout', '', '이 계정에서 로그아웃', 'class="link"') : ''}</div></main>
    <aside aria-hidden="true"><b>${envTitle(s)}</b><strong>${test ? '마음껏 바꿔 봐도<br>괜찮아요' : '지금 사람들이<br>쓰고 있어요'}</strong><div>${art}</div></aside></div>`;
}
function devicePreview(s) {
  const { maintenance: m, notice: n, games, themes: entries } = s.edit;
  const current = schedule(entries).find((t) => t.enabled && t.startDate <= today());
  const content = m?.active ? m : n?.active ? n : null;
  const modal = (phone) =>
    content
      ? `<div class="shade"><div><b>${esc(content.localized.ko.title)}</b><p>${esc(content.localized.ko.body)}</p>${m?.active ? `<strong>${esc(m.maintenancePeriod)}</strong>` : `<div class="choices"><b>닫기</b>${!phone && n.showStoreButton ? '<b>상점으로</b>' : ''}</div>`}</div></div>`
      : '';
  return `<h2>${changes(s).length ? '바꾼 뒤 사용자 화면' : '지금 사용자 화면'}</h2><div class="devices">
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
  </div>`;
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
    `<div class="task"><span>${icon(type)}</span><div><b>${esc(title)}</b><br>${esc(desc)}</div>${
      type === 'plan'
        ? button('nav', key, label, `class="quiet" data-theme="${next.id}"`)
        : shortcut(key, label)
    }</div>`;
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
  const calm = s.base.maintenance && !s.base.maintenance.active && !s.errors.maintenance;
  return [
    `<div class="hero ${calm ? '' : 'off'}"><div><h1>${title}</h1>${stamp(new Date())} · 한국 시간</div>${button('nav', 'news', '새 소식 쓰기', 'class="quiet"')}</div>
  <div class="tasks">
  ${task('warning', top ? reason + ' · ' + num(top.count, '번') : r ? '기록된 방 오류가 없습니다' : '방 생성·입장 현황', r ? `최근 7일 방 생성 실패 ${num(r.create.failure, '번')} · 입장 실패 ${num(r.join.failure, '번')}` : s.metrics[7]?.error || '통계에서 조회 상태를 확인하세요', 'stats', '통계 보기')}
  ${task('push', s.automatic ? '앱이 보낸 알림 ' + num(rejectedCount, '건') + ' 거절' : '자동 알림 현황', '게임 시작 · 내 차례 · 게임 종료 누적 집계', 'automatic', '소식 보기')}
  ${next ? task('plan', md(next.startDate) + ' ' + themes[next.id] + ' 테마', entries ? (next.enabled ? md(next.endDate) + '까지 적용돼요' : '현재 꺼져 있어요') : '확인 중', 'plan', '일정 보기') : ''}
  </div>
  <div class="week">${week(s)}</div>
  <section class="panel quick"><h2>바로 켜고 끄기</h2><div>
  ${row(`<b>서버 점검</b><br>${!m ? '확인 중' : m.active ? '새 방 만들기와 참가 차단' : '꺼져 있어요. 켜면 새 방을 막아요'}`, sw('maintenance', '서버 점검', m?.active))}
  ${row(`<b>앱 안 공지</b><br>${!n ? '확인 중' : n.active ? esc(n.localized.ko.title) : '꺼져 있어요'}`, sw('notice', '앱 안 공지', n?.active))}
  ${featured ? row(`<b>${themes[featured.id]} 테마</b><br>${md(featured.startDate)} – ${md(featured.endDate)}`, sw(featured.id, themes[featured.id] + ' 테마', entries?.[featured.id]?.enabled, 'season')) : ''}
  ${row(`<b>플레이할 수 있는 게임</b><br>${games ? games.length + '개 중 ' + games.filter((g) => flags(g).enabled).length + '개' : '확인 중'}`, shortcut('games', '게임 관리'))}
  </div></section>
  <footer>${links.map(([text, url]) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`).join('')}</footer>`,
    devicePreview(s),
  ];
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
  if (!s.user) return banner + `<div class="${s.env}">${login(s)}</div>`;
  const shown = { now, games, shop, news, plan, stats }[page](s, envTitle(s));
  // 통계만 오른쪽 미리보기 없이 넓게 쓴다.
  const [body, dock] = Array.isArray(shown) ? shown : [shown, page === 'games' ? devicePreview(s) : ''];
  return (
    banner +
    `<div class="console ${s.env} ${dock ? '' : 'wide'}">
  <header>${logo}<nav aria-label="메뉴">${menu.map(([key, text]) => button('nav', key, icon(key) + `<span>${text}</span>` + (key === 'now' && s.base.maintenance?.active ? '<small>점검 중</small>' : ''), key === page ? 'aria-current="page"' : '')).join('')}</nav>
    <div class="server">${segment('env', servers, s.env)}<p>${note(s)}</p><div class="account">${esc(s.account)}${button('logout', '', '로그아웃')}</div></div></header>
  <main>${Object.entries(s.errors)
    .map(([key, msg]) => `<p role="alert" class="refused">${names[key]} 조회 실패 · ${esc(msg)}</p>`)
    .join('')}
  ${s.conflicts.size && !s.busy ? '<p class="warn">다른 운영자가 설정을 변경했습니다. 되돌리기를 눌러 최신 상태를 확인하세요.</p>' : ''}
  ${body}
  <div id="save-area">${saveBar(s)}</div></main>
  ${dock ? `<aside class="dock" aria-label="미리보기">${dock}</aside>` : ''}${s.busy ? '<div class="pending" role="status">요청 처리 중…</div>' : ''}</div>`
  );
}
