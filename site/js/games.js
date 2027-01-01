import { esc, button, sw, cover, segment, table, pct, num, duration, meter, row, panel } from './ui.js';
import { flags, isFree, nameOf } from './model.js';
export function games(s) {
  const list = s.edit.games ?? [],
    on = list.filter((g) => flags(g).enabled).length;
  const filtered = list.filter((g) => s.filter === 'all' || flags(g).enabled === (s.filter === 'on'));
  const active = filtered.find((g) => g.id === s.game) || filtered[0];
  const report = s.metrics[7],
    week = report?.data?.current;
  const rows = filtered.map((g) => {
    const f = flags(g),
      name = nameOf(g),
      stats = week?.games[g.id];
    return [
      button(
        'game',
        g.id,
        cover(g.id) + esc(name),
        `class="game ${f.enabled ? '' : 'off'}" aria-pressed="${active === g}"`,
      ),
      sw(g.id, name + ' 플레이', f.enabled, 'visibility', 'enabled'),
      sw(g.id, name + ' 상점 진열', f.storeVisible, 'visibility', 'storeVisible'),
      isFree(g) ? '무료' : '미정',
      num(stats?.starts),
      pct(stats?.normalEndRate),
    ];
  });
  return `<div class="line"><h1>게임</h1>${segment(
    'filter',
    [
      ['all', '전체 ' + list.length],
      ['on', '플레이 중 ' + on],
      ['off', '꺼짐 ' + (list.length - on)],
    ],
    s.filter,
  )}</div>
    ${panel('', `${table(['게임', '플레이', '상점 진열', '가격', '7일 시작', '정상 종료율'], rows)}${rows.length ? '' : s.edit.games ? '해당하는 게임이 없습니다.' : '목록을 불러오는 중입니다…'}`, 'data-list')}
    ${active ? detail(active, week, report) : ''}`;
}
function detail(g, week, report) {
  const info = week?.games[g.id];
  const title = `<h2>${esc(nameOf(g))}</h2><small>${esc(g.id)}<br>최소 버전 ${esc(g.minAppVersion || '없음')}</small>`;
  if (!info)
    return `<section class="panel detail">${cover(g.id)}<div>${title}<p>${esc(report?.error || (report?.data?.warnings?.[0] && !week && report.data.warnings[0]) || (report?.loading ? '통계를 불러오는 중입니다…' : '이 게임은 최근 7일 집계 자료가 없습니다.'))}</p></div></section>`;
  const count = Math.max(info.starts, info.completed + info.abandoned, 1);
  const facts = [
    ['한 판 평균 시간', duration(info.averageDuration)],
    ['한 판 평균 인원', num(info.averagePlayers, '명')],
    ['다시 하기', num(info.replaySelections, '번')],
    [
      '튜토리얼 끝까지 본 비율',
      pct(week.tutorials.find((t) => t.gameId === g.id && t.source === 'automatic')?.completionRate),
    ],
    ['룰북 열람', num(info.rulebookViews, '번')],
  ];
  return `<section class="panel detail">${cover(g.id)}<div>${title}${meter([info.completed / count, info.abandoned / count])}
    ${[
      ['끝까지 했어요', info.completed],
      ['도중에 끝났어요', info.abandoned],
      ['종료 기록 없음', Math.max(0, info.starts - info.completed - info.abandoned)],
    ]
      .map(([k, n]) => `<div class="legend">${k}<b>${num(n, '판')}</b></div>`)
      .join('')}</div>
    <div class="facts">${facts.map(([k, v]) => row(k, `<b>${v}</b>`)).join('')}</div></section>`;
}
