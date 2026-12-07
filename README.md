# SENJA DERBY v1: 8 teams, 5 modes, 3 pitches, 3 difficulties, 5-a-side — lift the Golden Hour Cup at Lapangan Senja before the river fog rolls in

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/muhamadyusufseptian6-lab/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/muhamadyusufseptian6-lab/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 5-a-side street football game on the riverbank at golden hour. Eight named
clubs, five modes, three pitches, three difficulties — one 90-minute match,
and when the clock hits 90:00 the river fog rolls in and the match is over.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8080). No network request, no downloads, no build step.

- **Move:** WASD / arrow keys. **Pass:** Space or J, or click a point on the
  pitch. **Shoot:** X or K, or right-click toward a spot. **Sprint:** Shift
  (drains stamina — tired legs shoot softer). **Switch player:** Tab.
  **Pause:** P. **Mute:** M.
- **Modes:** Quick Match, Senja Cup (8-team knockout: QF, SF, Final — draws go
  to penalties), Penalty Shootout (best of five), Training (cones and target
  zones, no clock), Golden Goal (first goal wins).
- **Pitches:** Lapangan Senja (golden hour, dry), Lapangan Hujan (rain — the
  ball slides further), Lapangan Lampu (floodlights after dark).
- **Difficulties:** Amateur, Semi-Pro, Legend.

## What is in the game

- Lead passing with interceptions, pressing and tackles, shooting with a
  rising ball, sprint/stamina that rewards shaping a move instead of holding
  sprint, goalkeeper dives and saves, and a crowd that jumps and a confetti
  burst when the ball crosses the line.
- Every club's star carries a named skill that changes how they play:
  Bima's Rocket Shot, Sinta's River Dribble, Joko's Pigeon Pass, Agus's
  Thunder Shot, Maya's Wave Turn, Rudi's Bamboo Shield, Fajar's Sky Header,
  Tono's Lantern Chip. Picking a team picks a playstyle.
- The monsoon arrives at 60' on the sunset pitch: rain starts, the ball
  starts to skid, and short passes turn dangerous.
- Radio Senja 88.4 FM: Rani and Gilang call the match live from the bamboo
  stand — diegetic commentary, never instructions.
- Deterministic: a seeded RNG (mulberry32) and a fixed 1/60 step. The same
  seed always plays the same match; the dossier is byte-identical across
  runs.
- The match ends: 90 game-minutes in 180 real seconds, halves, a full-time
  screen with scorers and stats, and a cup bracket when you play the cup.

## Layout

- `game/src/config.js` — the world: clubs, pitches, modes, numbers.
- `game/src/random.js` — the seeded RNG.
- `game/src/physics.js` — ball and player movement, kicks, traps, tackles, saves.
- `game/src/ai.js` — team state machine: roles, support spots, pressing.
- `game/src/world.js` — the match: kickoff, halves, goals, penalties, the cup.
- `game/src/commentary.js` — Radio Senja 88.4 FM.
- `game/src/audio.js` — WebAudio synth sounds, no audio files.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — everything drawn on the canvas.
- `game/src/shots.js` — the deterministic screenshot scenarios.
- `game/src/main.js` — boot and the fixed-step loop.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` and
  writes `dossier.json` with the kit's `buildDossier`.

## Screenshots

1. `1-cover.png` — GOOOL! Bima Prasetyo, 29', Senja United 1-0 Garuda Putih,
   confetti over Lapangan Senja.
2. `2-play.png` — open play in the rain, Kali FC 3-0 Bambu Rovers.
3. `3-picker.png` — the mode / team / pitch / difficulty picker.
4. `4-end.png` — FULL TIME with scorers and stats.

## License

MIT. Built for the [Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty on make.fun.

Referral: 515temp1
