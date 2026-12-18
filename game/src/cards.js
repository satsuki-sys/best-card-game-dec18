// Card pool for Emberfall: four sigils, creatures with keywords, and spells.
// Sigil wheel: Flame beats Gale, Gale beats Stone, Stone beats Tide, Tide beats Flame.
export const SIGILS = {
  flame: { name: 'Flame', mark: '▲', beats: 'gale' },
  tide: { name: 'Tide', mark: '●', beats: 'flame' },
  stone: { name: 'Stone', mark: '◆', beats: 'tide' },
  gale: { name: 'Gale', mark: '✦', beats: 'stone' },
};

const C = (id, name, sigil, cost, atk, hp, glyph, keyword, text) =>
  ({ id, name, sigil, cost, atk, hp, glyph, keyword, text, kind: 'creature' });
const S = (id, name, sigil, cost, glyph, effect, amount, text) =>
  ({ id, name, sigil, cost, glyph, effect, amount, text, kind: 'spell' });

export const CARD_POOL = [
  C('cinderpup', 'Cinderpup', 'flame', 1, 2, 1, '♞', 'Swift', 'Swift — attacks at once.'),
  C('ashlynx', 'Ash Lynx', 'flame', 2, 3, 2, '♜', '', 'A hunter that smells fear and dry grass.'),
  C('pyreknight', 'Pyre Knight', 'flame', 3, 4, 3, '♟', '', 'Her lance is always lit.'),
  C('magmaback', 'Magmaback', 'flame', 5, 6, 5, '☀', 'Guard', 'Guard — attack this first.'),
  C('emberlord', 'Emberlord Vex', 'flame', 7, 8, 7, '♛', 'Guard', 'Guard. The ash crown chooses.'),
  C('mistfin', 'Mistfin', 'tide', 1, 1, 3, '☾', '', 'It surfaces only where the fog is thickest.'),
  C('tidecaller', 'Tidecaller', 'tide', 2, 2, 3, '♝', 'Mend', 'Mend — heal 2 when played.'),
  C('brinewarden', 'Brine Warden', 'tide', 4, 3, 6, '♜', 'Guard', 'Guard — attack this first.'),
  C('abyssal', 'Abyssal Maw', 'tide', 6, 7, 6, '☾', '', 'The deep keeps what it catches.'),
  C('pebbleimp', 'Pebble Imp', 'stone', 1, 1, 2, '◆', '', 'Small, smug, and surprisingly heavy.'),
  C('runegolem', 'Rune Golem', 'stone', 3, 3, 5, '♜', 'Guard', 'Guard — attack this first.'),
  C('cragtitan', 'Crag Titan', 'stone', 6, 6, 8, '▲', 'Guard', 'Guard. Mountains shrug.'),
  C('quarryhound', 'Quarry Hound', 'stone', 2, 3, 3, '♞', '', 'It digs up trouble and buries it again.'),
  C('zephyrfox', 'Zephyr Fox', 'gale', 2, 3, 2, '✦', 'Swift', 'Swift — attacks at once.'),
  C('stormdancer', 'Storm Dancer', 'gale', 3, 4, 3, '★', 'Swift', 'Swift — attacks at once.'),
  C('skywarden', 'Sky Warden', 'gale', 4, 4, 5, '⚑', '', 'No banner flies higher than her watch.'),
  C('tempest', 'Tempest Roc', 'gale', 7, 8, 6, '★', 'Swift', 'Swift. Wingbeats like bells.'),
  S('kindle', 'Kindlebolt', 'flame', 2, '▲', 'burn', 3, 'Deal 3 damage to any creature or hero.'),
  S('wildfire', 'Wildfire', 'flame', 4, '☀', 'burnAll', 2, 'Deal 2 damage to every rival creature.'),
  S('spring', 'Healing Spring', 'tide', 2, '●', 'heal', 6, 'Restore 6 Life to your hero.'),
  S('undertow', 'Undertow', 'tide', 3, '☾', 'draw', 2, 'Draw 2 cards.'),
  S('aegis', 'Stone Aegis', 'stone', 2, '◆', 'shield', 5, 'Gain 5 Shield.'),
  S('quake', 'Quakefist', 'stone', 3, '♜', 'burn', 4, 'Deal 4 damage to any creature or hero.'),
  S('gust', 'Second Wind', 'gale', 1, '✦', 'ready', 1, 'Ready a creature: it may attack again.'),
  S('cyclone', 'Cyclone', 'gale', 4, '★', 'burnAll', 3, 'Deal 3 damage to every rival creature.'),
];

export const byId = Object.fromEntries(CARD_POOL.map((c) => [c.id, c]));

// A 26-card deck: two copies of the cheap core, one of each legend and spell.
export function buildDeck(rng) {
  const ids = [
    'cinderpup', 'cinderpup', 'ashlynx', 'pyreknight', 'magmaback', 'kindle',
    'mistfin', 'mistfin', 'tidecaller', 'brinewarden', 'spring', 'undertow',
    'pebbleimp', 'pebbleimp', 'quarryhound', 'runegolem', 'aegis', 'quake',
    'zephyrfox', 'zephyrfox', 'stormdancer', 'skywarden', 'gust', 'cyclone',
    'emberlord', 'tempest',
  ];
  const deck = ids.map((id) => ({ ...byId[id] }));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deterministic RNG so screenshot states and replays are stable.
export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
