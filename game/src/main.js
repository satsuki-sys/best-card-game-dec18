// Emberfall controller: screens, input (mouse + keyboard), rival turns, shot states.
import { byId, seededRng } from './cards.js';
import { attack, canPlay, createMatch, legalTargets, playCard, rivalPlan, startTurn } from './engine.js';
import { boardRow, cardElement, emberPips, floater, heroBar } from './render.js';
import { sfx, toggleMute } from './sound.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
let difficulty = 'cunning';
let state = null;
let selected = null; // { type:'hand'|'board', index }
let busy = false;
let message = '';

function show(screen) {
  $('screen-title').classList.toggle('hidden', screen !== 'title');
  $('screen-game').classList.toggle('hidden', screen !== 'game');
}

function setMessage(text) { message = text; }

function unitFrom(id, hp, atkBoost = 0, ready = true) {
  const base = byId[id];
  return { ...base, atk: base.atk + atkBoost, hp, maxHp: base.hp + atkBoost, ready, sick: !ready };
}

// A rich, deterministic mid-duel used for screenshots (?shot=battle|win|loss).
function stagedMatch(end = null) {
  const s = createMatch(seededRng(20261218), difficulty);
  s.turn = 6;
  s.player.life = 22; s.player.shield = 3; s.player.glory = 14;
  s.player.ember = 7; s.player.emberMax = 8;
  s.player.board = [unitFrom('pyreknight', 3, 1), unitFrom('brinewarden', 4), unitFrom('zephyrfox', 2)];
  s.player.hand = ['emberlord', 'kindle', 'stormdancer', 'aegis', 'undertow'].map((id) => ({ ...byId[id] }));
  s.rival.life = 17; s.rival.glory = 11; s.rival.ember = 0; s.rival.emberMax = 8;
  s.rival.board = [unitFrom('magmaback', 4), unitFrom('runegolem', 5), unitFrom('stormdancer', 1)];
  s.rival.hand = s.rival.hand.slice(0, 4);
  s.active = 'player';
  if (end === 'win') { s.rival.life = 0; s.player.glory = 38; s.over = 'player'; }
  if (end === 'loss') { s.player.life = 0; s.player.shield = 0; s.rival.glory = 41; s.over = 'rival'; }
  return s;
}

function render() {
  if (!state) return;
  const mine = state.active === 'player' && !state.over && !busy;
  const targetIdx = selected && mine
    ? legalTargets(state, 'player').filter((t) => t !== 'hero').map((u) => state.rival.board.indexOf(u))
    : [];
  const heroTargetable = selected && mine && legalTargets(state, 'player').includes('hero');

  $('rival-bar').replaceChildren(...heroBar({
    name: 'Kael the Ashen', sub: `RIVAL DUELIST · ${difficulty.toUpperCase()}`, face: '♛',
    side: state.rival, handBacks: state.rival.hand.length,
    onHeroClick: heroTargetable ? () => strikeHero() : null,
  }).childNodes);
  $('rival-board').replaceChildren(...boardRow(state.rival.board, {
    targetable: targetIdx, onUnit: (i) => strikeUnit(i),
  }).childNodes);
  $('player-board').replaceChildren(...boardRow(state.player.board, {
    dimExhausted: true, readyGlow: mine,
    selected: selected?.type === 'board' ? selected.index : -1,
    onUnit: (i) => pickBoard(i),
  }).childNodes);

  $('turn-banner').textContent = state.over
    ? (state.over === 'player' ? 'VICTORY' : 'DEFEAT')
    : state.active === 'player' ? `YOUR TURN · ${state.turn}` : 'KAEL IS THINKING…';
  $('turn-banner').classList.toggle('rival', state.active !== 'player');
  $('message').textContent = message;
  $('ember-box').replaceChildren(emberPips(state.player));
  $('btn-end').disabled = !mine;

  $('player-bar').replaceChildren(...heroBar({
    name: 'You, the Sigilbearer', sub: 'FOUR SIGILS · ONE TABLE', face: '✦', side: state.player,
  }).childNodes);
  const hand = $('hand');
  hand.replaceChildren();
  state.player.hand.forEach((card, i) => {
    const node = cardElement(card, { onClick: () => pickHand(i) });
    const tilt = (i - (state.player.hand.length - 1) / 2) * 4;
    node.style.transform = `rotate(${tilt}deg) translateY(${Math.abs(tilt) * 1.5}px)`;
    if (mine && canPlay(state, 'player', card)) node.classList.add('playable');
    if (card.cost > state.player.ember) node.classList.add('unaffordable');
    if (selected?.type === 'hand' && selected.index === i) node.classList.add('selected');
    node.dataset.key = String(i + 1);
    hand.append(node);
  });
  $('deck-box').innerHTML = `<div class="pile">✦</div>${state.player.deck.length} cards<br>in deck`;
}

function describe(events, who) {
  for (const e of events || []) {
    if (e.type === 'resonance') { setMessage(`Resonance! Second ${e.sigil} card: your board gains +1/+1.`); sfx.resonance(); }
    if (e.type === 'advantage') setMessage('Sigil advantage! +2 damage — the wheel turns your way.');
    if (e.type === 'death') setMessage(`${e.unit.name} shatters into embers.`);
    if (e.type === 'hitHero') { sfx.hurt(); floater($('floaters'), `-${e.amount} ♥`, e.side === 'rival' ? 430 : 430, e.side === 'rival' ? 70 : 560, '#ff8a7a'); }
    if (e.type === 'burnHero') { sfx.burn(); floater($('floaters'), `-${e.amount} ♥`, 430, e.side === 'rival' ? 70 : 560, '#ffb347'); }
    if (e.type === 'heal' && who === 'player') sfx.heal();
  }
}

function afterAction(events, who) {
  describe(events, who);
  selected = null;
  render();
  if (state.over) setTimeout(showEnd, 650);
}

function pickHand(i) {
  if (!state || state.active !== 'player' || busy || state.over) return;
  const card = state.player.hand[i];
  if (!canPlay(state, 'player', card)) {
    setMessage(card.cost > state.player.ember
      ? `${card.name} costs ${card.cost} Ember — you have ${state.player.ember}.`
      : 'Your board is full (4 creatures).');
    render();
    return;
  }
  if (card.kind === 'spell' && card.effect === 'burn') {
    selected = { type: 'hand', index: i };
    setMessage(`${card.name}: choose a target — a rival creature, or Kael himself.`);
    render();
    return;
  }
  sfx.play();
  const events = playCard(state, 'player', i);
  setMessage(`You play ${card.name}.`);
  afterAction(events, 'player');
}

function pickBoard(i) {
  if (!state || state.active !== 'player' || busy || state.over) return;
  const unit = state.player.board[i];
  if (!unit.ready) {
    setMessage(unit.sick ? `${unit.name} just arrived — it attacks next turn (Swift aside).` : `${unit.name} has already attacked.`);
    render();
    return;
  }
  selected = selected?.type === 'board' && selected.index === i ? null : { type: 'board', index: i };
  setMessage(selected
    ? `${unit.name} (⚔${unit.atk}) — choose a target. Guards must be answered first.`
    : 'Choose a card to play, or a ready creature to attack.');
  render();
}

function strikeUnit(i) {
  if (!selected || busy) return;
  if (selected.type === 'hand') {
    const card = state.player.hand[selected.index];
    sfx.burn();
    const events = playCard(state, 'player', selected.index, { side: 'rival', index: i });
    setMessage(`${card.name} strikes ${state.rival.board[i]?.name ?? 'its target'}.`);
    afterAction(events, 'player');
    return;
  }
  const attacker = state.player.board[selected.index];
  const defender = state.rival.board[i];
  sfx.attack();
  const events = attack(state, 'player', selected.index, i);
  if (events) setMessage(`${attacker.name} clashes with ${defender.name}!`);
  afterAction(events, 'player');
}

function strikeHero() {
  if (!selected || busy) return;
  if (selected.type === 'hand') {
    const card = state.player.hand[selected.index];
    sfx.burn();
    const events = playCard(state, 'player', selected.index, { side: 'rival', hero: true });
    setMessage(`${card.name} scorches Kael directly!`);
    afterAction(events, 'player');
    return;
  }
  const attacker = state.player.board[selected.index];
  sfx.attack();
  const events = attack(state, 'player', selected.index, 'hero');
  if (events) setMessage(`${attacker.name} strikes Kael for ${attacker.atk}!`);
  afterAction(events, 'player');
}

async function endTurn() {
  if (!state || state.active !== 'player' || busy || state.over) return;
  busy = true;
  selected = null;
  state.turn += 0; // rival plays on the same round count
  startTurn(state, 'rival');
  setMessage('Kael studies the table…');
  render();
  await wait(750);
  const actions = rivalPlan(state);
  for (const action of actions) {
    if (action.kind === 'play') { sfx.play(); setMessage(`Kael plays ${action.card.name}.`); }
    else { sfx.attack(); setMessage(`Kael's ${action.unit.name} attacks${action.target === 'hero' ? ' you directly!' : '!'}`); }
    describe(action.events, 'rival');
    render();
    await wait(720);
    if (state.over) break;
  }
  busy = false;
  if (state.over) { render(); setTimeout(showEnd, 500); return; }
  state.turn += 1;
  startTurn(state, 'player');
  sfx.draw();
  setMessage(`Turn ${state.turn}. Ember refilled to ${state.player.emberMax} — make it count.`);
  render();
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function showEnd() {
  const won = state.over === 'player';
  if (won) sfx.win(); else sfx.lose();
  $('overlay').innerHTML = `
    <div class="panel">
      <div class="sigils"><span style="color:var(--flame)">▲ FLAME</span><span style="color:var(--tide)">● TIDE</span><span style="color:var(--stone)">◆ STONE</span><span style="color:var(--gale)">✦ GALE</span></div>
      <h2 class="${won ? '' : 'lose'}">${won ? 'VICTORY' : 'DEFEAT'}</h2>
      <p>${won
        ? 'Kael the Ashen bows over a table of cooling embers. The four sigils sing your name.'
        : 'Your sigils gutter out one by one. Kael gathers the ash — and waits for your rematch.'}</p>
      <div class="stats-row">
        <div><b>${state.player.glory} ★</b>your Glory</div>
        <div><b>${state.rival.glory} ★</b>Kael's Glory</div>
        <div><b>${state.turn}</b>turns</div>
        <div><b>${Math.max(0, state.player.life)} ♥</b>your Life</div>
      </div>
      <button class="btn primary" id="btn-again">↻&nbsp; Duel Again</button>
      <button class="btn" id="btn-title">Title Screen</button>
    </div>`;
  $('overlay').classList.remove('hidden');
  $('btn-again').addEventListener('click', () => { hideOverlay(); startDuel(); });
  $('btn-title').addEventListener('click', () => { hideOverlay(); show('title'); });
}

function showHelp() {
  $('overlay').innerHTML = `
    <div class="panel">
      <h2 style="font-size:42px">HOW TO PLAY</h2>
      <ul>
        <li><b>Goal:</b> reduce Kael's Life from 30 to 0 before he does the same to you.</li>
        <li><b>Ember ◆</b> pays card costs and refills each turn, growing to 10.</li>
        <li><b>Creatures</b> (⚔ attack / ♥ health) attack from the turn after they arrive — <b>Swift</b> attacks at once, <b>Guard</b> must be attacked first, <b>Mend</b> heals you.</li>
        <li><b>Sigil wheel:</b> ▲ Flame &gt; ✦ Gale &gt; ◆ Stone &gt; ● Tide &gt; ▲ Flame. A favoured attacker deals <b>+2 damage</b>.</li>
        <li><b>Resonance:</b> play two cards of one sigil in a turn and your whole board gains +1/+1.</li>
        <li><b>Glory ★</b> scores every point of damage and every kill — win big, not just win.</li>
        <li>Click a glowing card to play it; click a ready creature, then its target. Keys 1–7, Enter, H, M.</li>
      </ul>
      <button class="btn primary" id="btn-close-help">Back to the Duel</button>
    </div>`;
  $('overlay').classList.remove('hidden');
  $('btn-close-help').addEventListener('click', hideOverlay);
}

function hideOverlay() { $('overlay').classList.add('hidden'); $('overlay').innerHTML = ''; }

function startDuel(seed = (Math.random() * 1e9) | 0) {
  state = createMatch(seededRng(seed), difficulty);
  selected = null;
  busy = false;
  setMessage('Your move. Play a card, or end the turn to grow your Ember.');
  show('game');
  render();
}

function titleFan() {
  const fan = $('title-fan');
  ['emberlord', 'abyssal', 'cragtitan', 'tempest', 'pyreknight'].forEach((id, i) => {
    const node = cardElement({ ...byId[id] });
    node.style.transform = `translateX(${(i - 2) * 118}px) rotate(${(i - 2) * 9}deg) translateY(${Math.abs(i - 2) * 11}px) scale(.8)`;
    node.style.zIndex = String(10 - Math.abs(i - 2));
    fan.append(node);
  });
}

$('btn-play').addEventListener('click', () => { sfx.play(); startDuel(); });
$('btn-how').addEventListener('click', showHelp);
$('btn-help2').addEventListener('click', showHelp);
$('btn-end').addEventListener('click', endTurn);
$('btn-diff').addEventListener('click', () => {
  difficulty = difficulty === 'cunning' ? 'gentle' : 'cunning';
  $('btn-diff').textContent = `Rival: ${difficulty === 'cunning' ? 'Cunning' : 'Gentle'}`;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { hideOverlay(); selected = null; render(); }
  if (e.key.toLowerCase() === 'h') showHelp();
  if (e.key.toLowerCase() === 'm') setMessage(toggleMute() ? 'Sound off.' : 'Sound on.'), render();
  if (!$('screen-game').classList.contains('hidden')) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); endTurn(); }
    const n = Number(e.key);
    if (n >= 1 && n <= 7 && state?.player.hand[n - 1]) pickHand(n - 1);
  } else if (e.key === 'Enter') startDuel();
});

titleFan();
const shot = params.get('shot');
if (shot === 'battle' || shot === 'win' || shot === 'loss') {
  state = stagedMatch(shot === 'battle' ? null : shot);
  setMessage(shot === 'battle'
    ? 'Resonance is live: play a second Flame card and your board gains +1/+1.'
    : shot === 'win' ? 'The final blow lands — Kael is ash.' : 'The last sigil gutters out…');
  show('game');
  render();
  if (shot !== 'battle') showEnd();
} else if (shot === 'help') {
  show('title');
  showHelp();
} else {
  show('title');
}
