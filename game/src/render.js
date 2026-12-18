// DOM rendering for Emberfall: cards, hero bars, boards, and overlays.
import { SIGILS } from './cards.js';

const el = (tag, cls, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
};

export function cardElement(card, opts = {}) {
  const node = el('article', `card ${card.sigil}${card.kind === 'spell' ? ' spell' : ''}`);
  const sigil = SIGILS[card.sigil];
  const wounded = card.maxHp && card.hp < card.maxHp;
  node.innerHTML = `
    <div class="cost" title="Ember cost">${card.cost}</div>
    <div class="sigil" style="color:var(--${card.sigil})" title="${sigil.name} sigil">${sigil.mark}</div>
    <div class="name">${card.name}</div>
    <div class="art" aria-hidden="true">${card.glyph}</div>
    ${card.keyword ? `<div class="kw">${card.keyword.toUpperCase()}</div>` : ''}
    <div class="kind">${sigil.name} ${card.kind}</div>
    <p class="text">${card.text}</p>
    ${card.kind === 'creature'
      ? `<div class="stats"><span class="atk">⚔ ${card.atk}</span><span class="hp${wounded ? ' wound' : ''}">♥ ${card.hp}</span></div>`
      : `<div class="stats"><span class="atk">✧</span><span class="hp">✧</span></div>`}`;
  node.title = `${card.name} — ${card.cost} Ember, ${sigil.name} ${card.kind}. ${card.text}`;
  if (opts.onClick) node.addEventListener('click', opts.onClick);
  return node;
}

export function cardBackElement() {
  return el('article', 'card back', '<span aria-hidden="true">✦</span>');
}

export function heroBar({ name, sub, face, side, handBacks = null, onHeroClick = null }) {
  const bar = el('div', 'hero-bar');
  const portrait = el('div', 'portrait', face);
  if (onHeroClick) {
    portrait.style.cursor = 'pointer';
    portrait.title = `Attack ${name}`;
    portrait.addEventListener('click', onHeroClick);
  }
  bar.append(portrait);
  bar.append(el('div', '', `<div class="hero-name">${name}</div><div class="hero-sub">${sub}</div>`));
  const life = el('div', `life${side.shield > 0 ? ' shielded' : ''}`,
    `<b>♥ ${Math.max(0, side.life)}${side.shield > 0 ? ` +${side.shield}⛨` : ''}</b><span>LIFE${side.shield > 0 ? ' + SHIELD' : ''}</span>`);
  if (onHeroClick) { life.style.cursor = 'pointer'; life.addEventListener('click', onHeroClick); }
  bar.append(life);
  bar.append(el('div', 'glory', `<b>★ ${side.glory}</b><span>GLORY</span>`));
  if (handBacks !== null) {
    const hand = el('div', 'rival-hand');
    for (let i = 0; i < handBacks; i++) hand.append(cardBackElement());
    bar.append(hand);
    bar.append(el('div', 'deck-count', `<b>${side.deck.length}</b>deck`));
  }
  return bar;
}

export function boardRow(units, opts = {}) {
  const row = el('div', 'board-row');
  units.forEach((unit, i) => {
    const node = cardElement(unit, { onClick: opts.onUnit ? () => opts.onUnit(i, unit) : null });
    if (!unit.ready && opts.dimExhausted) node.classList.add('exhausted');
    if (opts.selected === i) node.classList.add('selected');
    if (opts.targetable?.includes(i)) node.classList.add('targetable');
    if (unit.ready && opts.readyGlow) node.classList.add('playable');
    row.append(node);
  });
  for (let i = units.length; i < 4; i++) row.append(el('div', 'slot', '✦'));
  return row;
}

export function emberPips(side) {
  const box = el('div', '');
  box.style.display = 'flex';
  box.style.gap = '4px';
  box.style.alignItems = 'center';
  for (let i = 0; i < side.emberMax; i++) {
    box.append(el('span', `ember${i < side.ember ? ' lit' : ''}`));
  }
  box.append(el('span', '', `&nbsp;${side.ember}/${side.emberMax} Ember`));
  return box;
}

export function floater(stage, text, x, y, colour = '#ffd98a') {
  const node = el('div', 'floater', text);
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  node.style.color = colour;
  stage.append(node);
  setTimeout(() => node.remove(), 1200);
}
