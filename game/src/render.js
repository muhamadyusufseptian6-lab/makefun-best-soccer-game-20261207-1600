// SENJA DERBY — rendering. One job: draw the world on a 1280x800 canvas.
// Every pixel comes from the world state and the tick, so the same state
// always draws the same frame. No images, no fonts from the network.

import {
  CANVAS_W, CANVAS_H, PITCH, CENTER, GOAL_HALF, GOAL_DEPTH,
  TEAMS, PITCHES, MODES, DIFFICULTIES, CUP_NAME, STADIUM_NAME,
  RADIO_NAME, DEADLINE_NAME,
} from './config.js';
import { makeRng } from './random.js';
import { clockOf } from './world.js';

// The crowd is a fixed cast: 420 faces placed once from a fixed seed, so
// replays draw the same crowd. Each has a jump phase for goal celebrations.
const crowdRng = makeRng(20261208);
const CROWD = [];
for (let i = 0; i < 420; i++) {
  const top = crowdRng.next() < 0.5;
  CROWD.push({
    x: 60 + crowdRng.next() * (CANVAS_W - 120),
    y: top ? 18 + crowdRng.next() * 72 : CANVAS_H - 78 + crowdRng.next() * 60,
    phase: crowdRng.next() * Math.PI * 2,
    shirt: crowdRng.pick(['#ff7a1a', '#1e6fd9', '#f2f2f2', '#d21f2b', '#0e9594', '#3f7d2c', '#7b5cff', '#f5b301']),
    skin: crowdRng.pick(['#e8b98a', '#c98d5f', '#8a5a3b', '#f0c8a0']),
  });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function drawSky(ctx, world) {
  const pitch = world.pitch;
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, pitch.sky[0]);
  g.addColorStop(1, pitch.sky[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  if (pitch.weather === 'sunset') {
    const sun = ctx.createRadialGradient(1080, 120, 10, 1080, 120, 180);
    sun.addColorStop(0, 'rgba(255,214,120,0.95)');
    sun.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(880, 0, 400, 300);
    ctx.fillStyle = '#ffd678';
    ctx.beginPath();
    ctx.arc(1080, 120, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pitch.weather === 'night') {
    ctx.fillStyle = 'rgba(255,240,180,0.10)';
    ctx.beginPath();
    ctx.moveTo(300, 0);
    ctx.lineTo(560, 0);
    ctx.lineTo(760, PITCH.y + PITCH.h);
    ctx.lineTo(360, PITCH.y + PITCH.h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(760, 0);
    ctx.lineTo(1020, 0);
    ctx.lineTo(920, PITCH.y + PITCH.h);
    ctx.lineTo(560, PITCH.y + PITCH.h);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawCrowd(ctx, world) {
  const excite = world.crowdExcite;
  for (const c of CROWD) {
    const jump = excite > 0.55 ? Math.abs(Math.sin(world.tick * 0.25 + c.phase)) * 14 * excite : 0;
    ctx.fillStyle = c.shirt;
    ctx.beginPath();
    ctx.arc(c.x, c.y - jump, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.skin;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 7 - jump, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The stand boards: the league's name, the radio, the deadline.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, CANVAS_W, 16);
  text(ctx, `${STADIUM_NAME}  •  ${CUP_NAME}  •  ${RADIO_NAME}`, 12, 9, 11, '#ffffff', 'left', '600');
  text(ctx, `${DEADLINE_NAME} 90:00`, CANVAS_W - 12, 9, 11, '#ffd23f', 'right', '600');
}

export function drawPitch(ctx, world) {
  const { x, y, w, h } = PITCH;
  // Mow stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? world.pitch.grassA : world.pitch.grassB;
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTER.x, y);
  ctx.lineTo(CENTER.x, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, CENTER.y - 130, 150, 260);
    ctx.strokeRect(side === 0 ? x : x + w - 62, CENTER.y - 72, 62, 144);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, CENTER.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 34, CENTER.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Goals with nets.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x - GOAL_DEPTH : x + w;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, CENTER.y - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx, CENTER.y - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, CENTER.y - GOAL_HALF + (GOAL_HALF * 2 * i) / 6);
      ctx.lineTo(gx + GOAL_DEPTH, CENTER.y - GOAL_HALF + (GOAL_HALF * 2 * i) / 6);
      ctx.stroke();
    }
  }
  // Training cones and targets.
  if (world.mode.id === 'training') {
    for (const c of world.training.cones) {
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 12);
      ctx.lineTo(c.x + 10, c.y + 8);
      ctx.lineTo(c.x - 10, c.y + 8);
      ctx.closePath();
      ctx.fill();
    }
    for (const tg of world.training.targets) {
      ctx.strokeStyle = tg.hit ? '#7CFC00' : '#ffd23f';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, tg.hit ? 'HIT +10' : '+10', tg.x, tg.y, 15, tg.hit ? '#7CFC00' : '#ffd23f', 'center');
    }
  }
}

export function drawPlayers(ctx, world) {
  for (let t = 0; t < 2; t++) {
    const team = t === 0 ? world.home : world.away;
    for (const p of world.players[t]) {
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x + 3, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body.
      ctx.fillStyle = team.home;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + p.face * 18, p.y);
      ctx.stroke();
      // Number.
      const numColor = team.home === '#f2f2f2' || team.home === '#ffffff' ? '#111111' : '#ffffff';
      text(ctx, String(p.idx + 1), p.x, p.y + 0.5, 13, numColor, 'center');
      // The controlled player gets a ring and a stamina arc.
      const controlled = !world.demo && world.control.humanTeam === t && world.control.selected === p.idx;
      if (controlled) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 21, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = p.stamina > 35 ? '#7CFC00' : '#ff5a3c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 25, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
        ctx.stroke();
      }
      // The star's name rides above the carrier.
      if (p.hasBall && p.idx === 4) {
        text(ctx, team.star, p.x, p.y - 30, 12, '#ffffff', 'center');
      }
    }
  }
}

export function drawBall(ctx, world) {
  const b = world.ball;
  const speed = Math.hypot(b.vx, b.vy);
  // Ground shadow, then the ball lifted by its height.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 6, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  if (speed > 420) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - b.z - (b.vy / speed) * 26);
    ctx.lineTo(b.x, b.y - b.z);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, b.y - b.z, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(b.x - 2, b.y - b.z - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
}

export function drawWeather(ctx, world) {
  if (world.pitch.weather !== 'rain' && !world.weatherShift) return;
  ctx.strokeStyle = 'rgba(180,210,255,0.55)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const rx = ((i * 137 + world.tick * 9) % (CANVAS_W + 40)) - 20;
    const ry = ((i * 89 + world.tick * 22) % (CANVAS_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 5, ry + 16);
    ctx.stroke();
  }
}

export function drawHud(ctx, world) {
  // Scoreboard, top centre: names, score, clock, half, named deadline.
  const clock = clockOf(world.playTick);
  const halfLabel = world.phase === 'halftime' ? 'HALF TIME' : world.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillStyle = 'rgba(10,14,24,0.82)';
  rr(ctx, CANVAS_W / 2 - 265, 24, 530, 62, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  rr(ctx, CANVAS_W / 2 - 265, 24, 530, 62, 10);
  ctx.stroke();
  text(ctx, world.home.short, CANVAS_W / 2 - 245, 47, 22, '#ffffff', 'left');
  text(ctx, `${world.score[0]}  -  ${world.score[1]}`, CANVAS_W / 2, 47, 26, '#ffd23f', 'center');
  text(ctx, world.away.short, CANVAS_W / 2 + 245, 47, 22, '#ffffff', 'right');
  text(ctx, `${clock.text}  •  ${halfLabel}  •  ${DEADLINE_NAME} 90:00`, CANVAS_W / 2, 72, 13, '#dfe8ff', 'center', '600');
  // Mode + pitch + difficulty, top left.
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  rr(ctx, 12, 24, 250, 62, 10);
  ctx.fill();
  text(ctx, world.mode.name.toUpperCase(), 24, 44, 15, '#ffffff', 'left');
  text(ctx, `${world.pitch.name}  •  ${world.difficulty.name}`, 24, 66, 12, '#c9d6ff', 'left', '600');
  // Weather + crowd, top right.
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  rr(ctx, CANVAS_W - 262, 24, 250, 62, 10);
  ctx.fill();
  const weatherLabel = world.weatherShift ? 'MONSOON ARRIVES — BALL SLIDES' : world.pitch.weather === 'rain' ? 'RAIN — BALL SLIDES' : world.pitch.weather === 'night' ? 'FLOODLIGHTS' : 'GOLDEN HOUR';
  text(ctx, weatherLabel, CANVAS_W - 250, 44, 13, '#ffffff', 'left');
  const crowdWords = world.crowdExcite > 0.8 ? 'TRIBUN MELEDAK' : world.crowdExcite > 0.5 ? 'TRIBUN HIDUP' : 'TRIBUN TENANG';
  text(ctx, `CROWD: ${crowdWords}`, CANVAS_W - 250, 66, 12, '#ffd23f', 'left', '600');
  // Cup progress, under the mode chip.
  if (world.cup) {
    text(ctx, `${CUP_NAME} — ${world.cup.roundNames[world.cup.round]}`, 24, 100, 13, '#ffd23f', 'left', '600');
  }
  // Training points.
  if (world.mode.id === 'training') {
    text(ctx, `TARGETS ${world.training.hits}/3  •  POINTS ${world.training.points}`, 24, 100, 13, '#ffd23f', 'left', '600');
  }
  // Selected player stamina, bottom left.
  if (!world.demo && world.phase !== 'menu') {
    const sel = world.players[world.control.humanTeam][world.control.selected];
    const team = world.control.humanTeam === 0 ? world.home : world.away;
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    rr(ctx, 12, CANVAS_H - 96, 250, 34, 8);
    ctx.fill();
    const skillNote = sel.idx === 4 ? ` • ${team.skill}` : '';
    text(ctx, `${team.star.split(' ')[0]} #${sel.idx + 1} — ${sel.role}${skillNote}`, 22, CANVAS_H - 79, 12, '#ffffff', 'left', '600');
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    rr(ctx, 150, CANVAS_H - 88, 100, 12, 6);
    ctx.fill();
    ctx.fillStyle = sel.stamina > 35 ? '#7CFC00' : '#ff5a3c';
    rr(ctx, 150, CANVAS_H - 88, Math.max(4, 100 * (sel.stamina / 100)), 12, 6);
    ctx.fill();
  }
  // Radio ticker, bottom.
  const line = world.commentary.line();
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  ctx.fillRect(0, CANVAS_H - 34, CANVAS_W, 34);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(0, CANVAS_H - 34, 150, 34);
  text(ctx, RADIO_NAME, 75, CANVAS_H - 17, 12, '#ffffff', 'center');
  text(ctx, line || 'Selamat sore dari Lapangan Senja — kick-off sebentar lagi.', 162, CANVAS_H - 17, 13, '#ffffff', 'left', '600');
  // Controls hint, small, above the ticker.
  text(ctx, 'WASD move  •  SPACE pass  •  X shoot  •  SHIFT sprint  •  TAB switch  •  CLICK pass to point  •  P pause', CANVAS_W / 2, CANVAS_H - 48, 11, 'rgba(255,255,255,0.75)', 'center', '600');
}

export function drawBanner(ctx, world) {
  if (world.phase === 'goal' && world.goalScorer) {
    ctx.fillStyle = 'rgba(10,14,24,0.55)';
    ctx.fillRect(0, CANVAS_H / 2 - 90, CANVAS_W, 150);
    text(ctx, 'GOOOL!', CANVAS_W / 2, CANVAS_H / 2 - 42, 64, '#ffd23f', 'center');
    text(ctx, `${world.goalScorer.name}  •  ${world.goalScorer.minute}'  •  ${world.home.short} ${world.score[0]}-${world.score[1]} ${world.away.short}`, CANVAS_W / 2, CANVAS_H / 2 + 18, 20, '#ffffff', 'center');
    text(ctx, 'Tribun bambu meledak — confetti di atas Lapangan Senja.', CANVAS_W / 2, CANVAS_H / 2 + 48, 14, '#dfe8ff', 'center', '600');
  }
  if (world.phase === 'halftime') {
    ctx.fillStyle = 'rgba(10,14,24,0.6)';
    ctx.fillRect(0, CANVAS_H / 2 - 60, CANVAS_W, 120);
    text(ctx, 'HALF TIME', CANVAS_W / 2, CANVAS_H / 2 - 14, 44, '#ffffff', 'center');
    text(ctx, `${world.home.name} ${world.score[0]} - ${world.score[1]} ${world.away.name}  •  teh manis di pinggir lapangan`, CANVAS_W / 2, CANVAS_H / 2 + 28, 15, '#dfe8ff', 'center', '600');
  }
  if (world.phase === 'kickoff' && world.tick < 120) {
    text(ctx, world.half === 1 ? 'KICK-OFF!' : 'SECOND HALF — KICK-OFF!', CANVAS_W / 2, CANVAS_H / 2 - 120, 30, '#ffffff', 'center');
  }
}

export function menuButtons(world, sel) {
  // Returns every clickable row on the picker screen, for hit-testing.
  const buttons = [];
  const cx = CANVAS_W / 2;
  let y = 300;
  const rows = [
    { id: 'mode', label: 'MODE', value: world.mode.name, opts: MODES.map((m) => m.name) },
    { id: 'home', label: 'YOUR TEAM', value: world.home.name, opts: TEAMS.map((t) => t.name) },
    { id: 'away', label: 'OPPONENT', value: world.away.name, opts: TEAMS.map((t) => t.name) },
    { id: 'pitch', label: 'PITCH', value: world.pitch.name, opts: PITCHES.map((p) => p.name) },
    { id: 'difficulty', label: 'DIFFICULTY', value: world.difficulty.name, opts: DIFFICULTIES.map((d) => d.name) },
  ];
  for (const row of rows) {
    buttons.push({ id: row.id, kind: 'cycle', x: cx - 330, y, w: 660, h: 44, label: row.label, value: row.value });
    y += 54;
  }
  buttons.push({ id: 'start', kind: 'start', x: cx - 160, y: y + 6, w: 320, h: 56, label: 'KICK OFF', value: '' });
  return buttons;
}

export function drawMenu(ctx, world, sel) {
  drawSky(ctx, world);
  drawPitch(ctx, world);
  ctx.fillStyle = 'rgba(8,10,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'SENJA DERBY', CANVAS_W / 2, 108, 72, '#ffd23f', 'center');
  text(ctx, '5-a-side street football on the riverbank — first to the fog, wins the cup', CANVAS_W / 2, 158, 18, '#ffffff', 'center', '600');
  text(ctx, '8 teams  •  5 modes  •  3 pitches  •  3 difficulties  •  90 minutes, then the fog rolls in', CANVAS_W / 2, 190, 15, '#dfe8ff', 'center', '600');
  const buttons = menuButtons(world, sel);
  for (const b of buttons) {
    if (b.kind === 'start') {
      ctx.fillStyle = '#ff7a1a';
      rr(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fill();
      text(ctx, 'KICK OFF  →', b.x + b.w / 2, b.y + b.h / 2, 24, '#ffffff', 'center');
      continue;
    }
    const active = sel === b.id;
    ctx.fillStyle = active ? 'rgba(255,210,63,0.16)' : 'rgba(255,255,255,0.07)';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd23f' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = active ? 2 : 1;
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.stroke();
    text(ctx, b.label, b.x + 20, b.y + b.h / 2, 13, '#ffd23f', 'left', '600');
    text(ctx, b.value, b.x + b.w / 2, b.y + b.h / 2, 17, '#ffffff', 'center');
    text(ctx, '‹ ›', b.x + b.w - 24, b.y + b.h / 2, 16, '#dfe8ff', 'right');
  }
  text(ctx, 'Click a row to change it, or press ENTER to kick off. Mouse + keyboard. No network, no downloads.', CANVAS_W / 2, 640, 13, 'rgba(255,255,255,0.65)', 'center', '600');
  text(ctx, 'Radio Senja 88.4 FM: Rani & Gilang call every match live from the bamboo stand.', CANVAS_W / 2, 664, 13, 'rgba(255,255,255,0.65)', 'center', '600');
}

export function drawResult(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,20,0.78)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const cx = CANVAS_W / 2;
  if (world.phase === 'cupEnd' && world.cup) {
    const champ = TEAMS[world.cup.champion];
    text(ctx, 'CHAMPIONS', cx, 110, 30, '#ffd23f', 'center');
    text(ctx, champ.name.toUpperCase(), cx, 170, 56, '#ffffff', 'center');
    text(ctx, `lift the ${CUP_NAME} at ${STADIUM_NAME} before the fog rolls in`, cx, 214, 16, '#dfe8ff', 'center', '600');
  } else {
    text(ctx, world.phase === 'fulltime' && world.pens ? 'FULL TIME — PENALTIES' : 'FULL TIME', cx, 110, 52, '#ffd23f', 'center');
    text(ctx, `${world.home.name}  ${world.score[0]}  -  ${world.score[1]}  ${world.away.name}`, cx, 168, 30, '#ffffff', 'center');
    if (world.pens) {
      text(ctx, `Shootout ${world.pens.hs} - ${world.pens.as}  •  ${world.pens.winner === 0 ? world.home.name : world.away.name} take it from the spot`, cx, 204, 16, '#dfe8ff', 'center', '600');
    }
  }
  // Scorers.
  let y = 250;
  text(ctx, 'SCORERS', cx - 300, y, 15, '#ffd23f', 'left');
  y += 28;
  if (world.scorers.length === 0) {
    text(ctx, 'No goals — a goalless draw under the floodlights. The fog wins tonight.', cx - 300, y, 15, '#ffffff', 'left', '600');
    y += 24;
  }
  for (const s of world.scorers) {
    const team = s.team === 0 ? world.home : world.away;
    text(ctx, `${s.minute}'  ${s.name}  (${team.short})`, cx - 300, y, 16, '#ffffff', 'left', '600');
    y += 24;
  }
  // Stats.
  y += 16;
  text(ctx, 'MATCH STATS', cx - 300, y, 15, '#ffd23f', 'left');
  y += 28;
  const rows = [
    ['Shots', world.stats.shots[0], world.stats.shots[1]],
    ['Saves', world.stats.saves[0], world.stats.saves[1]],
    ['Passes', `${world.stats.passesDone[0]}/${world.stats.passes[0]}`, `${world.stats.passesDone[1]}/${world.stats.passes[1]}`],
    ['Tackles', world.stats.tackles[0], world.stats.tackles[1]],
    ['Possession', `${Math.round((100 * world.stats.possession[0]) / Math.max(1, world.stats.possession[0] + world.stats.possession[1]))}%`, `${Math.round((100 * world.stats.possession[1]) / Math.max(1, world.stats.possession[0] + world.stats.possession[1]))}%`],
  ];
  for (const [label, a, b] of rows) {
    text(ctx, label, cx - 300, y, 15, '#dfe8ff', 'left', '600');
    text(ctx, String(a), cx - 40, y, 15, '#ffffff', 'center');
    text(ctx, String(b), cx + 200, y, 15, '#ffffff', 'center');
    y += 24;
  }
  // Cup bracket, if any.
  if (world.cup) {
    y += 16;
    text(ctx, `${CUP_NAME.toUpperCase()} — ${world.cup.roundNames[world.cup.round]}`, cx - 300, y, 15, '#ffd23f', 'left');
    y += 28;
    for (const m of world.cup.matches) {
      const hs = m.score ? `${m.score[0]}-${m.score[1]}` : 'vs';
      text(ctx, `${TEAMS[m.home].name}  ${hs}  ${TEAMS[m.away].name}`, cx - 300, y, 15, '#ffffff', 'left', '600');
      y += 24;
    }
  }
  text(ctx, 'Press ENTER for a rematch, or ESC for the menu.', cx, CANVAS_H - 70, 15, '#ffffff', 'center', '600');
}

export function drawPens(ctx, world) {
  const pen = world.pens;
  // Tally board.
  ctx.fillStyle = 'rgba(10,14,24,0.82)';
  rr(ctx, CANVAS_W / 2 - 220, 100, 440, 74, 10);
  ctx.fill();
  text(ctx, 'PENALTY SHOOTOUT', CANVAS_W / 2, 122, 16, '#ffd23f', 'center');
  text(ctx, `${world.home.short} ${pen.hs}  -  ${pen.as} ${world.away.short}   •   ROUND ${Math.min(pen.round + 1, 5)} OF 5`, CANVAS_W / 2, 150, 14, '#ffffff', 'center', '600');
  if (pen.stage === 'aim') {
    const shooterTeam = pen.turn === 0 ? 0 : 1;
    const gx = shooterTeam === 0 ? PITCH.x + PITCH.w : PITCH.x;
    // Aim reticle.
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(gx - (shooterTeam === 0 ? 0 : 0), CENTER.y + pen.aimY, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx - 24, CENTER.y + pen.aimY);
    ctx.lineTo(gx + 24, CENTER.y + pen.aimY);
    ctx.stroke();
    if (!world.demo && shooterTeam === 0) {
      text(ctx, 'Move the mouse to aim — CLICK to shoot. The keeper is reading you.', CANVAS_W / 2, 210, 15, '#ffffff', 'center', '600');
    } else {
      text(ctx, `${teamNameOf(world, shooterTeam)} steps up...`, CANVAS_W / 2, 210, 15, '#ffffff', 'center', '600');
    }
  }
  if (pen.stage === 'done' && pen.result) {
    const msg = pen.result === 'goal' ? 'GOOOL FROM THE SPOT!' : pen.result === 'save' ? 'SAVED! The keeper guessed right.' : 'OFF TARGET! Into the river fog.';
    text(ctx, msg, CANVAS_W / 2, 210, 20, pen.result === 'goal' ? '#ffd23f' : '#ffffff', 'center');
  }
}

function teamNameOf(world, team) {
  return (team === 0 ? world.home : world.away).star;
}
