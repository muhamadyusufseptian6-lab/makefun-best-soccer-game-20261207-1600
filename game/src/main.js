// SENJA DERBY — boot and loop. One job: wire input, audio, the world and
// the renderer together, and run the sim on a fixed 1/60 step.
// The sim itself never reads the wall clock; the loop only decides how many
// fixed steps to run per animation frame.

import { CANVAS_W, CANVAS_H, TEAMS, MODES, PITCHES, DIFFICULTIES, TICK } from './config.js';
import { createWorld, startMatch, startCup, startPens, stepWorld } from './world.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import {
  drawSky, drawCrowd, drawPitch, drawPlayers, drawBall, drawConfetti,
  drawWeather, drawHud, drawBanner, drawMenu, drawResult, drawPens, menuButtons,
} from './render.js';
import { shotWorld } from './shots.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const input = makeInput(canvas);
const audio = makeAudio();
let world;
let paused = false;
let menuSel = 'mode';
let hashDone = false;

if (shotMode) {
  // Screenshot mode: a deterministic scenario, rendered once, then the frame
  // hash is published on the document title for the test harness to read.
  world = shotWorld(params);
  renderAll();
  publishHash();
} else {
  world = createWorld({ mode: 'quick', homeTeam: 0, awayTeam: 1, pitch: 'senja', difficulty: 'semipro', seed: 42 });
  wireMenu();
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      acc += dt;
      while (acc >= TICK) {
        acc -= TICK;
        if (world.phase !== 'menu') stepWorld(world, input);
        drainEvents();
        input.clearPressed();
      }
    } else {
      input.clearPressed();
    }
    renderAll();
  }
  requestAnimationFrame(frame);
}

function drainEvents() {
  for (const ev of world.events) {
    if (ev.type === 'goal') audio.goalCheer();
    else if (ev.type === 'shot') audio.kick(1);
    else if (ev.type === 'pass') audio.pass();
    else if (ev.type === 'tackle') audio.tackle();
    else if (ev.type === 'save') audio.kick(0.6);
    else if (ev.type === 'whistle' || ev.type === 'fulltime' || ev.type === 'halftime') audio.whistle(ev.type !== 'whistle');
  }
  audio.crowdBed(world.crowdExcite);
}

function renderAll() {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (world.phase === 'menu') {
    drawMenu(ctx, world, menuSel);
    return;
  }
  drawSky(ctx, world);
  drawCrowd(ctx, world);
  drawPitch(ctx, world);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawConfetti(ctx, world);
  drawWeather(ctx, world);
  drawHud(ctx, world);
  drawBanner(ctx, world);
  if (world.phase === 'penalty') drawPens(ctx, world);
  if (world.phase === 'fulltime' || world.phase === 'cupEnd') drawResult(ctx, world);
  if (paused && world.phase !== 'menu') {
    ctx.fillStyle = 'rgba(8,10,20,0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.font = '700 48px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', CANVAS_W / 2, CANVAS_H / 2);
  }
}

// A small FNV-1a hash of the frame's pixels, so two runs of the same
// scenario can be compared byte for byte without shipping the image.
function publishHash() {
  if (hashDone) return;
  hashDone = true;
  const data = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < data.length; i += 997) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).padStart(8, '0');
  document.title = `SENJA-DERBY shot=${shotMode} seed=${world.shotSeed ?? ''} hash=${hex} score=${world.score[0]}-${world.score[1]} tick=${world.tick} phase=${world.phase}`;
  const el = document.getElementById('hash');
  if (el) el.textContent = document.title;
}

function cycle(list, current, dir) {
  const i = list.findIndex((x) => x.id === current.id);
  const next = list[(i + dir + list.length) % list.length];
  return next;
}

function applyMenuCycle(id, dir) {
  if (id === 'mode') world.mode = cycle(MODES, world.mode, dir);
  else if (id === 'home') world.home = cycle(TEAMS, world.home, dir);
  else if (id === 'away') world.away = cycle(TEAMS, world.away, dir);
  else if (id === 'pitch') world.pitch = cycle(PITCHES, world.pitch, dir);
  else if (id === 'difficulty') world.difficulty = cycle(DIFFICULTIES, world.difficulty, dir);
  if (world.home === world.away) world.away = cycle(TEAMS, world.away, 1);
}

function startFromMenu() {
  audio.unlock();
  const mode = world.mode.id;
  if (mode === 'cup') startCup(world);
  else if (mode === 'pens') startPens(world);
  else startMatch(world);
}

function wireMenu() {
  const buttons = () => menuButtons(world, menuSel);
  canvas.addEventListener('click', (e) => {
    if (world.phase !== 'menu') return;
    audio.unlock();
    const r = canvas.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * CANVAS_W;
    const my = ((e.clientY - r.top) / r.height) * CANVAS_H;
    for (const b of buttons()) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (b.kind === 'start') startFromMenu();
        else {
          menuSel = b.id;
          applyMenuCycle(b.id, mx > b.x + b.w / 2 ? 1 : -1);
        }
        return;
      }
    }
  });
  window.addEventListener('keydown', (e) => {
    if (world.phase === 'menu') {
      if (e.code === 'Enter') startFromMenu();
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        const ids = ['mode', 'home', 'away', 'pitch', 'difficulty'];
        const i = ids.indexOf(menuSel);
        menuSel = ids[(i + (e.code === 'ArrowDown' ? 1 : -1) + ids.length) % ids.length];
      }
      if (e.code === 'ArrowLeft') applyMenuCycle(menuSel, -1);
      if (e.code === 'ArrowRight') applyMenuCycle(menuSel, 1);
    }
    if (e.code === 'KeyP' && world.phase !== 'menu') paused = !paused;
    if (e.code === 'KeyM') audio.setMuted(!audio.isMuted());
    if (e.code === 'Enter' && (world.phase === 'fulltime' || world.phase === 'cupEnd')) {
      world = createWorld({ mode: world.mode.id, homeTeam: TEAMS.indexOf(world.home), awayTeam: TEAMS.indexOf(world.away), pitch: world.pitch.id, difficulty: world.difficulty.id, seed: world.seed + 1 });
      startFromMenu();
    }
    if (e.code === 'Escape' && world.phase !== 'menu') {
      const keep = world;
      world = createWorld({ mode: keep.mode.id, homeTeam: TEAMS.indexOf(keep.home), awayTeam: TEAMS.indexOf(keep.away), pitch: keep.pitch.id, difficulty: keep.difficulty.id, seed: keep.seed });
    }
  });
}
