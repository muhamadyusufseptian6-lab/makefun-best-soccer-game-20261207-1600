// SENJA DERBY — screenshot scenarios. One job: put the game into a named,
// deterministic state for each screenshot the entry hands in, then say when
// the frame is ready. The sim runs headlessly here — no input, no wall
// clock — so the same URL always renders the same frame.
//
//   ?shot=cover  — a goal celebration, score > 0, confetti, crowd on its feet
//   ?shot=play   — open play in the rain, mid-pass, stamina draining
//   ?shot=picker — the team / mode / pitch picker
//   ?shot=end    — FULL TIME with scorers and stats
//   ?seed=N      — overrides the scenario seed (default 11)

import { createWorld, startMatch, startCup, startPens, stepWorld } from './world.js';

function runTicks(world, n, input = null) {
  for (let i = 0; i < n; i++) stepWorld(world, input);
}

// The cover needs a goal by the home side. Try seeds in order until the
// first goal belongs to the home team, then stop 100 ticks into the party.
export function coverWorld(seedBase) {
  for (let seed = seedBase; seed < seedBase + 40; seed++) {
    const world = createWorld({ mode: 'quick', homeTeam: 0, awayTeam: 3, pitch: 'senja', difficulty: 'semipro', seed, demo: true });
    startMatch(world);
    let guard = 0;
    while (world.phase !== 'goal' && guard++ < 9000) stepWorld(world, null);
    if (world.phase === 'goal' && world.goalScorer && world.goalScorer.team === 0) {
      runTicks(world, 100);
      world.shotSeed = seed;
      return world;
    }
  }
  // Fallback: whatever the first seed gives us, mid-celebration.
  const world = createWorld({ mode: 'quick', homeTeam: 0, awayTeam: 3, pitch: 'senja', difficulty: 'semipro', seed: seedBase, demo: true });
  startMatch(world);
  let guard = 0;
  while (world.phase !== 'goal' && guard++ < 9000) stepWorld(world, null);
  runTicks(world, 100);
  world.shotSeed = seedBase;
  return world;
}

export function playWorld(seed) {
  const world = createWorld({ mode: 'quick', homeTeam: 1, awayTeam: 5, pitch: 'hujan', difficulty: 'semipro', seed, demo: true });
  startMatch(world);
  // Into the second half, open play, ball alive in midfield.
  runTicks(world, 6100);
  if (world.phase === 'goal' || world.phase === 'halftime' || world.phase === 'kickoff') runTicks(world, 400);
  world.shotSeed = seed;
  return world;
}

export function pickerWorld(seed) {
  const world = createWorld({ mode: 'cup', homeTeam: 0, awayTeam: 2, pitch: 'senja', difficulty: 'semipro', seed, demo: true });
  world.shotSeed = seed;
  return world;
}

export function endWorld(seed) {
  const world = createWorld({ mode: 'quick', homeTeam: 0, awayTeam: 4, pitch: 'lampu', difficulty: 'semipro', seed, demo: true });
  startMatch(world);
  let guard = 0;
  while (world.phase !== 'fulltime' && guard++ < 14000) stepWorld(world, null);
  world.shotSeed = seed;
  return world;
}

export function shotWorld(params) {
  const seed = Number(params.get('seed') || 11);
  const shot = params.get('shot') || 'cover';
  if (shot === 'play') return playWorld(seed);
  if (shot === 'picker') return pickerWorld(seed);
  if (shot === 'end') return endWorld(seed);
  return coverWorld(seed);
}
