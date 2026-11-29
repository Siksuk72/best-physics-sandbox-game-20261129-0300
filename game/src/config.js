// GRAVITY WORKS — config: one job, every number the game agrees on.
// Canvas is a fixed 1280x720 stage; the page scales it to the window.
export const STAGE = { width: 1280, height: 720 };

export const STEP = 1 / 60;
export const BEST_KEY = 'gravity-works-best';

// The build area: toolbar rail on the left, HUD bar on top, river at the bottom.
export const UI = {
  railWidth: 132,
  barHeight: 60,
  buildMinX: 140,
  buildMaxX: 1272,
  buildMinY: 68,
  buildMaxY: 712,
};

// The valley: two grass plateaus with a river gap between them. The wooden
// launch ramp is static terrain: its low end is buried so its top meets the
// ground tangentially — a sliding crate rolls up it without hitting a wall.
export const TERRAIN = {
  groundY: 600,
  gapLeft: 520,
  gapRight: 760,
  riverTop: 648,
  flagX: 1150,
  towerTargetY: 220,
  crateStartX: 300,
  crateStartY: 548,
  ramp: { x: 450, y: 600, w: 180, h: 14, angle: -0.078 },
  // Stone piers rising from the river: the deck rests on them, so a bridge
  // the player builds carries its load instead of folding at the joints.
  piers: [{ x: 620 }, { x: 700 }],
  pierTop: 600,
  pierWidth: 36,
};

// Every buildable part: what it costs, how it looks, how it behaves.
export const PARTS = {
  beam:    { label: 'Beam',    cost: 6,  w: 130, h: 14, density: 0.0012, friction: 0.6, color: '#b5772e', key: '1' },
  block:   { label: 'Block',   cost: 5,  w: 54,  h: 54, density: 0.0016, friction: 0.7, color: '#8a5a2b', key: '2' },
  wheel:   { label: 'Wheel',   cost: 8,  r: 27,        density: 0.001,  friction: 0.9, color: '#3d4454', key: '3' },
  ball:    { label: 'Ball',    cost: 3,  r: 22,        density: 0.001,  friction: 0.4, color: '#e2574c', key: '4' },
  rope:    { label: 'Rope',    cost: 4,                density: 0.0006, friction: 0.5, color: '#d9c08a', key: '5' },
  spring:  { label: 'Spring',  cost: 5,                density: 0.0006, friction: 0.5, color: '#4cc2a1', key: '6' },
  thruster:{ label: 'Thruster',cost: 10, w: 34, h: 26,  density: 0.001,  friction: 0.5, color: '#e8b13c', key: '7' },
  balloon: { label: 'Balloon', cost: 7,  r: 30,        density: 0.0004, friction: 0.3, color: '#e2578a', key: '8' },
  grab:    { label: 'Grab',    cost: 0,                density: 0,      friction: 0,   color: '#7fb2ff', key: '9' },
  erase:   { label: 'Erase',   cost: 0,                density: 0,      friction: 0,   color: '#ff7a6b', key: '0' },
};

// Tools in rail order (the rail shows these top to bottom).
export const TOOL_ORDER = ['beam', 'block', 'wheel', 'ball', 'rope', 'spring', 'thruster', 'balloon', 'grab', 'erase'];

// The three guided challenges plus free build.
export const CHALLENGES = {
  bridge: {
    name: 'BRIDGE THE GAP',
    goal: 'Bridge the river and roll the red crate onto the far bank.',
    budget: 80,
    hint: 'Pin beams end to end. Long spans sag — triangulate!',
  },
  tower: {
    name: 'SKY TOWER',
    goal: 'Stack parts above the gold line and hold them there 3 s.',
    budget: 90,
    hint: 'Wide base, light top. Balloons lift, beams brace.',
  },
  rover: {
    name: 'ROVER RUN',
    goal: 'Build a rover, drive it over the gap to the flag.',
    budget: 90,
    hint: 'Wheels motor when you hold D. Thrusters push. Mind the gap!',
  },
  free: {
    name: 'FREE BUILD',
    goal: 'No budget, no goal — build, break, launch, repeat.',
    budget: 999,
    hint: 'Space tests your build. Breaking joints scores style points.',
  },
};

export const CHALLENGE_ORDER = ['bridge', 'tower', 'rover', 'free'];

// Sunset valley palette — original art, drawn in code.
export const COLORS = {
  skyTop: '#2b1d4e',
  skyMid: '#c94b6d',
  skyLow: '#f2a65a',
  sun: '#ffd97a',
  hillFar: '#5a3a6e',
  hillNear: '#3c2a55',
  grass: '#5da24a',
  dirt: '#6e4a2f',
  dirtDark: '#54371f',
  river: '#3fa7c9',
  riverDark: '#2b7ea3',
  wood: '#b5772e',
  woodDark: '#7d4f1c',
  metal: '#3d4454',
  metalLight: '#6b768c',
  rope: '#d9c08a',
  spring: '#4cc2a1',
  crate: '#c94b3d',
  banner: '#ffd97a',
};

// Shared UI layout: rail buttons, top-bar controls and challenge tabs.
// input.js hit-tests these rects; render.js draws them — one source of truth.
export const LAYOUT = {
  railButton(x, index) { return { x, y: 68 + index * 58, w: 116, h: 52 }; },
  testButton: { x: 1095, y: 8, w: 180, h: 44 },
  gravityMinus: { x: 800, y: 12, w: 30, h: 36 },
  gravityPlus: { x: 866, y: 12, w: 30, h: 36 },
  windMinus: { x: 940, y: 12, w: 30, h: 36 },
  windPlus: { x: 1006, y: 12, w: 30, h: 36 },
  soundButton: { x: 1045, y: 8, w: 42, h: 44 },
  challengeTab(index) { return { x: 170 + index * 146, y: 8, w: 140, h: 44 }; },
  helpButton: { x: 150, y: 664, w: 116, h: 44 },
};

// Joints snap when stretched past this multiple of their rest length.
export const BREAK_STRETCH = { beam: 1.5, rope: 1.55, spring: 2.1, block: 1.5 };
