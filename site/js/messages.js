import { esc, button, sw, table, num, icon, stamp } from './ui.js';
import { locales } from './config.js';
import { missing, themes, season, today, day, md, validDate } from './model.js';

function editor(s, kind) {
  const data = kind === 'push' ? s.push : s.edit[kind];
  if (!data) return '<p>내용을 불러오는 중입니다…</p>';
  const list = missing(data),
    maintenance = kind === 'maintenance';
  return `${maintenance ? '' : `<div class="line"><h2>네 언어로 쓰기</h2><b id="completion" class="${list.length ? 'invalid' : ''}">${list.length ? list.join(', ') + ' 입력 필요' : '네 언어 모두 채웠어요'}</b></div>`}
    <div class="languages">${locales
      .map(([lang, name]) => {
        const attrs = `data-lang="${lang}" data-kind="${kind}"`;
        const copy = data.localized[lang];
        return `<div data-language="${lang}" class="${s.lang === lang ? 'selected' : ''}">
        ${button('lang', lang, name, `aria-pressed="${s.lang === lang}"`)}
        <input ${attrs} data-field="title" maxlength="80" aria-label="${name} 제목" placeholder="제목" value="${esc(copy.title)}">
        <textarea ${attrs} data-field="body" rows="1" maxlength="500" aria-label="${name} 본문" placeholder="본문">${esc(copy.body)}</textarea></div>`;
      })
      .join('')}</div>`;
}
export function messagePreview(s) {
  const notice = s.route === 'news',
    data = notice ? s.edit.notice : s.push;
  if (!data) return '';
  const c = data.localized[s.lang],
    title = esc(c.title || '제목'),
    body = esc(c.body || '본문');
  const [close, store] = {
    ko: ['닫기', '상점으로'],
    en: ['Close', 'Store'],
    'zh-Hans': ['关闭', '商店'],
    'zh-Hant': ['關閉', '商店'],
  }[s.lang];
  if (notice)
    return `<div class="paper"><span>${icon('notice')}</span><h2>${title}</h2><p>${body}</p><div class="choices"><b>${close}</b>${data.showStoreButton ? `<b>${store}</b>` : ''}</div></div>`;
  return ['Android', 'iPhone']
    .map(
      (name) =>
        `<b>${name}</b><div class="notification"><img src="../assets/mosigame-favicon.png" alt=""><div><strong>${title}</strong><p>${body}</p></div><small>지금</small></div>`,
    )
    .join('');
}
const eventNames = { gameStarted: '게임 시작', yourTurn: '내 차례', gameFinished: '게임 종료' };
export function rejected(s) {
  return Object.keys(eventNames).reduce((n, k) => n + Number(s.automatic?.[k]?.rejected ?? 0), 0);
}
function result(x) {
  if (x.status === 'sending') return '발송 중';
  if (x.status === 'failed') return '발송 실패';
  if (x.status !== 'completed') return '결과 확인 중';
  return x.total
    ? `${x.failure ? (x.success ? '부분 성공' : '전체 실패') : '전체 성공'} · ${num(x.success)}/${num(x.total)}대`
    : '대상 기기 없음';
}
export function news(s, env) {
  const notice = s.route === 'news',
    n = s.edit.notice;
  return `<h1>소식</h1><div class="channels">
    ${[
      ['news', 'notice', '앱 안 공지', '끌 때까지 앱을 켠 사람에게 보여요'],
      ['push', 'push', '휴대폰 알림', '등록된 휴대폰 전체에 한 번 보내요. 취소할 수 없어요'],
    ]
      .map(([key, img, label, desc]) =>
        button(
          'nav',
          key,
          icon(img) + `<div><b>${label}</b><br>${desc}</div>`,
          `aria-pressed="${(key === 'news') === notice}"`,
        ),
      )
      .join('')}</div>
    <div class="split editor"><section>${editor(s, notice ? 'notice' : 'push')}
    <div class="controls">${
      notice
        ? `<label>${sw('notice', '공지 보여 주기', n?.active)}공지 보여 주기</label><label>${sw('notice', '상점으로 버튼', n?.showStoreButton, 'switch', 'showStoreButton')}상점으로 버튼 <small>태블릿에만 보여요</small></label>`
        : `<label><input type="checkbox" id="agree" data-field="agree" ${s.agreed ? 'checked' : ''}>${env}에 등록된 휴대폰 전체에 바로 가는 걸 확인했어요</label>${button('push', '', '알림 보내기', 'id="send" class="primary" ' + (!s.agreed || missing(s.push).length ? 'disabled' : ''))}`
    }</div>
    </section><aside id="message-preview">${messagePreview(s)}</aside></div>
    <div class="split block history"><section id="history"><h2>보낸 알림</h2>${
      s.history?.length
        ? table(
            ['제목', '보낸 때', 'FCM 수락'],
            s.history.map((x) => [
              esc(x.localized?.ko?.title),
              stamp(x.completedAt ?? x.createdAt),
              result(x),
            ]),
          )
        : s.history
          ? '아직 보낸 알림이 없습니다.'
          : '기록을 불러오는 중입니다…'
    }</section>
    <section id="automatic"><h2>앱이 스스로 보낸 알림</h2>${table(
      ['언제', 'FCM 수락', '거절', '마지막'],
      Object.entries(eventNames).map(([id, name]) => {
        const v = s.automatic?.[id];
        return [name, num(v?.accepted), num(v?.rejected), stamp(v?.lastAttemptAt)];
      }),
    )}</section></div>`;
}

export function timeline(s) {
  const base = today(),
    entries = s.edit.themes;
  const items = Object.keys(themes).map((id) => ({
    id,
    title: themes[id] + ' 테마',
    ...season(id, entries?.[id]),
  }));
  items.push({
    id: 'maintenance',
    title: '서버 점검',
    startDate: s.period?.date,
    endDate: s.period?.date,
  });
  const dates = [base, ...items.flatMap((x) => [x.startDate, x.endDate])].filter(validDate).sort();
  const start = dates[0].slice(0, 7) + '-01',
    last = dates.at(-1);
  const end = new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7), 1)).toISOString().slice(0, 10);
  const x = (d) => (100 * (day(d) - day(start))) / (day(end) - day(start));
  let months = '',
    cursor = start;
  for (let i = 0; cursor < end && i < 1300; i++) {
    const next = new Date(Date.UTC(+cursor.slice(0, 4), +cursor.slice(5, 7), 1))
      .toISOString()
      .slice(0, 10);
    months += `<span style="left:${x(cursor)}%">${i === 0 || cursor.slice(5, 7) === '01' ? cursor.slice(2, 4) + '.' : ''}${+cursor.slice(5, 7)}월</span>`;
    cursor = next;
  }
  return `<div class="scroll"><div class="timeline" style="--rows:${items.length};min-width:${Math.max(900, (+end.slice(0, 4) - +start.slice(0, 4)) * 12 * 58 + (+end.slice(5, 7) - +start.slice(5, 7)) * 58 + 300)}px"><div class="months">${months}</div>
    ${items
      .map(({ id, title, startDate: a, endDate: b }) => {
        const mt = id === 'maintenance',
          on = mt ? s.edit.maintenance?.active : entries?.[id]?.enabled;
        const text = mt ? s.edit.maintenance?.maintenancePeriod || '시간 미입력' : md(a) + ' – ' + md(b);
        return `<div class="event ${s.theme === id ? 'selected' : ''}">${sw(id, title, on, mt ? 'switch' : 'season')}${mt ? `<div><b>${title}</b><br>${esc(text)}</div>` : button('theme', id, `<b>${title}</b><br>${text}`)}
        <div class="track">${validDate(a) && validDate(b) && a <= b ? `<i class="${mt ? 'maint' : ''} ${on ? 'on' : ''}" style="left:${x(a)}%;width:${(100 * (day(b) - day(a) + 1)) / (day(end) - day(start))}%"></i>` : ''}</div></div>`;
      })
      .join('')}<div class="today" style="--x:${x(base)}%"><b>오늘 ${md(base)}</b></div></div></div>`;
}
function input(kind, key, label, value, type = 'date', locked = false) {
  return `<label>${label}<input type="${type}" data-kind="${kind}" data-field="${key}" value="${esc(value)}" ${locked ? 'disabled' : ''} ${type === 'date' ? 'min="2000-01-01" max="2100-12-31"' : ''}></label>`;
}
export function plan(s) {
  const id = s.theme,
    entry = s.edit.themes?.[id],
    dates = season(id, entry),
    p = s.period ?? {};
  return `<h1>일정</h1><div id="timeline">${timeline(s)}</div>
  <div class="split plan"><section><h2>서버 점검</h2>
  <p>점검을 켜고 저장하면 즉시 새 방 만들기와 입장이 차단됩니다. 아래 시간은 안내용이며 자동으로 시작하거나 종료하지 않습니다.</p>
  ${
    s.edit.maintenance
      ? `<div class="fields">${input('period', 'date', '날짜', p.date)}${input('period', 'from', '시작', p.from, 'time')}${input('period', 'to', '끝', p.to, 'time')}</div>
    <p class="warn">안내 창에 표시할 시간 · <b id="period-text">${esc(s.edit.maintenance.maintenancePeriod || '시간을 입력해 주세요')}</b></p>`
      : ''
  }${editor(s, 'maintenance')}</section>
    <aside><h2>${themes[id]} 테마</h2><img class="season" src="../assets/seasonal-${id}.png" alt="${themes[id]} 로비">
    <div class="controls">${sw(id, '올해만 날짜 바꾸기', entry ? !!entry.override : null, 'override')}<div>${Number(dates.year)}년만 날짜 바꾸기<br><small>끄면 매년 행사 앞뒤 3일이에요</small></div></div>
    <div class="fields">${input('dates', 'startDate', '첫날', dates.startDate, 'date', !entry?.override)}${input('dates', 'endDate', '마지막 날', dates.endDate, 'date', !entry?.override)}</div></aside></div>`;
}
