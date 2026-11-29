// GRAVITY WORKS — main: one job, boot and the one loop.
// Input is read every frame, the world advances in fixed 1/60 s steps, and
// the renderer paints what is there. Screens: title, play, paused, help.
//
// ?seed=N fixes the demo pattern. ?shot=cover|flight|build|win (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESET, ACTION_TEST, createInput } from './input.js';
import { createRenderer, SCREEN_HELP, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas, world);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // The build scene shows the ghost beam the player would be placing.
  if (name === 'build') {
    input.state.tool = 'beam';
    input.state.ghostAngle = 0.35;
    input.state.mouse = { x: 430, y: 330, down: false };
  }
  let painted = 0;
  function paint() {
    renderer.draw(world, input, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  world.loadDemo();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.setChallenge(world.state.challenge);
    screen = SCREEN_PLAY;
    announce(`Playing ${world.state.challenge}. Build, then press Space to test.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        world.pauseToggle();
        screen = world.state.mode === 'paused' ? SCREEN_PAUSED : SCREEN_PLAY;
      } else if (screen === SCREEN_PAUSED) {
        world.pauseToggle();
        screen = SCREEN_PLAY;
      }
    }
    if (actions & ACTION_TEST) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_PLAY) {
        if (world.state.mode === 'build') world.startTest();
        else if (world.state.mode === 'test') world.backToBuild();
        else if (world.state.mode === 'paused') { world.pauseToggle(); }
      } else if (screen === SCREEN_PAUSED) {
        world.pauseToggle();
        screen = SCREEN_PLAY;
      }
    }
    if (actions & ACTION_RESET) {
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        world.backToBuild();
        screen = SCREEN_PLAY;
        announce('Rebuilt. Place your parts and test again.');
      }
    }
  }

  function step() {
    world.step(STEP);
    if (world.state.status === 'won' && world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, input, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && world.state.mode === 'test') {
      world.pauseToggle();
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gravity Works. Press Space or click to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
