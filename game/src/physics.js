// SENJA DERBY — physics. One job: move the ball and the players, and resolve
// kicks, traps, tackles and shots. Pure math, no DOM, no clock: the same
// inputs always give the same outputs, tick for tick.

import {
  PITCH, GOAL_HALF, GOAL_DEPTH, TICK, BALL_RADIUS, PLAYER_RADIUS,
  PASS_SPEED, SHOT_SPEED, CHIP_SPEED, TRAP_RADIUS, TACKLE_RADIUS,
  TACKLE_COOLDOWN_TICKS, BALL_GRAVITY, STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN,
  TIRED_SPEED_FLOOR, PLAYER_BASE_SPEED, SPRINT_MULT,
} from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A pass or shot travels in a straight line; the ball has a height (z) when
// it is chipped or shot, and only a ball low enough can be trapped.
export function makeBall() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: -1, passTarget: -1, passFrom: -1, passTick: -1 };
}

export function makePlayer(team, idx, role, x, y, mod = {}) {
  return {
    team, idx, role, x, y, vx: 0, vy: 0,
    face: team === 0 ? 1 : -1, // which way the player is looking, +1 right
    stamina: STAMINA_MAX, sprinting: false,
    tackleCooldown: 0, trapCooldown: 0, planTick: -999, tx: x, ty: y,
    hasBall: false, speed: PLAYER_BASE_SPEED,
    mod, // the star's named skill: only the striker (idx 4) carries one
  };
}

// Move a player toward (tx, ty) at a fraction of top speed. Returns true when
// the player arrives within `arrive` pixels.
export function moveToward(p, tx, ty, speedFrac, dt = TICK) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return true;
  const tired = TIRED_SPEED_FLOOR + (1 - TIRED_SPEED_FLOOR) * (p.stamina / STAMINA_MAX);
  const dribble = p.hasBall ? 0.9 * (p.mod?.dribble ?? 1) : 1; // carrying the ball slows a player down; a star dribbler less so
  const sp = p.speed * speedFrac * tired * (p.sprinting ? SPRINT_MULT : 1) * dribble;
  const step = Math.min(d, sp * dt);
  p.vx = (dx / d) * sp;
  p.vy = (dy / d) * sp;
  p.x += (dx / d) * step;
  p.y += (dy / d) * step;
  if (Math.abs(dx) > 4) p.face = dx > 0 ? 1 : -1;
  return d <= 8;
}

export function keepInPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER_RADIUS, PITCH.x + PITCH.w - PLAYER_RADIUS);
  p.y = clamp(p.y, PITCH.y + PLAYER_RADIUS, PITCH.y + PITCH.h - PLAYER_RADIUS);
}

// Stamina: sprinting drains, everything else restores. Called once a tick.
export function tickStamina(p, sprinting) {
  p.sprinting = sprinting && p.stamina > 1;
  if (p.sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * TICK);
  else p.stamina = Math.min(STAMINA_MAX, p.stamina + STAMINA_REGEN * TICK);
  if (p.tackleCooldown > 0) p.tackleCooldown--;
  if (p.trapCooldown > 0) p.trapCooldown--;
}

// Step the ball one tick: damping, height, and the pitch walls. Returns an
// event string when the ball leaves play through a goal mouth or the boards:
// 'goal-left' | 'goal-right' | 'out' | null.
export function stepBall(ball, friction, tick) {
  const damp = Math.exp(-friction * TICK);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * TICK;
  ball.y += ball.vy * TICK;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL_GRAVITY * TICK;
    ball.z += ball.vz * TICK;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL_HALF;
  // The boards bounce the ball back, except through a goal mouth.
  if (ball.x < PITCH.x + BALL_RADIUS) {
    if (inMouth && ball.z < 90) return 'goal-left';
    ball.x = PITCH.x + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_RADIUS) {
    if (inMouth && ball.z < 90) return 'goal-right';
    ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y + BALL_RADIUS) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_RADIUS) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return null;
}

// A player traps a loose ball that is low and close. The intended receiver
// can take a ball at full pass speed; anyone else must wait for it to slow
// below 480 px/s, or every long pass would be cut out. Returns true on a trap.
export function tryTrap(p, ball, tick, isIntended = false) {
  if (ball.owner !== null || p.trapCooldown > 0) return false;
  if (ball.z > 34) return false;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (!isIntended && ballSpeed > 480) return false;
  if (isIntended && ballSpeed > 700) return false;
  const reach = TRAP_RADIUS + (p.mod?.trap ?? 0); // a star header wins loose high balls
  if (dist(p.x, p.y, ball.x, ball.y) > reach) return false;
  ball.owner = p;
  ball.passTarget = -1;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  p.hasBall = true;
  p.trapCooldown = 12;
  return true;
}

// Kick the ball from the owner toward (tx, ty). kind: 'pass' | 'shot' | 'chip'.
// Shot error grows when the kicker is tired; a chip lifts the ball.
export function kick(p, ball, tx, ty, kind, rng, passError = 0) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  let speed = PASS_SPEED;
  let lift = 0;
  if (kind === 'shot') {
    const tired = 1 - (1 - p.stamina / STAMINA_MAX) * 0.45;
    speed = SHOT_SPEED * tired * (p.mod?.shot ?? 1); // a Rocket Shot leaves faster
    lift = 260 + rng.range(0, 140);
  } else if (kind === 'chip') {
    speed = CHIP_SPEED;
    lift = 420;
  }
  const errBase = kind === 'shot' ? 18 + passError : passError * 0.5;
  const err = rng.spread() * errBase * (kind === 'pass' ? (p.mod?.pass ?? 1) : 1);
  const ang = Math.atan2(dy, dx) + (err * Math.PI) / 180;
  ball.vx = Math.cos(ang) * speed;
  ball.vy = Math.sin(ang) * speed;
  ball.vz = lift;
  ball.z = 0.1;
  ball.owner = null;
  ball.lastTouch = p.team;
  ball.passFrom = p.team * 10 + p.idx;
  ball.passTick = 0;
  ball.passTarget = -1; // a shot is nobody's pass; the old target must not chase it
  p.hasBall = false;
  p.trapCooldown = 18; // the kicker cannot instantly re-trap their own kick
  return { speed, angle: ang };
}

// A tackle lunges at the ball carrier. Returns 'steal' | 'poke' | 'miss'.
// A steal takes the ball; a poke knocks it loose in front of the carrier.
export function tackle(p, ball, carrier, rng) {
  if (p.tackleCooldown > 0 || !carrier || carrier === p) return 'miss';
  if (dist(p.x, p.y, carrier.x, carrier.y) > TACKLE_RADIUS + 12) return 'miss';
  p.tackleCooldown = TACKLE_COOLDOWN_TICKS;
  const roll = rng.next();
  const stealAt = 0.42 * (carrier.mod?.resist ?? 1); // a shielded carrier is harder to rob
  if (roll < stealAt) {
    ball.owner = p;
    carrier.hasBall = false;
    p.hasBall = true;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    return 'steal';
  }
  if (roll < 0.88) {
    const ang = Math.atan2(carrier.y - p.y, carrier.x - p.x) + rng.spread() * 0.6;
    ball.vx = Math.cos(ang) * 320;
    ball.vy = Math.sin(ang) * 320;
    ball.owner = null;
    carrier.hasBall = false;
    return 'poke';
  }
  return 'miss';
}

// The goalkeeper's save check on a fast ball: a dive covers a disc around
// the keeper that grows while the ball is in the air.
export function gkSaveCheck(gk, ball, rng) {
  if (ball.owner !== null) return false;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballSpeed < 260) return false;
  const reach = ball.z > 40 ? 52 : 44;
  if (dist(gk.x, gk.y, ball.x, ball.y) > reach) return false;
  // A well-placed shot beats the dive more often; a central one is saved.
  const cy = PITCH.y + PITCH.h / 2;
  const placement = Math.min(1, Math.abs(ball.y - cy) / GOAL_HALF);
  const saveChance = 0.8 - placement * 0.4;
  if (!rng.chance(saveChance)) return false;
  ball.vx = -ball.vx * 0.35 + rng.spread() * 120;
  ball.vy = (rng.next() - 0.5) * 500;
  ball.vz = 160;
  ball.z = 0.1;
  ball.owner = null;
  return true;
}
