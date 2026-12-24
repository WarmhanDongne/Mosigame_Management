export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const button = (action, key, text, attrs = '') =>
  `<button type="button" data-action="${action}" data-key="${esc(key)}" ${attrs}>${text}</button>`;
export const sw = (key, label, on, action = 'switch', field = 'active') =>
  button(
    action,
    key,
    '<i></i>',
    `class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" data-field="${field}" ${on == null ? 'disabled' : ''}`,
  );
export const segment = (action, items, active) =>
  `<div class="segment">${items.map(([key, name]) => button(action, key, esc(name), `aria-pressed="${key === active}"`)).join('')}</div>`;
export const row = (a, b) => `<div class="row"><div>${a}</div>${b}</div>`;
export const table = (headers, rows) =>
  `<div class="scroll"><table><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map(
      (cols) =>
        `<tr><th scope="row">${cols[0]}</th>${cols
          .slice(1)
          .map((c) => `<td>${c}</td>`)
          .join('')}</tr>`,
    )
    .join('')}</tbody></table></div>`;
export const num = (n, unit = '') =>
  n == null ? '—' : Number(n).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + unit;
export const pct = (n) => (n == null ? '—' : num(n * 100, '%'));
export const duration = (n) =>
  n == null
    ? '—'
    : (n >= 60 ? Math.floor(Math.round(n) / 60) + '분 ' : '') + (Math.round(n) % 60) + '초';
export const stamp = (d) =>
  d
    ? new Date(d.toDate?.() ?? d).toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
    : '—';
export const meter = (values) =>
  `<div class="meter">${values.map((n) => `<i style="width:${Math.min(100, Math.max(0, Number(n || 0) * 100))}%"></i>`).join('')}</div>`;
export const icon = (key) =>
  `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${
    {
      warning: 'M12 3 2 21h20L12 3zM12 10v4m0 3v.1',
      notice: 'M3 5h18v14H3zM7 10h10M7 14h6',
      push: 'M5 17h14l-2-3V9a5 5 0 0 0-10 0v5zM10 20h4',
      plan: 'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4',
    }[key]
  }"/></svg>`;
const covers = [
  'liars_poker',
  'final_call',
  'eleven',
  'russian_roulette',
  'mafia',
  'holdem',
  'yut',
  'strategy_yut',
  'strategy_yut_edition',
];
export function cover(id) {
  return `<img class="cover" alt="" src="../assets/${covers.includes(id) ? 'covers/' + id + (id.startsWith('strategy') ? '.png' : '.webp') : 'logo.svg'}">`;
}
