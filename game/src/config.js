// SENJA DERBY — configuration: the world, the clubs, the pitches, the modes.
// One job: every number and name the sim and the renderer share, in one place.
// Nothing here reads the clock or the network; everything is a literal.

export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// Playfield in canvas pixels. The stands, the scoreboard and the ticker live
// outside this rectangle; the sim works in the same coordinates.
export const PITCH = { x: 140, y: 110, w: 1000, h: 620 };
export const GOAL_HALF = 62; // half-height of the goal mouth
export const GOAL_DEPTH = 30;
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// Fixed-step sim: 60 ticks a second, 90 game-minutes in 180 real seconds.
export const TICK = 1 / 60;
export const MATCH_TICKS = 10800; // 180 s
export const HALF_TICKS = 5400;
export const GAME_MINUTES = 90;
export const TICKS_PER_MINUTE = 120; // 2 real seconds per game-minute

// Movement and ball physics (units are canvas pixels, speeds px/second).
export const PLAYER_BASE_SPEED = 235;
export const SPRINT_MULT = 1.38;
export const PLAYER_RADIUS = 15;
export const BALL_RADIUS = 8;
export const PASS_SPEED = 560;
export const SHOT_SPEED = 820;
export const CHIP_SPEED = 520;
export const BALL_FRICTION_DRY = 1.15; // per second, exponential damping
export const BALL_FRICTION_WET = 0.35;
export const BALL_FRICTION_NIGHT = 0.95;
export const BALL_GRAVITY = 1500; // px/s^2 on the z axis
export const TRAP_RADIUS = 34;
export const TACKLE_RADIUS = 34;
export const TACKLE_COOLDOWN_TICKS = 45;
export const SHOOT_RANGE = 330;

// Stamina: 100 points. Sprint drains, rest restores; tired legs are slower
// and shoot softer, so shaping a move beats holding sprint.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 24; // per second of sprinting
export const STAMINA_REGEN = 11; // per second while not sprinting
export const TIRED_SPEED_FLOOR = 0.72;

// The eight clubs of the Senja league. Each has a home colour, an away
// colour, a star player with a named skill, and a motto the radio quotes.
export const TEAMS = [
  { id: 'senja', name: 'Senja United', short: 'SEN', home: '#ff7a1a', away: '#ffd23f', star: 'Bima Prasetyo', skill: 'Rocket Shot', mod: { shot: 1.15 }, motto: 'Main sampai senja!' },
  { id: 'kali', name: 'Kali FC', short: 'KAL', home: '#1e6fd9', away: '#7ec8ff', star: 'Sinta Maharani', skill: 'River Dribble', mod: { dribble: 1.12 }, motto: 'Mengalir terus!' },
  { id: 'merpati', name: 'Merpati City', short: 'MER', home: '#f2f2f2', away: '#9db3c8', star: 'Joko Wibowo', skill: 'Pigeon Pass', mod: { pass: 0.7 }, motto: 'Terbang tinggi!' },
  { id: 'garuda', name: 'Garuda Putih', short: 'GAR', home: '#d21f2b', away: '#ffffff', star: 'Agus Santoso', skill: 'Thunder Shot', mod: { shot: 1.12, resist: 0.9 }, motto: 'Sayap tak patah!' },
  { id: 'ombak', name: 'Ombak FC', short: 'OMB', home: '#0e9594', away: '#a7e8e0', star: 'Maya Kusuma', skill: 'Wave Turn', mod: { dribble: 1.1, trap: 6 }, motto: 'Datang bergelombang!' },
  { id: 'bambu', name: 'Bambu Rovers', short: 'BAM', home: '#3f7d2c', away: '#c8e64a', star: 'Rudi Hartono', skill: 'Bamboo Shield', mod: { resist: 0.8 }, motto: 'Lentur tak patah!' },
  { id: 'langit', name: 'Langit FC', short: 'LAN', home: '#7b5cff', away: '#d9ccff', star: 'Fajar Nugroho', skill: 'Sky Header', mod: { trap: 8 }, motto: 'Setinggi langit!' },
  { id: 'pelita', name: 'Pelita Jaya', short: 'PEL', home: '#f5b301', away: '#3a2c00', star: 'Tono Prasetyo', skill: 'Lantern Chip', mod: { pass: 0.8, shot: 1.05 }, motto: 'Terang di ujung!' },
];

// Three pitches. Rain changes the ball: it slides further and shots skid.
export const PITCHES = [
  { id: 'senja', name: 'Lapangan Senja', desc: 'Golden hour on the riverbank', friction: BALL_FRICTION_DRY, weather: 'sunset', sky: ['#ff9a3d', '#7a2d5e'], grassA: '#3d9b4f', grassB: '#358a45' },
  { id: 'hujan', name: 'Lapangan Hujan', desc: 'Rain on the tin roofs', friction: BALL_FRICTION_WET, weather: 'rain', sky: ['#3a4a5e', '#1c2733'], grassA: '#2f7d3c', grassB: '#2a7036' },
  { id: 'lampu', name: 'Lapangan Lampu', desc: 'Floodlights after dark', friction: BALL_FRICTION_NIGHT, weather: 'night', sky: ['#0d1530', '#1c2a52'], grassA: '#3a8f47', grassB: '#337f3f' },
];

// Five ways to play. The cup is an 8-team knockout; the shootout is best of
// five; golden goal ends on the first goal; training has no clock.
export const MODES = [
  { id: 'quick', name: 'Quick Match', desc: 'One 90-minute match, first to the whistle' },
  { id: 'cup', name: 'Senja Cup', desc: '8-team knockout: QF, SF, Final — lift the Golden Hour Cup' },
  { id: 'pens', name: 'Penalty Shootout', desc: 'Best of five from the spot, keeper reads your run-up' },
  { id: 'training', name: 'Training', desc: 'Free play: cones, target zones, no clock, no crowd pressure' },
  { id: 'golden', name: 'Golden Goal', desc: 'First goal wins — ten minutes, then sudden death' },
];

export const DIFFICULTIES = [
  { id: 'amateur', name: 'Amateur', aiSpeed: 0.86, aiReactTicks: 24, passError: 36, label: 'Sunday league' },
  { id: 'semipro', name: 'Semi-Pro', aiSpeed: 1.0, aiReactTicks: 14, passError: 20, label: 'League standard' },
  { id: 'legend', name: 'Legend', aiSpeed: 1.1, aiReactTicks: 7, passError: 10, label: 'They never miss' },
];

// Roles on a 5-a-side team: one keeper, two backs, one mid, one striker.
export const FORMATION = [
  { role: 'GK', hx: 0.045, hy: 0.5 },
  { role: 'DF', hx: 0.26, hy: 0.28 },
  { role: 'DF', hx: 0.26, hy: 0.72 },
  { role: 'MF', hx: 0.5, hy: 0.5 },
  { role: 'FW', hx: 0.74, hy: 0.5 },
];

// The named deadline on the scoreboard: when the clock hits 90:00 the river
// fog rolls in and the match is over, whatever the score.
export const DEADLINE_NAME = 'FOG ROLLS IN';
export const CUP_NAME = 'Golden Hour Cup';
export const STADIUM_NAME = 'Lapangan Senja';
export const RADIO_NAME = 'Radio Senja 88.4 FM';
export const COMMENTATORS = ['Rani', 'Gilang'];
