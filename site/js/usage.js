import { esc, button, segment, table, pct, num, duration, stamp, meter } from './ui.js';
import { nameOf } from './model.js';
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

export function week(s) {
  const report = s.metrics[7],
    summary = report?.data?.current?.summary;
  if (!summary)
    return '<p>' + esc(
      report?.error ||
        report?.data?.warnings?.[0] ||
        (report?.data ? '수집된 데이터가 없습니다.' : '통계를 불러오는 중입니다…'),
    ) + '</p>';
  return [
    ['activeUsers', '활성 사용자', '명'],
    ['gameStarts', '시작한 게임', '판'],
    ['normalEndRate', '정상 종료율'],
    ['abandonRate', '중도 종료율'],
  ]
    .map(([key, label, unit]) =>
      `<div>${label}<strong>${unit ? num(summary[key], unit) : pct(summary[key])}</strong><small>${change(summary[key], report.data.previous?.summary?.[key], !unit)}</small></div>`,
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
  )}${button('refresh', '', '새로고침', report?.loading ? 'disabled' : '')}</div>`;
  if (!c)
    return (
      top +
      '<section class="panel"><p>' +
      esc(
        report?.error ||
          d?.warnings?.[0] ||
          (d ? '수집된 데이터가 없습니다.' : '통계를 불러오는 중입니다…'),
      ) +
      '</p></section>'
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
    ['게임 시작', u.gameStarts, null, '전체 게임'],
    ['끝까지 플레이', completed, u.normalEndRate, '시작 대비'],
    ['다시 하기', u.replaySelections, completed ? u.replaySelections / completed : null, '종료 대비'],
  ];
  const comparison = (key) => change(u[key], d.previous?.summary?.[key]);
  return (
    top +
    `${d.status === 'empty' ? '<p class="lead">선택한 기간에 수집된 데이터가 없습니다.</p>' : ''}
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
  <section class="panel"><h2>방을 만들고 다시 하기까지</h2><div class="stages">${stages.map(([label, n, ratio, hint]) => `<div>${label}<strong>${num(n)}</strong>${ratio == null ? '' : meter([ratio])}<small>${hint}${ratio == null ? '' : ' · ' + pct(ratio)}</small></div>`).join('')}</div>
  ${
    r.failures?.length
      ? `<details><summary>방 생성·입장 실패 사유</summary>${table(
          ['구분', '사유', '횟수'],
          r.failures.map((x) => [esc(x.action), esc(x.reason), num(x.count)]),
        )}</details>`
      : ''
  }</section>
  <section class="panel"><h2>게임별 비교</h2>${table(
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
  <div class="two"><section class="panel"><h2>튜토리얼과 룰북</h2>${table(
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
  <section class="panel"><h2>기기와 입장 방법</h2>${[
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
  <p class="lead">조회 ${stamp(d.fetchedAt)} · ${esc(d.warnings?.join(' '))}</p>`
  );
}
