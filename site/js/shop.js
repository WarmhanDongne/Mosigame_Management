import { esc, button, sw, cover, segment, table, panel } from './ui.js';
import { flags, isFree, nameOf } from './model.js';

// 앱의 storeCharacters와 같은 목록·순서다. 서버에 캐릭터 상품 문서가 생기면 조회로 바꾼다.
export const characters = [
  ['eiffel', '삐죽', '에펠탑', '밤이 되면 반짝이는 분위기 메이커', '#fedfe4'],
  ['pyramid', '세모', '피라미드', '무슨 일에도 꿈쩍 않는 버티기 왕', '#feefbb'],
  ['pisa', '기우뚱', '피사의 사탑', '질 듯 말 듯 끝까지 버티는 역전파', '#d6ebff'],
  ['moai', '묵묵', '모아이', '표정을 절대 안 들키는 포커페이스', '#dbe2ea'],
  ['bigben', '째깍', '빅벤', '제한 시간에 유독 강한 스피드파', '#fde0c8'],
  ['liberty', '번쩍', '자유의 여신상', '1등을 향해 횃불을 치켜든 리더', '#d2f6e8'],
  ['windmill', '휘잉', '풍차', '바람 따라 작전도 바뀌는 변덕쟁이', '#dcf3cb'],
  ['cheomseongdae', '총총', '첨성대', '별을 보며 몇 수 앞을 읽는 전략가', '#e3dcff'],
].map(([id, name, sub, line, tint]) => ({
  id,
  name,
  sub,
  line,
  shown: true,
  free: false,
  art: `<img class="cover" alt="" src="../assets/characters/${id}.webp" style="background:${tint}">`,
}));
const gameItem = (g) => {
  const { enabled, storeVisible } = flags(g);
  return {
    id: g.id,
    name: nameOf(g),
    sub: enabled ? '플레이 가능' : '플레이 꺼짐',
    line: enabled ? '태블릿에서 함께 플레이해요' : '곧 플레이할 수 있어요',
    shown: storeVisible,
    free: isFree(g),
    art: cover(g.id),
  };
};
export function shop(s) {
  const isGame = s.shopKind === 'games';
  const goods = isGame ? s.edit.games?.map(gameItem) : characters;
  const head = `<div class="line shop-line"><h1>상점</h1>${segment(
    'shop-kind',
    [
      ['games', '게임'],
      ['characters', '캐릭터'],
    ],
    s.shopKind,
  )}</div><p class="lead">${isGame ? '게임은 태블릿과 휴대폰 상점에서 팔아요' : '캐릭터는 휴대폰 상점에서만 팔아요'}</p>`;
  if (!goods) return [head + panel('', '<p>목록을 불러오는 중입니다…</p>'), ''];
  const shown = goods.filter((x) => x.shown),
    hidden = goods.filter((x) => !x.shown);
  const active = goods.find((x) => x.id === s.shopPick[s.shopKind]) || shown[0] || goods[0];
  const group = (title, list, empty, note = '') =>
    panel(
      `${title} ${list.length}`,
      `${note ? `<small>${note}</small>` : ''}${
      list.length
        ? table(
            isGame ? ['상품', '가격', '진열'] : ['상품', '가격'],
            list.map((x) => [
              button(
                'shop-pick',
                x.id,
                `${x.art}<span><b>${esc(x.name)}</b><br><small>${esc(x.sub)}</small></span>`,
                `class="game ${x.shown ? '' : 'off'}" aria-pressed="${x === active}"`,
              ),
              x.free ? '무료' : '미정',
              ...(isGame
                ? [sw(x.id, x.name + ' 상점 진열', x.shown, 'visibility', 'storeVisible')]
                : []),
            ]),
          )
        : `<p>${empty}</p>`
    }`, 'data-list');
  const lists = isGame
    ? group('진열 중', shown, '진열한 게임이 없어요. 아래에서 진열을 켜 주세요.', '위에 있는 게임이 상점에서 먼저 보여요') +
      group('진열 안 함', hidden, '모든 게임을 진열하고 있어요.')
    : group('앱에 들어 있는 캐릭터', characters, '');
  return [`${head}<div class="shop ${s.shopKind}">${lists}</div>
    <p class="lead">${
      isGame
        ? "가격이 '미정'인 게임은 상점에 '준비 중'으로 보이고 살 수 없어요. 가격과 순서는 아직 여기서 바꿀 수 없어요."
        : '캐릭터 목록은 앱에 들어 있어서 아직 여기서 바꿀 수 없어요. 가격을 정하기 전에는 \'준비 중\'으로 보여요.'
    }</p>`, `<div class="${s.shopKind}">${storefront(isGame, shown, active)}</div>`];
}
// 앱 상점의 둥근 진열대와 같은 계산이다.
function wall(shown, at, span, size, radius, depth) {
  const cells = [];
  for (const lat of [-18, 18, 0])
    for (let n = -span; n <= span; n++) {
      const x = lat === 0 && at >= 0 ? shown[at + n] : null;
      cells.push(
        `<div class="cell ${x && n === 0 ? 'on' : ''}" style="--size:${size}cqw;opacity:${1 - Math.abs(n) * 0.2};transform:perspective(${depth}cqw) translateZ(${-radius}cqw) rotateY(${n * 18}deg) rotateX(${lat}deg) translateZ(${radius}cqw)">${x ? x.art : ''}</div>`,
      );
    }
  return `<div class="wall">${cells.join('')}</div>`;
}
function storefront(isGame, shown, active) {
  const at = shown.indexOf(active),
    now = shown[at];
  const price = now?.free ? '무료' : '준비 중',
    buy = `<i class="${now?.free ? 'open' : ''}">${now?.free ? '받기' : '구매'}</i>`;
  const name = now ? esc(now.name) : '진열하지 않은 상품',
    label = `aria-label="상점 미리보기. ${name}${now ? ' ' + price : ''}"`;
  const tablet = isGame
    ? `<div class="tablet" role="img" ${label}><div>${wall(shown, at, 2, 23.4, 83, 134)}<b class="shop-title">상점</b>${now ? `<div class="shop-buy"><span>${name}<b>${price}</b></span>${buy}</div>` : ''}</div></div>`
    : '';
  return `<section class="storefront"><h2>사용자가 보는 상점</h2><p>${
    now ? '목록에서 상품을 누르면 여기서 볼 수 있어요.' : active ? esc(active.name) + ': 진열하지 않아 상점에 보이지 않아요.' : '상품이 없어요.'
  }</p>${tablet}
    <div class="phone" role="img" ${label}><div><b class="shop-title">상점</b><div class="shop-tabs"><span class="${isGame ? '' : 'on'}">캐릭터</span><span class="${isGame ? 'on' : ''}">게임</span></div>
    ${wall(shown, at, 1, 48, 170, 275)}<h3>${name}</h3><small>${now ? esc(now.line) : ''}</small>
    <div class="thumbs">${shown
      .slice(0, 8)
      .map((x) => `<span class="${x === now ? 'on' : ''}">${x.art}</span>`)
      .join('')}</div>${now ? `<div class="shop-buy"><b>${price}</b>${buy}</div>` : ''}</div></div></section>`;
}
