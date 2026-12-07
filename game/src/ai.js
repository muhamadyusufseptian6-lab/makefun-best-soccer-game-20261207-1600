// SENJA DERBY — team AI. One job: decide what each AI-controlled player
// does, in the style of Buckland's Simple Soccer: a team state machine
// (attack / defend / loose ball) with roles and support spots.
// Pure logic: it reads the world and writes targets onto players.

import {
  PITCH, CENTER, GOAL_HALF, FORMATION, SHOOT_RANGE, TACKLE_RADIUS,
} from './config.js';
import { dist, moveToward, keepInPitch, clamp } from './physics.js';

function goalX(teamIdx, half) {
  // The goal a team attacks: team 0 attacks right in half 1, left in half 2.
  const attacksRight = teamIdx === 0 ? half === 1 : half === 2;
  return attacksRight ? PITCH.x + PITCH.w : PITCH.x;
}

function ownGoalX(teamIdx, half) {
  // Which end the team defends this half (sides swap at half-time).
  const attacksRight = teamIdx === 0 ? half === 1 : half === 2;
  return attacksRight ? PITCH.x : PITCH.x + PITCH.w;
}

function homeSpot(teamIdx, half, roleIdx) {
  const f = FORMATION[roleIdx];
  const attacksRight = teamIdx === 0 ? half === 1 : half === 2;
  const hx = attacksRight ? f.hx : 1 - f.hx;
  return { x: PITCH.x + PITCH.w * hx, y: PITCH.y + PITCH.h * f.hy };
}

// Where a supporting player should stand: ahead of the ball, spread across
// the pitch by role, never crowding the carrier.
export function supportSpot(world, teamIdx, playerIdx) {
  const ball = world.ball;
  const home = homeSpot(teamIdx, world.half, playerIdx);
  const f = FORMATION[playerIdx];
  const attacksRight = teamIdx === 0 ? world.half === 1 : world.half === 2;
  const dir = attacksRight ? 1 : -1;
  const ahead = 90 + f.hx * 160;
  const tx = clamp(ball.x + dir * ahead * 0.35 + (home.x - ball.x) * 0.45, PITCH.x + 40, PITCH.x + PITCH.w - 40);
  const spread = (f.hy - 0.5) * PITCH.h * 0.75;
  const ty = clamp(ball.y + spread * 0.5 + (home.y - ball.y) * 0.4, PITCH.y + 40, PITCH.y + PITCH.h - 40);
  return { x: tx, y: ty };
}

function nearestOpponentTo(world, teamIdx, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players[1 - teamIdx]) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, dist: bestD };
}

function bestPassTarget(world, teamIdx, carrier) {
  // Score each teammate: forward progress + openness - distance. A pass is
  // only worth it when someone is genuinely more open than the carrier.
  let best = null;
  let bestScore = -Infinity;
  const attacksRight = teamIdx === 0 ? world.half === 1 : world.half === 2;
  const dir = attacksRight ? 1 : -1;
  for (const mate of world.players[teamIdx]) {
    if (mate === carrier || mate.role === 'GK') continue;
    const forward = (mate.x - carrier.x) * dir;
    const open = nearestOpponentTo(world, teamIdx, mate.x, mate.y).dist;
    const d = dist(carrier.x, carrier.y, mate.x, mate.y);
    const score = forward * 1.1 + open * 1.4 - d * 0.55;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  const carrierOpen = nearestOpponentTo(world, teamIdx, carrier.x, carrier.y).dist;
  if (!best || bestScore < 120 + carrierOpen * 0.5) return null;
  return best;
}

export function makeAi(difficulty) {
  const react = difficulty.aiReactTicks;

  function planCarrier(world, teamIdx, p) {
    const gx = goalX(teamIdx, world.half);
    const gy = CENTER.y;
    const dGoal = dist(p.x, p.y, gx, gy);
    const opp = nearestOpponentTo(world, teamIdx, p.x, p.y);
    const pressured = opp.dist < 70;

    // Shoot when close with a lane: aim for the far corner, higher when the
    // keeper is off their line. A tired carrier shoots worse, so the AI
    // prefers a pass when exhausted and pressured.
    if (dGoal < SHOOT_RANGE && p.stamina > 15) {
      const keeper = world.players[1 - teamIdx][0];
      const keeperOffLine = Math.abs(keeper.x - ownGoalX(1 - teamIdx, world.half)) > 60;
      const shootChance = (1 - dGoal / SHOOT_RANGE) * (keeperOffLine ? 0.9 : 0.55) * (dGoal < 150 ? 1.4 : 1);
      if (world.rng.chance(shootChance * 0.22)) {
        const aimY = gy + (p.y > gy ? -1 : 1) * GOAL_HALF * 0.55 * (keeperOffLine ? 1 : 0.7);
        p.aiAction = 'shoot';
        p.aiAim = { x: gx, y: aimY };
        return;
      }
    }
    // Pass when pressured or when a mate is clearly better placed. Passing
    // is deliberate, not a reflex: a pass every few seconds, not every tick.
    if (pressured || world.rng.chance(0.015)) {
      const mate = bestPassTarget(world, teamIdx, p);
      if (mate) {
        p.aiAction = 'pass';
        p.aiPassTarget = mate;
        return;
      }
    }
    // Otherwise dribble at the goal, veering away from the nearest defender.
    let tx = gx;
    let ty = gy + (p.y - gy) * 0.4;
    if (opp.player && opp.dist < 90) {
      const away = p.y > opp.player.y ? 1 : -1;
      ty = clamp(p.y + away * 110, PITCH.y + 30, PITCH.y + PITCH.h - 30);
    }
    p.tx = tx;
    p.ty = ty;
    p.aiAction = null;
    p.sprintWant = dGoal > 200 && p.stamina > 40;
  }

  function planKeeper(world, teamIdx, p) {
    const ball = world.ball;
    const gx = ownGoalX(teamIdx, world.half);
    const ballNear = Math.abs(ball.x - gx) < 320;
    const trackY = CENTER.y + (ball.y - CENTER.y) * 0.65;
    const offLine = ballNear ? clamp(Math.abs(ball.x - gx) * 0.3, 0, 90) : 14;
    const dir = gx < CENTER.x ? 1 : -1;
    p.tx = gx + dir * offLine;
    p.ty = clamp(trackY, CENTER.y - GOAL_HALF - 10, CENTER.y + GOAL_HALF + 10);
    p.aiAction = null;
    // A keeper with the ball at their feet plays it out to a back.
    if (p.hasBall) {
      const mate = world.players[teamIdx][1];
      p.aiAction = 'pass';
      p.aiPassTarget = mate;
    }
  }

  function planOutfield(world, teamIdx, p) {
    const ball = world.ball;
    // A pass is flying to this player: run to meet it, don't wait for it.
    // This is what makes passing work — a static receiver never traps a
    // 560 px/s ball inside a 30 px window.
    if (!ball.owner && ball.passTarget === teamIdx * 10 + p.idx) {
      p.tx = ball.x + ball.vx * 0.3;
      p.ty = ball.y + ball.vy * 0.3;
      p.sprintWant = dist(p.x, p.y, ball.x, ball.y) > 120;
      p.aiAction = null;
      return;
    }
    const hasBall = ball.owner && ball.owner.team === teamIdx;
    const oppHasBall = ball.owner && ball.owner.team !== teamIdx;
    if (hasBall) {
      if (ball.owner === p) {
        planCarrier(world, teamIdx, p);
        return;
      }
      const spot = supportSpot(world, teamIdx, p.idx);
      p.tx = spot.x;
      p.ty = spot.y;
      p.aiAction = null;
      p.sprintWant = false;
      return;
    }
    if (oppHasBall) {
      const carrier = ball.owner;
      // Nearest outfielder presses the carrier; the next one cuts the lane
      // to goal; the rest drop into support spots on their own half.
      const mates = world.players[teamIdx].filter((m) => m.role !== 'GK');
      const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
      if (sorted[0] === p) {
        p.tx = carrier.x;
        p.ty = carrier.y;
        p.sprintWant = p.stamina > 30;
        const d = dist(p.x, p.y, carrier.x, carrier.y);
        p.aiAction = d < TACKLE_RADIUS + 14 ? 'tackle' : null;
        return;
      }
      if (sorted[1] === p) {
        // The second-nearest presses from the goal side, cutting the lane
        // and doubling the tackle threat instead of standing off.
        const gx = ownGoalX(teamIdx, world.half);
        p.tx = carrier.x + (gx - carrier.x) * 0.18;
        p.ty = carrier.y + (CENTER.y - carrier.y) * 0.25;
        p.sprintWant = p.stamina > 30;
        const d = dist(p.x, p.y, carrier.x, carrier.y);
        p.aiAction = d < TACKLE_RADIUS + 14 ? 'tackle' : null;
        return;
      }
      const spot = supportSpot(world, teamIdx, p.idx);
      p.tx = spot.x;
      p.ty = spot.y;
      p.aiAction = null;
      p.sprintWant = false;
      return;
    }
    // Loose ball: nearest chases, the rest shape up behind the ball.
    const mates = world.players[teamIdx].filter((m) => m.role !== 'GK');
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (sorted[0] === p) {
      p.tx = ball.x + ball.vx * 0.12;
      p.ty = ball.y + ball.vy * 0.12;
      p.sprintWant = p.stamina > 25;
      p.aiAction = null;
      return;
    }
    const spot = supportSpot(world, teamIdx, p.idx);
    p.tx = spot.x;
    p.ty = spot.y;
    p.aiAction = null;
    p.sprintWant = false;
  }

  return {
    // Decide for one AI-controlled player. Called every tick, but a player
    // only re-plans when their reaction window opens (keepers re-plan every
    // tick while a shot is flying, so dives read the ball live).
    plan(world, teamIdx, p) {
      const ballFast = Math.hypot(world.ball.vx, world.ball.vy) > 420;
      const mustPlan = p.role === 'GK' && ballFast;
      if (!mustPlan && world.tick - p.planTick < react) return;
      p.planTick = world.tick;
      p.aiAction = null;
      if (p.role === 'GK') planKeeper(world, teamIdx, p);
      else planOutfield(world, teamIdx, p);
    },
    // Apply the plan: move toward the target, at the difficulty's speed.
    act(world, teamIdx, p) {
      const frac = difficulty.aiSpeed;
      if (p.tx !== undefined) {
        moveToward(p, p.tx, p.ty, frac);
        keepInPitch(p);
      }
    },
  };
}
