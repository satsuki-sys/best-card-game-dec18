# Emberfall — Duel of Four Sigils

[![make.fun competition](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/satsuki-sys/best-card-game-dec18/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/satsuki-sys/best-card-game-dec18/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original, complete card duel that plays offline in a desktop browser.
You are the Sigilbearer; Kael the Ashen is your rival. Both start at 30 Life.

- **Ember** pays card costs, refills every turn, and grows to 10.
- **Four sigils** — ▲ Flame, ● Tide, ◆ Stone, ✦ Gale — form a wheel:
  Flame > Gale > Stone > Tide > Flame. A favoured attacker deals +2 damage.
- **Resonance:** play two cards of one sigil in a turn and your whole board
  gains +1/+1.
- **Keywords:** Swift (attacks at once), Guard (must be attacked first),
  Mend (heals you). Spells burn, heal, shield, draw, and ready creatures.
- **Glory ★** scores damage and kills, so winning big matters.
- Mouse: click a card, then a target. Keys: 1–7 play, Enter ends the turn,
  H help, M mute. All sound is generated with WebAudio; nothing is loaded
  from the network.

## Play

Serve `game/` with any static server and open `index.html`, e.g.
`npx serve game` or `python3 -m http.server -d game`.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built for the make.fun "Make the best card game" bounty.
