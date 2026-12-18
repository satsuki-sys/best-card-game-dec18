// Emberfall rules engine: pure state transitions plus the rival's brain.
// A side: { life, shield, glory, ember, emberMax, hand[], board[], deck[], fatigue }
import { SIGILS, buildDeck } from './cards.js';

export const BOARD_LIMIT = 4;
export const START_LIFE = 30;

export function createSide(rng) {
  return {
    life: START_LIFE, shield: 0, glory: 0, ember: 0, emberMax: 0,
    hand: [], board: [], deck: buildDeck(rng), fatigue: 0, playedSigils: [],
  };
}

export function createMatch(rng, difficulty = 'cunning') {
  const state = {
    turn: 1, active: 'player', over: null, difficulty,
    player: createSide(rng), rival: createSide(rng), log: [],
  };
  drawCards(state.player, 4);
  drawCards(state.rival, 4);
  startTurn(state, 'player');
  return state;
}

export function drawCards(side, n) {
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (side.deck.length === 0) {
      side.fatigue += 1;
      hurtHero(side, side.fatigue);
      drawn.push(null);
    } else {
      const card = side.deck.pop();
      if (side.hand.length < 7) { side.hand.push(card); drawn.push(card); }
    }
  }
  return drawn;
}

export function startTurn(state, who) {
  const side = state[who];
  state.active = who;
  side.emberMax = Math.min(10, 2 + state.turn);
  side.ember = side.emberMax;
  side.playedSigils = [];
  for (const c of side.board) { c.ready = true; c.sick = false; }
  if (!(who === 'player' && state.turn === 1)) drawCards(side, 1);
  checkOver(state);
}

export function hurtHero(side, amount) {
  const soaked = Math.min(side.shield, amount);
  side.shield -= soaked;
  side.life -= amount - soaked;
  return amount - soaked;
}

export function sigilBonus(attackerSigil, defenderSigil) {
  return SIGILS[attackerSigil]?.beats === defenderSigil ? 2 : 0;
}

export function legalTargets(state, who) {
  const foe = who === 'player' ? state.rival : state.player;
  const guards = foe.board.filter((c) => c.keyword === 'Guard');
  return guards.length ? guards : [...foe.board, 'hero'];
}

export function canPlay(state, who, card) {
  const side = state[who];
  if (state.over || state.active !== who || card.cost > side.ember) return false;
  if (card.kind === 'creature' && side.board.length >= BOARD_LIMIT) return false;
  return true;
}

// Plays a hand card. Spells that need a target pass `target`:
// { side:'player'|'rival', index } for a creature, or { side, hero:true }.
export function playCard(state, who, handIndex, target = null) {
  const side = state[who];
  const foeName = who === 'player' ? 'rival' : 'player';
  const foe = state[foeName];
  const card = side.hand[handIndex];
  if (!card || !canPlay(state, who, card)) return null;
  side.ember -= card.cost;
  side.hand.splice(handIndex, 1);
  const events = [{ type: 'play', who, card }];

  // Resonance: second card of a sigil this turn empowers the whole board.
  const resonance = side.playedSigils.includes(card.sigil);
  side.playedSigils.push(card.sigil);

  if (card.kind === 'creature') {
    const unit = { ...card, maxHp: card.hp, ready: card.keyword === 'Swift', sick: card.keyword !== 'Swift' };
    side.board.push(unit);
    if (card.keyword === 'Mend') { side.life = Math.min(START_LIFE + 10, side.life + 2); events.push({ type: 'heal', who, amount: 2 }); }
  } else if (card.effect === 'burn') {
    events.push(...applyBurn(state, who, target, card.amount));
  } else if (card.effect === 'burnAll') {
    for (const unit of [...foe.board]) events.push(...damageUnit(state, who, foeName, unit, card.amount));
  } else if (card.effect === 'heal') {
    side.life = Math.min(START_LIFE + 10, side.life + card.amount);
    events.push({ type: 'heal', who, amount: card.amount });
  } else if (card.effect === 'shield') {
    side.shield += card.amount;
    events.push({ type: 'shield', who, amount: card.amount });
  } else if (card.effect === 'draw') {
    drawCards(side, card.amount);
    events.push({ type: 'draw', who, amount: card.amount });
  } else if (card.effect === 'ready') {
    const unit = side.board.find((c) => !c.ready) || side.board[0];
    if (unit) { unit.ready = true; unit.sick = false; events.push({ type: 'ready', who, unit }); }
  }

  if (resonance && side.board.length) {
    for (const unit of side.board) { unit.atk += 1; unit.hp += 1; unit.maxHp += 1; }
    side.glory += 2;
    events.push({ type: 'resonance', who, sigil: card.sigil });
  }
  side.glory += card.cost;
  sweepDead(state);
  checkOver(state);
  return events;
}

function applyBurn(state, who, target, amount) {
  if (!target) return [];
  const foeName = who === 'player' ? 'rival' : 'player';
  if (target.hero) {
    const dealt = hurtHero(state[target.side], amount);
    state[who].glory += dealt;
    return [{ type: 'burnHero', who, side: target.side, amount: dealt }];
  }
  const unit = state[target.side].board[target.index];
  if (!unit) return [];
  return damageUnit(state, who, target.side, unit, amount + sigilBonus(state[who].playedSigils.at(-1), unit.sigil) * 0);
}

export function damageUnit(state, who, ownerName, unit, amount) {
  unit.hp -= amount;
  if (who !== ownerName) state[who].glory += amount;
  const events = [{ type: 'damage', owner: ownerName, unit, amount }];
  if (unit.hp <= 0) {
    state[ownerName].board = state[ownerName].board.filter((c) => c !== unit);
    if (who !== ownerName) state[who].glory += 3;
    events.push({ type: 'death', owner: ownerName, unit });
  }
  return events;
}

// Attacker (board index on `who`) strikes a foe creature index or 'hero'.
export function attack(state, who, attackerIndex, target) {
  const side = state[who];
  const foeName = who === 'player' ? 'rival' : 'player';
  const foe = state[foeName];
  const unit = side.board[attackerIndex];
  if (!unit || !unit.ready || state.over || state.active !== who) return null;
  const legal = legalTargets(state, who);
  if (target !== 'hero' && !legal.includes(foe.board[target])) return null;
  if (target === 'hero' && !legal.includes('hero')) return null;
  unit.ready = false;
  const events = [{ type: 'attack', who, unit, target }];
  if (target === 'hero') {
    const dealt = hurtHero(foe, unit.atk);
    side.glory += dealt;
    events.push({ type: 'hitHero', side: foeName, amount: dealt });
  } else {
    const defender = foe.board[target];
    const bonus = sigilBonus(unit.sigil, defender.sigil);
    events.push(...damageUnit(state, who, foeName, defender, unit.atk + bonus));
    if (bonus) events.push({ type: 'advantage', who, sigil: unit.sigil });
    if (defender.hp > 0 || foe.board.includes(defender)) {
      events.push(...damageUnit(state, foeName, who, unit, defender.atk + sigilBonus(defender.sigil, unit.sigil)));
    }
  }
  sweepDead(state);
  checkOver(state);
  return events;
}

function sweepDead(state) {
  for (const name of ['player', 'rival']) {
    state[name].board = state[name].board.filter((c) => c.hp > 0);
  }
}

export function checkOver(state) {
  if (state.rival.life <= 0) state.over = 'player';
  else if (state.player.life <= 0) state.over = 'rival';
  return state.over;
}

// --- Kael's brain: readable priorities the player can learn and counter. ---
export function rivalPlan(state) {
  const me = state.rival;
  const actions = [];
  // 1) Lethal / burn spells at the hero when ahead or when it ends the game.
  // 2) Play the most expensive affordable creature, preferring a Resonance pair.
  // 3) Attack: kill a Guard, trade up, else go for the hero.
  let guard = 0;
  while (!state.over && guard++ < 14) {
    const playable = me.hand
      .map((card, i) => ({ card, i }))
      .filter(({ card }) => canPlay(state, 'rival', card));
    if (!playable.length) break;
    playable.sort((a, b) => scorePlay(state, b.card) - scorePlay(state, a.card));
    const pick = playable[0];
    if (state.difficulty === 'gentle' && Math.random() < 0.35) break;
    const target = spellTarget(state, pick.card);
    if (pick.card.kind === 'spell' && pick.card.effect === 'burn' && !target) break;
    const events = playCard(state, 'rival', pick.i, target);
    if (!events) break;
    actions.push({ kind: 'play', card: pick.card, events });
  }
  guard = 0;
  while (!state.over && guard++ < 8) {
    const idx = me.board.findIndex((c) => c.ready);
    if (idx < 0) break;
    const unit = me.board[idx];
    const target = chooseAttackTarget(state, unit);
    const events = attack(state, 'rival', idx, target);
    if (!events) { unit.ready = false; continue; }
    actions.push({ kind: 'attack', unit, target, events });
  }
  return actions;
}

function scorePlay(state, card) {
  const me = state.rival;
  let score = card.cost * 2;
  if (card.kind === 'creature') score += card.atk + card.hp;
  if (me.playedSigils.includes(card.sigil)) score += 6; // chase Resonance
  if (card.effect === 'burnAll') score += state.player.board.length * 3;
  if (card.effect === 'heal' && me.life > 20) score -= 8;
  if (card.effect === 'ready' && !me.board.some((c) => !c.ready)) score -= 8;
  return score;
}

function spellTarget(state, card) {
  if (card.effect !== 'burn') return null;
  const foe = state.player;
  if (foe.life <= card.amount) return { side: 'player', hero: true };
  const killable = foe.board
    .map((unit, index) => ({ unit, index }))
    .filter(({ unit }) => unit.hp <= card.amount)
    .sort((a, b) => b.unit.atk - a.unit.atk)[0];
  if (killable) return { side: 'player', index: killable.index };
  if (state.difficulty === 'cunning' && foe.board.length === 0) return { side: 'player', hero: true };
  return foe.board.length
    ? { side: 'player', index: foe.board.indexOf([...foe.board].sort((a, b) => b.atk - a.atk)[0]) }
    : { side: 'player', hero: true };
}

function chooseAttackTarget(state, unit) {
  const foe = state.player;
  const legal = legalTargets(state, 'rival');
  const creatures = legal.filter((t) => t !== 'hero');
  const lethal = foe.life + foe.shield <= unit.atk && legal.includes('hero');
  if (lethal) return 'hero';
  // Trade up: kill something bigger that cannot kill us back, or any Guard.
  const good = creatures
    .filter((c) => unit.atk + sigilBonus(unit.sigil, c.sigil) >= c.hp)
    .sort((a, b) => (b.atk + b.cost) - (a.atk + a.cost))[0];
  if (good) return foe.board.indexOf(good);
  if (legal.includes('hero') && (state.difficulty === 'cunning' || !creatures.length)) return 'hero';
  if (creatures.length) return foe.board.indexOf(creatures.sort((a, b) => a.hp - b.hp)[0]);
  return 'hero';
}
