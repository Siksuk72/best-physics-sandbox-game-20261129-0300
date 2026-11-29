// GRAVITY WORKS — input: one job, mouse and keyboard into game actions.
// The rail and top bar are hit-tested against LAYOUT; the canvas itself
// places parts, drags bodies and draws rope/spring lines.
import { CHALLENGE_ORDER, LAYOUT, PARTS, STAGE, TOOL_ORDER, UI } from './config.js';
import { isMuted, playClick, playErase, playPlace, setMuted, unlockAudio } from './audio.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_TEST = 4;
export const ACTION_RESET = 8;

function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

export function createInput(canvas, world) {
  const state = {
    tool: 'beam',
    ghostAngle: 0,
    mouse: { x: 0, y: 0, down: false },
    ropeStart: null,
    springStart: null,
    draggingBuild: false,
    actions: 0,
    keys: {},
  };

  function toStage(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE.width,
      y: ((clientY - rect.top) / rect.height) * STAGE.height,
    };
  }

  function selectTool(tool) {
    state.tool = tool;
    state.ropeStart = null;
    state.springStart = null;
    playClick();
  }

  // Returns true when the click landed on chrome (rail / bar / tabs).
  function hitChrome(x, y) {
    const s = world.state;
    for (let i = 0; i < TOOL_ORDER.length; i += 1) {
      if (inRect(x, y, LAYOUT.railButton(8, i))) {
        selectTool(TOOL_ORDER[i]);
        return true;
      }
    }
    for (let i = 0; i < CHALLENGE_ORDER.length; i += 1) {
      if (inRect(x, y, LAYOUT.challengeTab(i))) {
        world.setChallenge(CHALLENGE_ORDER[i]);
        playClick();
        return true;
      }
    }
    if (inRect(x, y, LAYOUT.testButton)) {
      if (s.mode === 'build' || s.mode === 'paused') {
        if (s.mode === 'paused') { s.mode = 'test'; }
        else world.startTest();
      } else if (s.mode === 'test') world.backToBuild();
      playClick();
      return true;
    }
    if (inRect(x, y, LAYOUT.gravityMinus)) { s.gravity = Math.max(0, +(s.gravity - 0.25).toFixed(2)); world.engine.gravity.y = s.gravity; playClick(); return true; }
    if (inRect(x, y, LAYOUT.gravityPlus)) { s.gravity = Math.min(2, +(s.gravity + 0.25).toFixed(2)); world.engine.gravity.y = s.gravity; playClick(); return true; }
    if (inRect(x, y, LAYOUT.windMinus)) { s.wind = Math.max(-1, +(s.wind - 0.25).toFixed(2)); playClick(); return true; }
    if (inRect(x, y, LAYOUT.windPlus)) { s.wind = Math.min(1, +(s.wind + 0.25).toFixed(2)); playClick(); return true; }
    if (inRect(x, y, LAYOUT.soundButton)) {
      setMuted(!isMuted());
      playClick();
      return true;
    }
    return false;
  }

  function placeAt(x, y) {
    const s = world.state;
    const tool = state.tool;
    if (tool === 'grab') {
      if (s.mode === 'build') {
        if (world.moveBuildPart(x, y)) playClick();
      } else if (s.mode === 'test') {
        world.startDrag(x, y);
      }
      return;
    }
    if (tool === 'erase') {
      const body = world.bodyAt(x, y);
      if (body) {
        const part = world.partOf(body);
        if (part && world.removePart(part)) { playErase(); }
      }
      return;
    }
    if (s.mode !== 'build') return;
    if (tool === 'rope') {
      if (!state.ropeStart) { state.ropeStart = { x, y }; playClick(); }
      else {
        if (world.addRope(state.ropeStart.x, state.ropeStart.y, x, y)) playPlace();
        state.ropeStart = null;
      }
      return;
    }
    if (tool === 'spring') {
      if (!state.springStart) { state.springStart = { x, y }; playClick(); }
      else {
        if (world.addSpring(state.springStart.x, state.springStart.y, x, y)) playPlace();
        state.springStart = null;
      }
      return;
    }
    if (tool === 'thruster') {
      if (world.attachThruster(x, y)) playPlace();
      return;
    }
    const part = world.addPart(tool, x, y, state.ghostAngle);
    if (part) playPlace();
  }

  canvas.addEventListener('mousedown', (event) => {
    unlockAudio();
    const p = toStage(event.clientX, event.clientY);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    state.mouse.down = true;
    if (hitChrome(p.x, p.y)) return;
    placeAt(p.x, p.y);
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = toStage(event.clientX, event.clientY);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    if (state.mouse.down && state.tool === 'grab' && world.state.mode === 'test') world.moveDrag(p.x, p.y);
    if (state.mouse.down && state.tool === 'grab' && world.state.mode === 'build') world.moveBuildPart(p.x, p.y);
  });

  window.addEventListener('mouseup', () => {
    state.mouse.down = false;
    world.endDrag();
  });

  window.addEventListener('keydown', (event) => {
    unlockAudio();
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    state.keys[key] = true;
    if (key === ' ') { state.actions |= ACTION_TEST; event.preventDefault(); }
    else if (key === 'p' || key === 'escape') state.actions |= ACTION_PAUSE;
    else if (key === 'r') state.actions |= ACTION_RESET;
    else if (key === 'c') { world.clearBuild(); playErase(); }
    else if (key === 'm') { setMuted(!isMuted()); }
    else if (key === 'f') { world.state.thrustersOn = !world.state.thrustersOn; playClick(); }
    else if (key === 'd') { world.state.driveHeld = true; }
    else if (key === 'q') { state.ghostAngle -= Math.PI / 12; }
    else if (key === 'e') { state.ghostAngle += Math.PI / 12; }
    else if (key === 'h') { state.actions |= ACTION_CONFIRM; }
    else {
      for (const tool of TOOL_ORDER) {
        if (PARTS[tool].key === key) { selectTool(tool); break; }
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    state.keys[key] = false;
    if (key === 'd') world.state.driveHeld = false;
  });

  function takeActions() {
    const a = state.actions;
    state.actions = 0;
    return a;
  }

  return { state, takeActions, selectTool, toStage };
}
