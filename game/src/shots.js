// GRAVITY WORKS — shots: one job, the four staged screenshot scenes.
// Each one builds with the real placement rules and steps the real physics
// forward, so every screenshot is what a short game really looks like.
import { STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

function stepSeconds(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP);
}

function buildTrussBridge(world) {
  // Three beams end to end across the gap, pinned where their ends meet,
  // resting on the stone piers and the banks: a deck the crate can cross.
  // The 2 px gaps keep the beams from spawning overlapped, which the
  // solver would blast apart.
  world.addPart('beam', 605, 593, 0);
  world.addPart('beam', 737, 593, 0);
  world.addPart('beam', 869, 593, 0);
}

function buildSaggingBridge(world) {
  // The deck plus a heavy block riding the middle: it sags, a joint or
  // two may snap, the crate is mid-crossing — collapse in progress.
  buildTrussBridge(world);
  world.addPart('block', 737, 552, 0.05);
  world.addPart('ball', 880, 560, 0);
  world.addPart('wheel', 950, 570, 0);
}

function buildRover(world) {
  world.addPart('beam', 330, 540, 0);
  world.addPart('wheel', 288, 572, 0);
  world.addPart('wheel', 372, 572, 0);
  world.addPart('block', 330, 508, 0);
  world.attachThruster(330, 540);
  // The rover crosses on the same deck a bridge player would build.
  world.addPart('beam', 605, 593, 0);
  world.addPart('beam', 737, 593, 0);
  world.addPart('beam', 869, 593, 0);
}

function buildTower(world) {
  world.addPart('block', 300, 572, 0);
  world.addPart('block', 300, 518, 0);
  world.addPart('block', 300, 464, 0);
  world.addPart('beam', 300, 428, 0);
  world.addPart('block', 270, 396, 0);
  world.addPart('block', 330, 396, 0);
  world.addPart('beam', 300, 360, 0);
  const balloon = world.addPart('balloon', 300, 250, 0);
  if (balloon) world.addRope(300, 280, 300, 345);
}

/**
 * Set `world` to the named scene and return the screen to draw and the best
 * score to show. Scenes: cover (bridge sagging, crate mid-crossing),
 * flight (rover airborne over the gap), build (tower half-built, build mode),
 * win (bridge held, crate across, challenge complete).
 */
export function stageShot(name, world) {
  if (name === 'flight') {
    world.setChallenge('rover');
    buildRover(world);
    world.startTest();
    world.state.driveHeld = true;
    stepSeconds(world, 1.2);
    world.state.driveHeld = false;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    world.setChallenge('tower');
    buildTower(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'win') {
    world.setChallenge('bridge');
    buildTrussBridge(world);
    world.startTest();
    for (let i = 0; i < 14 / STEP; i += 1) {
      world.step(STEP);
      if (world.state.status === 'won') break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // cover: the sagging bridge, crate mid-crossing.
  world.setChallenge('bridge');
  buildSaggingBridge(world);
  world.startTest();
  stepSeconds(world, 2.0);
  return { screen: SCREEN_PLAY, best: 0 };
}
