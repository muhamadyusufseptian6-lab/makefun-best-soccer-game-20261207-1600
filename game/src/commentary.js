// SENJA DERBY — Radio Senja 88.4 FM. One job: the diegetic commentary ticker.
// Rani calls the play, Gilang answers her; both talk about the world, never
// about controls. Lines are picked by seeded RNG, so replays read the same.

import { COMMENTATORS } from './config.js';

const OPENERS = [
  'Selamat sore dari Lapangan Senja, kabut sebentar lagi turun!',
  'Delapan klub, satu piala, dan satu sungai di belakang gawang.',
  'Angin sore dari Kali Ciliwung, bola akan melayang jauh malam ini.',
  'Penonton sudah penuh di tribun bambu, Rani — suasananya luar biasa.',
];

const PASS_LINES = [
  'Umpan terobosan — rapi sekali, seperti kiriman paket sore.',
  'Satu-dua cepat di tengah, pertahanan lawan keteteran.',
  'Bola mengalir dari kaki ke kaki, sabar seperti air kali.',
  'Umpan silang dari sisi lapangan, siapa yang menyambut?',
];

const SHOT_LINES = [
  'Tembakan keras! Kiper hanya bisa menonton bola lewat.',
  'Dihantam dari luar kotak — tiang gawang bergetar!',
  'Sepakan melengkung, penonton sudah berdiri semua!',
];

const SAVE_LINES = [
  'Penyelamatan luar biasa! Kiper terbang seperti elang senja.',
  'Ditepis! Bola masih hidup, siapa yang lebih cepat?',
  'Tembok di bawah mistar — kiper membaca arahnya dengan sempurna.',
];

const TACKLE_LINES = [
  'Tekel bersih! Bola direbut tanpa ampun.',
  'Direbut di tengah lapangan — serangan balik dimulai!',
];

const STAMINA_LINES = [
  'Kelihatan napasnya mulai berat — senja memang menguras tenaga.',
  'Lari terus sejak menit awal, kakinya pasti minta istirahat.',
];

const LATE_LINES = [
  'Kabut mulai turun di ujung lapangan, waktu hampir habis.',
  'Menit-menit akhir — siapa yang berani mengambil risiko?',
  'Satu gol lagi dan piala ini pulang ke tepi sungai.',
];

const RAIN_LINES = [
  'Hujan turun di menit 60! Lapangan jadi licin, bola akan meluncur jauh.',
  'Monsoon datang lebih awal, Rani — operan pendek jadi berbahaya sekarang.',
];

export function makeCommentary(rng) {
  let current = '';
  let untilTick = 0;
  let said = 0;

  function setLine(tick, line, holdTicks = 300) {
    current = line;
    untilTick = tick + holdTicks;
    said++;
  }

  return {
    line() {
      return current;
    },
    saidCount() {
      return said;
    },
    tick(tick, ev) {
      if (tick < untilTick && !ev) return;
      if (!ev) {
        if (tick % 1500 === 0) setLine(tick, `${COMMENTATORS[0]}: ${rng.pick(OPENERS)}`);
        return;
      }
      const [who, what] = ev;
      if (what === 'goal') {
        setLine(tick, `${COMMENTATORS[1]}: GOOOL! ${who} — tribun bambu meledak, Rani!`, 420);
      } else if (what === 'shot') {
        setLine(tick, `${COMMENTATORS[0]}: ${rng.pick(SHOT_LINES)}`, 300);
      } else if (what === 'save') {
        setLine(tick, `${COMMENTATORS[1]}: ${rng.pick(SAVE_LINES)}`, 300);
      } else if (what === 'tackle') {
        setLine(tick, `${COMMENTATORS[0]}: ${rng.pick(TACKLE_LINES)}`, 240);
      } else if (what === 'pass') {
        if (rng.chance(0.4)) setLine(tick, `${COMMENTATORS[1]}: ${rng.pick(PASS_LINES)}`, 240);
      } else if (what === 'tired') {
        setLine(tick, `${COMMENTATORS[0]}: ${rng.pick(STAMINA_LINES)}`, 300);
      } else if (what === 'late') {
        setLine(tick, `${COMMENTATORS[1]}: ${rng.pick(LATE_LINES)}`, 360);
      } else if (what === 'rain') {
        setLine(tick, `${COMMENTATORS[0]}: ${rng.pick(RAIN_LINES)}`, 420);
      } else if (what === 'halftime') {
        setLine(tick, `${COMMENTATORS[0]}: Istirahat — teh manis di pinggir lapangan, skor masih terbuka.`, 420);
      } else if (what === 'fulltime') {
        setLine(tick, `${COMMENTATORS[1]}: Peluit panjang! Kabut turun, dan ${who} pulang dengan cerita.`, 600);
      } else if (what === 'penalty') {
        setLine(tick, `${COMMENTATORS[0]}: Penalti! Seluruh lapangan menahan napas.`, 300);
      }
    },
  };
}
