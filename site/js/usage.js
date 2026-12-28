import { esc, button, segment, row, table, pct, num, duration, stamp, meter } from './ui.js';
import { nameOf, today } from './model.js';
const gameNames = { final_call: '파이널콜', liars_poker: '라이어스', russian_roulette: '러시안 룰렛' };
const count = (value) =>
  value == null ? '—' : new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 }).format(value);
const percent = (value) => (value == null ? '—' : `${count(value * 100)}%`);

export function change(current, previous, rate = false) {
  if (current == null || previous == null) return '비교 자료 없음';
  if (rate) return `${current >= previous ? '+' : ''}${count((current - previous) * 100)}%p`;
  if (previous === 0) return current === 0 ? '변화 없음' : '이전 기간 0 · 증감률 계산 불가';
  return `${current >= previous ? '+' : ''}${count(((current - previous) / previous) * 100)}%`;
}

const serverKeys = ['starts', 'completed', 'abandoned', 'players', 'durationSeconds'];
/**
 * 서버가 센 하루 합계(gameStatsDaily)를 조회 기간으로 묶는다. 기간은 Analytics와 같은 완료된
 * 한국 날짜이고, 오늘 값은 따로 보여 준다.
 */
export function serverUsage(rows, days, now = today()) {
  const before = (n) => new Date(Date.parse(now) - n * 86400000).toISOString().slice(0, 10);
  const collect = (from, to) => {
    const games = {},
      total = {};
    for (const { date, games: byGame } of rows) {
      if (date < from || date > to) continue;
      for (const [id, counts] of Object.entries(byGame ?? {}))
        for (const key of serverKeys) {
          const n = Number(counts?.[key]) || 0;
          games[id] ??= {};
          games[id][key] = (games[id][key] ?? 0) + n;
          total[key] = (total[key] ?? 0) + n;
        }
    }
    const derive = (item) => {
      const x = Object.fromEntries(serverKeys.map((key) => [key, item?.[key] ?? 0]));
      const ended = x.completed + x.abandoned;
      return {
        ...x,
        normalEndRate: x.starts ? x.completed / x.starts : null,
        averageDuration: ended ? x.durationSeconds / ended : null,
        averagePlayers: x.starts ? x.players / x.starts : null,
      };
    };
    return { total: derive(total), game: (id) => derive(games[id]), ids: Object.keys(games) };
  };
  return {
    today: collect(now, now),
    current: collect(before(days), before(1)),
    previous: collect(before(days * 2), before(days + 1)),
    period: { startDate: before(days), endDate: before(1) },
  };
}
function server(s) {
  const section = (body) =>
    `<section class="block"><h2>모든 판 · 서버가 센 값</h2><p>통계 동의와 상관없이 시작한 판을 모두 셉니다. 진행 중에 방을 닫거나 새로 시작하면 중도 종료예요.</p>${body}</section>`;
  if (s.errors.daily)
    return section(
      `<p class="warn">${
        s.errors.daily.includes('permission')
          ? '이 서버에는 아직 판 수 집계가 준비되지 않았어요. 서버 규칙과 함수를 배포하면 보입니다.'
          : '판 수를 불러오지 못했어요. ' + esc(s.errors.daily)
      }</p>`,
    );
  if (!s.daily) return section('<p>판 수를 불러오는 중입니다…</p>');
  if (!s.daily.length) return section('<p>아직 서버가 센 판이 없습니다. 게임을 시작하면 바로 보여요.</p>');
  const { today: now, current, previous, period } = serverUsage(s.daily, s.days);
  const consented = s.metrics[s.days]?.data?.current;
  const share = (starts, all) => (starts == null || !all ? null : starts / all);
  const t = current.total,
    p = previous.total;
  const shared = share(consented?.summary?.gameStarts, t.starts);
  const stages = [
    ['오늘 시작', now.total.starts, null, '지금까지'],
    ['시작한 판', t.starts, null, `이전 ${s.days}일 대비 ${change(t.starts, p.starts)}`],
    ['끝까지 한 판', t.completed, t.normalEndRate, `시작 대비 · ${pct(t.normalEndRate)}`],
    ['중도 종료', t.abandoned, null, `이전 ${s.days}일 대비 ${change(t.abandoned, p.abandoned)}`],
    ['통계에 동의한 판', consented?.summary?.gameStarts, shared, `시작 대비 · ${pct(shared)}`],
  ];
  const catalog = s.edit.games ?? [];
  const ids = [...new Set([...catalog.map((g) => g.id), ...now.ids, ...current.ids])];
  return section(
    `<div class="stages">${stages.map(([label, n, ratio, hint]) => `<div>${label}<strong>${num(n)}</strong>${ratio == null ? '' : meter([ratio])}<small>${hint}</small></div>`).join('')}</div>
  <h3>게임별 판 수</h3>${table(
    ['게임', '오늘 시작', '시작', '이전 대비', '끝까지', '중도 종료', '정상 종료율', '평균 시간', '평균 인원', '동의한 판 비율'],
    ids.map((id) => {
      const g = current.game(id);
      return [
        esc(nameOf(catalog.find((x) => x.id === id) ?? { id, name: gameNames[id] })),
        num(now.game(id).starts),
        num(g.starts),
        change(g.starts, previous.game(id).starts),
        num(g.completed),
        num(g.abandoned),
        pct(g.normalEndRate),
        duration(g.averageDuration),
        num(g.averagePlayers, '명'),
        pct(share(consented?.games?.[id]?.starts, g.starts)),
      ];
    }),
  )}
  <p class="muted">${period.startDate} ~ ${period.endDate} · KST · 오늘 시작만 지금까지의 값입니다.</p>`,
  );
}

export function week(s) {
  const report = s.metrics[7],
    summary = report?.data?.current?.summary;
  if (!summary)
    return esc(
      report?.error ||
        report?.data?.warnings?.[0] ||
        (report?.data ? '수집된 데이터가 없습니다.' : '통계를 불러오는 중입니다…'),
    );
  return [
    ['activeUsers', '활성 사용자', '명'],
    ['gameStarts', '시작한 게임', '판'],
    ['normalEndRate', '정상 종료율'],
    ['abandonRate', '중도 종료율'],
  ]
    .map(([key, label, unit]) =>
      row(
        label,
        `<strong>${unit ? num(summary[key], unit) : pct(summary[key])}</strong><small>${change(summary[key], report.data.previous?.summary?.[key], !unit)}</small>`,
      ),
    )
    .join('');
}
export function stats(s) {
  const report = s.metrics[s.days],
    d = report?.data,
    c = d?.current;
  const top = `<div class="line"><h1>통계</h1><span>${d?.period ? esc(d.period.startDate + ' ~ ' + d.period.endDate) + ' · KST' : ''}</span>${segment(
    'days',
    [
      [7, '최근 7일'],
      [30, '최근 30일'],
    ],
    s.days,
  )}${button('refresh', '', '새로고침', report?.loading ? 'disabled' : '')}</div>${server(s)}`;
  if (!c)
    return (
      top +
      '<p>' +
      esc(
        report?.error ||
          d?.warnings?.[0] ||
          (d ? '수집된 데이터가 없습니다.' : '통계를 불러오는 중입니다…'),
      ) +
      '</p>'
    );
  const { summary: u, rooms: r, games, distributions } = c;
  const entries = Object.entries(games);
  const title = (id) =>
    esc(nameOf(s.edit.games?.find((g) => g.id === id) ?? { id, name: gameNames[id] }));
  const tutorial = (id, source) => c.tutorials.find((t) => t.gameId === id && t.source === source) ?? {};
  const total = (key) => entries.reduce((sum, [, g]) => sum + g[key], 0);
  const completed = total('completed');
  const stages = [
    ['방 만들기', r.create.success, r.create.successRate, num(r.create.attempts, '번 시도')],
    ['방 입장', r.join.success, r.join.successRate, num(r.join.attempts, '번 시도')],
    ['게임 시작', u.gameStarts, null, '동의한 판'],
    ['끝까지 플레이', completed, u.normalEndRate, '시작 대비'],
    ['다시 하기', u.replaySelections, completed ? u.replaySelections / completed : null, '종료 대비'],
  ];
  const comparison = (key) => change(u[key], d.previous?.summary?.[key]);
  return (
    top +
    `<section class="block"><h2>통계에 동의한 기기</h2>${d.status === 'empty' ? '<p>선택한 기간에 수집된 데이터가 없습니다.</p>' : ''}</section>
  <section class="summary">${[
    ['통계에 동의한 활성 사용자', 'activeUsers'],
    ['앱을 켠 횟수', 'sessions'],
    ['한 번에 머문 시간', 'averageSessionDuration'],
  ]
    .map(
      ([label, key]) =>
        `<div>${label}<b>${key === 'averageSessionDuration' ? duration(u[key]) : num(u[key])}</b>이전 ${s.days}일 대비 ${comparison(key)}</div>`,
    )
    .join('')}</section>
  <section class="block"><h2>방을 만들고 다시 하기까지</h2><div class="stages">${stages.map(([label, n, ratio, hint]) => `<div>${label}<strong>${num(n)}</strong>${ratio == null ? '' : meter([ratio])}<small>${hint}${ratio == null ? '' : ' · ' + pct(ratio)}</small></div>`).join('')}</div>
  ${
    r.failures?.length
      ? `<details><summary>방 생성·입장 실패 사유</summary>${table(
          ['구분', '사유', '횟수'],
          r.failures.map((x) => [esc(x.action), esc(x.reason), num(x.count)]),
        )}</details>`
      : ''
  }</section>
  <section class="block"><h2>게임별 비교</h2>${table(
    [
      '게임',
      '시작',
      '정상 종료',
      '중도 종료',
      '정상 종료율',
      '중도 종료율',
      '평균 시간',
      '평균 인원',
      '다시 하기',
      '선택률',
      '성공률',
    ],
    entries.map(([id, g]) => [
      title(id),
      num(g.starts),
      num(g.completed),
      num(g.abandoned),
      pct(g.normalEndRate),
      pct(g.abandonRate),
      duration(g.averageDuration),
      num(g.averagePlayers, '명'),
      num(g.replaySelections),
      pct(g.replaySelectionRate),
      pct(g.replaySuccessRate),
    ]),
  )}</section>
  <div class="split block"><section><h2>튜토리얼과 룰북</h2>${table(
    ['게임', '자동 실행 완료', '다시 보기 완료', '건너뛰기', '룰북', '휴대폰 비중'],
    entries.map(([id, g]) => [
      title(id),
      pct(tutorial(id, 'automatic').completionRate),
      pct(tutorial(id, 'manual').completionRate),
      num(tutorial(id, 'automatic').skipped + tutorial(id, 'manual').skipped),
      num(g.rulebookViews),
      pct(g.phoneRulebookRate),
    ]),
  )}
  <details><summary>튜토리얼 상세</summary>${table(
    ['게임', '실행 방식', '시작', '완료', '건너뛰기'],
    c.tutorials.map((t) => [
      title(t.gameId),
      t.source === 'automatic' ? '자동' : '다시 보기',
      num(t.starts),
      num(t.completed),
      num(t.skipped),
    ]),
  )}</details></section>
  <section><h2>기기와 입장 방법</h2>${[
    distributions.deviceCategory,
    distributions.operatingSystem,
    distributions.appVersion.map((x) => ({ ...x, label: '앱 ' + x.label })),
    [
      { label: 'QR 입장', share: r.qrRate },
      { label: '코드 입력', share: r.codeRate },
    ],
  ]
    .map(
      (items) =>
        `<div class="distribution">${items
          .slice(0, 2)
          .map(
            (x) =>
              `<span>${esc({ mobile: '휴대폰', tablet: '태블릿' }[x.label] || x.label)} ${pct(x.share)}</span>`,
          )
          .join('')}${meter(items.slice(0, 2).map((x) => x.share))}</div>`,
    )
    .join('')}
  <details><summary>기기·버전 전체 보기</summary>${Object.values(distributions)
    .map((items) =>
      table(
        ['종류', '활성 사용자', '비율'],
        items.map((x) => [esc(x.label), num(x.users), pct(x.share)]),
      ),
    )
    .join('')}</details></section></div>
  <p class="muted">조회 ${stamp(d.fetchedAt)} · ${esc(d.warnings?.join(' '))}</p>`
  );
}
