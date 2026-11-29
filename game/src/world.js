// GRAVITY WORKS — world: one job, the Matter.js simulation.
// Build mode holds parts still; TEST mode lets gravity, wind, joints and
// breakage do their work. Joints snap when stretched past their limit,
// and each challenge watches for its own win or loss.
import { BREAK_STRETCH, CHALLENGES, PARTS, STAGE, STEP, TERRAIN, UI } from './config.js';
import { createParticles } from './particles.js';
import { playCreak, playPop, playSnap, playSplash, playThud, playWin, startThruster, stopThruster } from './audio.js';

const M = window.Matter;
const { Engine, Bodies, Body, Composite, Constraint, Events, Vector } = M;

let nextPartId = 1;

function worldPoint(body, local) {
  if (!body) return { x: local.x, y: local.y };
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return { x: body.position.x + local.x * c - local.y * s, y: body.position.y + local.x * s + local.y * c };
}

function localPoint(body, world) {
  const dx = world.x - body.position.x;
  const dy = world.y - body.position.y;
  const c = Math.cos(-body.angle);
  const s = Math.sin(-body.angle);
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

function anchorDistance(joint) {
  const a = worldPoint(joint.aPart ? joint.aPart.body : null, joint.aLocal);
  const b = worldPoint(joint.bPart ? joint.bPart.body : null, joint.bLocal);
  return Vector.magnitude(Vector.sub(a, b));
}

export function createWorld(random) {
  const engine = Engine.create({ enableSleeping: false });
  engine.constraintIterations = 4;
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  engine.gravity.y = 1;
  const particles = createParticles();
  const state = {
    mode: 'build',
    challenge: 'bridge',
    parts: [],
    joints: [],
    thrusters: [],
    balloons: [],
    score: 0,
    boltsSpent: 0,
    bolts: CHALLENGES.bridge.budget,
    status: 'playing',
    statusTimer: 0,
    restTimer: 0,
    message: '',
    messageTimer: 0,
    gravity: 1,
    wind: 0,
    time: 0,
    driveHeld: false,
    thrustersOn: true,
    breaks: 0,
    lostParts: 0,
    bestHeight: 0,
    crate: null,
    drag: null,
    events: [],
  };

  // ---- terrain: two grass plateaus, a river gap, invisible walls ----
  const groundMat = { isStatic: true, friction: 0.5, restitution: 0.05, label: 'ground' };
  const leftGround = Bodies.rectangle((TERRAIN.gapLeft) / 2, TERRAIN.groundY + 60, TERRAIN.gapLeft, 120, groundMat);
  const rightGround = Bodies.rectangle((TERRAIN.gapRight + STAGE.width) / 2, TERRAIN.groundY + 60, STAGE.width - TERRAIN.gapRight, 120, groundMat);
  const leftWall = Bodies.rectangle(-30, STAGE.height / 2, 60, STAGE.height * 2, { isStatic: true, label: 'wall' });
  const rightWall = Bodies.rectangle(STAGE.width + 30, STAGE.height / 2, 60, STAGE.height * 2, { isStatic: true, label: 'wall' });
  const ceiling = Bodies.rectangle(STAGE.width / 2, -40, STAGE.width * 2, 60, { isStatic: true, label: 'wall' });
  const ramp = Bodies.rectangle(TERRAIN.ramp.x, TERRAIN.ramp.y, TERRAIN.ramp.w, TERRAIN.ramp.h, {
    isStatic: true, angle: TERRAIN.ramp.angle, friction: 0.5, label: 'ground',
  });
  const piers = TERRAIN.piers.map((p) => Bodies.rectangle(p.x, (TERRAIN.pierTop + STAGE.height) / 2, TERRAIN.pierWidth, STAGE.height - TERRAIN.pierTop, {
    isStatic: true, friction: 0.5, label: 'ground',
  }));
  Composite.add(engine.world, [leftGround, rightGround, leftWall, rightWall, ceiling, ramp, ...piers]);
  const terrain = [leftGround, rightGround];

  function say(text, seconds) {
    state.message = text;
    state.messageTimer = seconds ?? 2.5;
  }

  function budgetLeft() {
    return state.bolts - state.boltsSpent;
  }

  function endpointsOf(part) {
    const def = PARTS[part.kind];
    if (part.kind === 'beam') {
      const half = def.w / 2;
      return [{ x: -half, y: 0 }, { x: half, y: 0 }];
    }
    if (part.kind === 'block') {
      const h = def.w / 2;
      return [{ x: -h, y: -h }, { x: h, y: -h }, { x: -h, y: h }, { x: h, y: h }];
    }
    if (part.kind === 'wheel' || part.kind === 'ball' || part.kind === 'balloon') return [{ x: 0, y: 0 }];
    return [];
  }

  // Pin a new part to nearby parts where their ends meet: that is how a
  // bridge holds together, and why a long span sags and snaps. Only
  // endpoint-to-endpoint pins, at most two per pair, so the solver never
  // fights a knot of overlapping constraints.
  function connectNearby(part) {
    const mine = endpointsOf(part);
    if (mine.length === 0) return;
    let made = 0;
    for (const other of state.parts) {
      if (other === part || made >= 4) continue;
      const theirs = endpointsOf(other);
      for (const a of mine) {
        for (const b of theirs) {
          const pa = worldPoint(part.body, a);
          const pb = worldPoint(other.body, b);
          const dist = Vector.magnitude(Vector.sub(pa, pb));
          if (dist < 48) {
            addJointRecord(part, a, other, b, dist, 0.6, part.kind);
            made += 1;
            if (made >= 4) break;
          }
        }
        if (made >= 4) break;
      }
    }
  }

  function addJointRecord(aPart, aLocal, bPart, bLocal, length, stiffness, kind) {
    const record = {
      aPart, aLocal, bPart, bLocal, length,
      stiffness, damping: 0.08,
      kind: kind ?? 'beam',
      breakAt: BREAK_STRETCH[kind ?? 'beam'] ?? 1.3,
      broken: false,
      constraint: null,
      extra: [],
    };
    record.constraint = Constraint.create({
      bodyA: aPart ? aPart.body : undefined,
      pointA: aPart ? aLocal : aLocal,
      bodyB: bPart ? bPart.body : undefined,
      pointB: bPart ? bLocal : bLocal,
      length, stiffness, damping: 0.08,
    });
    Composite.add(engine.world, record.constraint);
    // A splice plate: a second pin 24 px back from the joint on each side.
    // Two pins between the same pair resist rotation, so a beam deck holds
    // instead of folding like a rope. Wheels keep a single centre pin so
    // they can still spin.
    const rigid = (kind === 'beam' || kind === 'block') && aPart && bPart;
    if (rigid) {
      const pullIn = (local) => {
        const d = Math.hypot(local.x, local.y);
        if (d < 30) return null;
        const k = (d - 24) / d;
        return { x: local.x * k, y: local.y * k };
      };
      const a2 = pullIn(aLocal);
      const b2 = pullIn(bLocal);
      if (a2 && b2) {
        const wa = worldPoint(aPart.body, a2);
        const wb = worldPoint(bPart.body, b2);
        const len2 = Math.max(2, Vector.magnitude(Vector.sub(wa, wb)));
        const c2 = Constraint.create({
          bodyA: aPart.body, pointA: a2, bodyB: bPart.body, pointB: b2,
          length: len2, stiffness: 0.6, damping: 0.08,
        });
        Composite.add(engine.world, c2);
        record.extra.push({ aLocal: a2, bLocal: b2, length: len2, constraint: c2 });
      }
    }
    state.joints.push(record);
    return record;
  }

  function addPart(kind, x, y, angle) {
    const def = PARTS[kind];
    if (!def) return null;
    const cost = def.cost;
    if (state.boltsSpent + cost > state.bolts) {
      say('Not enough bolts! Erase something or pick a cheaper part.');
      return null;
    }
    const cx = Math.max(UI.buildMinX + 20, Math.min(UI.buildMaxX - 20, x));
    const cy = Math.max(UI.buildMinY + 20, Math.min(UI.buildMaxY - 20, y));
    let body = null;
    // Bodies are created dynamic, then held static for build mode: a body
    // created static keeps infinite mass when setStatic(false) is called
    // (matter-js 0.20.0) and its position turns NaN on the first step.
    const opts = { angle: angle ?? 0, friction: def.friction, restitution: 0.08, density: def.density, label: kind };
    if (kind === 'beam') body = Bodies.rectangle(cx, cy, def.w, def.h, opts);
    else if (kind === 'block') body = Bodies.rectangle(cx, cy, def.w, def.h, { ...opts, chamfer: { radius: 4 } });
    else if (kind === 'wheel') body = Bodies.circle(cx, cy, def.r, { ...opts, friction: 0.9, restitution: 0.1 });
    else if (kind === 'ball') body = Bodies.circle(cx, cy, def.r, { ...opts, restitution: 0.55 });
    else if (kind === 'balloon') body = Bodies.circle(cx, cy, def.r, { ...opts, restitution: 0.3 });
    else if (kind === 'thruster') body = Bodies.rectangle(cx, cy, def.w, def.h, opts);
    if (!body) return null;
    Body.setStatic(body, true);
    const part = { id: nextPartId++, kind, body, x0: cx, y0: cy, angle0: angle ?? 0, cost };
    Composite.add(engine.world, body);
    state.parts.push(part);
    state.boltsSpent += cost;
    if (kind === 'balloon') state.balloons.push(part);
    connectNearby(part);
    return part;
  }

  function addRope(x1, y1, x2, y2) {
    const aBody = bodyAt(x1, y1);
    const bBody = bodyAt(x2, y2);
    const aLocal = aBody ? localPoint(aBody, { x: x1, y: y1 }) : { x: x1, y: y1 };
    const bLocal = bBody ? localPoint(bBody, { x: x2, y: y2 }) : { x: x2, y: y2 };
    const length = Math.max(30, Vector.magnitude({ x: x2 - x1, y: y2 - y1 }));
    const record = addJointRecord(aBody ? partOf(aBody) : null, aLocal, bBody ? partOf(bBody) : null, bLocal, length, 0.9, 'rope');
    if (state.boltsSpent + PARTS.rope.cost > state.bolts) {
      removeJoint(record);
      say('Not enough bolts for that rope.');
      return null;
    }
    state.boltsSpent += PARTS.rope.cost;
    record.isRope = true;
    record.sag = length;
    return record;
  }

  function addSpring(x1, y1, x2, y2) {
    const aBody = bodyAt(x1, y1);
    const bBody = bodyAt(x2, y2);
    if (!aBody && !bBody) return null;
    if (state.boltsSpent + PARTS.spring.cost > state.bolts) {
      say('Not enough bolts for that spring.');
      return null;
    }
    const aLocal = aBody ? localPoint(aBody, { x: x1, y: y1 }) : { x: x1, y: y1 };
    const bLocal = bBody ? localPoint(bBody, { x: x2, y: y2 }) : { x: x2, y: y2 };
    const length = Math.max(24, Vector.magnitude({ x: x2 - x1, y: y2 - y1 }));
    const record = addJointRecord(aBody ? partOf(aBody) : null, aLocal, bBody ? partOf(bBody) : null, bLocal, length, 0.06, 'spring');
    record.constraint.damping = 0.12;
    record.isSpring = true;
    state.boltsSpent += PARTS.spring.cost;
    return record;
  }

  function attachThruster(x, y) {
    const body = bodyAt(x, y);
    if (!body) {
      const part = addPart('thruster', x, y, 0);
      if (part) state.thrusters.push({ body: part.body, local: { x: 0, y: 0 }, part });
      return part ?? null;
    }
    const part = partOf(body);
    if (!part) return null;
    if (state.boltsSpent + PARTS.thruster.cost > state.bolts) {
      say('Not enough bolts for that thruster.');
      return null;
    }
    state.boltsSpent += PARTS.thruster.cost;
    const local = localPoint(body, { x, y });
    state.thrusters.push({ body, local, part });
    return part;
  }

  function partOf(body) {
    return state.parts.find((p) => p.body === body) ?? null;
  }

  function bodyAt(x, y) {
    const found = M.Query.point(Composite.allBodies(engine.world), { x, y });
    const dynamic = found.filter((b) => b.label !== 'ground' && b.label !== 'wall');
    return dynamic.length > 0 ? dynamic[dynamic.length - 1] : null;
  }

  function removeJoint(record) {
    if (record.constraint) Composite.remove(engine.world, record.constraint);
    record.constraint = null;
    for (const e of record.extra) {
      if (e.constraint) Composite.remove(engine.world, e.constraint);
      e.constraint = null;
    }
    const i = state.joints.indexOf(record);
    if (i >= 0) state.joints.splice(i, 1);
  }

  function removePart(part) {
    if (!part || part.kind === 'crate') return false;
    for (const joint of [...state.joints]) {
      if (joint.aPart === part || joint.bPart === part) removeJoint(joint);
    }
    state.thrusters = state.thrusters.filter((t) => t.part !== part && t.body !== part.body);
    state.balloons = state.balloons.filter((b) => b !== part);
    Composite.remove(engine.world, part.body);
    const i = state.parts.indexOf(part);
    if (i >= 0) state.parts.splice(i, 1);
    state.boltsSpent = Math.max(0, state.boltsSpent - Math.floor(part.cost / 2));
    return true;
  }

  function makeCrate() {
    const body = Bodies.rectangle(TERRAIN.crateStartX, TERRAIN.crateStartY, 52, 52, {
      friction: 0.05, restitution: 0.05, density: 0.002, label: 'crate',
    });
    Body.setStatic(body, true);
    const crate = { id: nextPartId++, kind: 'crate', body, x0: TERRAIN.crateStartX, y0: TERRAIN.crateStartY, angle0: 0, cost: 0 };
    Composite.add(engine.world, body);
    state.parts.push(crate);
    state.crate = crate;
    return crate;
  }

  function clearBuild() {
    for (const part of [...state.parts]) {
      if (part.kind === 'crate') continue;
      Composite.remove(engine.world, part.body);
    }
    for (const joint of [...state.joints]) removeJoint(joint);
    state.parts = state.parts.filter((p) => p.kind === 'crate');
    state.thrusters = [];
    state.balloons = [];
    state.boltsSpent = 0;
    state.breaks = 0;
    state.lostParts = 0;
    resetPositions();
  }

  function resetPositions() {
    for (const part of state.parts) {
      Body.setPosition(part.body, { x: part.x0, y: part.y0 });
      Body.setAngle(part.body, part.angle0);
      Body.setVelocity(part.body, { x: 0, y: 0 });
      Body.setAngularVelocity(part.body, 0);
      Body.setStatic(part.body, true);
    }
    for (const joint of state.joints) {
      if (joint.broken) {
        joint.broken = false;
        joint.constraint = Constraint.create({
          bodyA: joint.aPart ? joint.aPart.body : undefined,
          pointA: joint.aLocal,
          bodyB: joint.bPart ? joint.bPart.body : undefined,
          pointB: joint.bLocal,
          length: joint.length, stiffness: joint.stiffness, damping: joint.damping,
        });
        Composite.add(engine.world, joint.constraint);
        for (const e of joint.extra) {
          e.constraint = Constraint.create({
            bodyA: joint.aPart.body, pointA: e.aLocal,
            bodyB: joint.bPart.body, pointB: e.bLocal,
            length: e.length, stiffness: 0.6, damping: 0.08,
          });
          Composite.add(engine.world, e.constraint);
        }
      }
    }
    particles.clear();
    state.status = 'playing';
    state.statusTimer = 0;
    state.restTimer = 0;
    state.time = 0;
    stopThruster();
  }

  function setChallenge(id) {
    state.challenge = id;
    state.bolts = CHALLENGES[id].budget;
    clearBuild();
    state.score = 0;
    state.mode = 'build';
  }

  function startTest() {
    if (state.parts.filter((p) => p.kind !== 'crate').length === 0) {
      say('Build something first — pick a part from the rail and click to place it.', 3);
      return false;
    }
    for (const part of state.parts) Body.setStatic(part.body, false);
    state.mode = 'test';
    state.time = 0;
    state.status = 'playing';
    state.restTimer = 0;
    if (state.challenge === 'bridge' && state.crate) {
      Body.setVelocity(state.crate.body, { x: 6, y: 0 });
    }
    return true;
  }

  function backToBuild() {
    state.mode = 'build';
    resetPositions();
    say('Back to build — tweak it and test again (Space).', 2.5);
  }

  function pauseToggle() {
    if (state.mode === 'test') { state.mode = 'paused'; }
    else if (state.mode === 'paused') { state.mode = 'test'; }
  }

  function breakJoint(joint) {
    joint.broken = true;
    if (joint.constraint) Composite.remove(engine.world, joint.constraint);
    joint.constraint = null;
    for (const e of joint.extra) {
      if (e.constraint) Composite.remove(engine.world, e.constraint);
      e.constraint = null;
    }
    const a = worldPoint(joint.aPart ? joint.aPart.body : null, joint.aLocal);
    const b = worldPoint(joint.bPart ? joint.bPart.body : null, joint.bLocal);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    particles.splinters(mx, my, joint.kind === 'rope' ? '#d9c08a' : '#b5772e', 12);
    playSnap();
    state.breaks += 1;
    if (state.challenge === 'free') state.score += 5;
  }

  function checkBreaks() {
    for (const joint of [...state.joints]) {
      if (joint.broken || !joint.constraint) continue;
      const dist = anchorDistance(joint);
      // A pin made at (nearly) one point snaps when pulled apart in
      // absolute terms; a longer link snaps when stretched past its ratio.
      const snapped = joint.length < 8 ? dist > 26 : dist / joint.length > joint.breakAt;
      if (snapped) breakJoint(joint);
      else if (dist / Math.max(8, joint.length) > joint.breakAt * 0.85 && Math.random() < 0.02) playCreak();
    }
  }

  function winChallenge() {
    if (state.status !== 'playing') return;
    state.status = 'won';
    state.statusTimer = 0;
    const timeBonus = Math.max(0, 300 - Math.floor(state.time) * 10);
    const budgetBonus = budgetLeft() * 5;
    const gained = 500 + timeBonus + budgetBonus;
    state.score += gained;
    particles.confetti(STAGE.width / 2, 200, 90);
    playWin();
    say(`CHALLENGE COMPLETE! +${gained} points`, 5);
  }

  function loseChallenge(reason) {
    if (state.status !== 'playing') return;
    state.status = 'lost';
    state.statusTimer = 0;
    playSplash();
    say(reason, 4);
  }

  function checkChallenge(dt) {
    if (state.mode !== 'test' || state.status !== 'playing') return;
    const crate = state.crate;
    if (state.challenge === 'bridge' && crate) {
      const p = crate.body.position;
      const speed = Vector.magnitude(crate.body.velocity);
      if (p.y > TERRAIN.riverTop + 20 && p.x > TERRAIN.gapLeft && p.x < TERRAIN.gapRight) {
        loseChallenge('The crate sank in the river! Strengthen the bridge and try again.');
        return;
      }
      if (p.x > TERRAIN.gapRight + 24 && p.y < TERRAIN.groundY + 10) {
        if (speed < 0.6) {
          state.restTimer += dt;
          if (state.restTimer > 2) winChallenge();
        } else state.restTimer = 0;
      } else state.restTimer = 0;
    } else if (state.challenge === 'tower') {
      let top = Infinity;
      for (const part of state.parts) {
        if (part.kind === 'crate') continue;
        top = Math.min(top, part.body.position.y);
      }
      state.bestHeight = Math.max(state.bestHeight, TERRAIN.groundY - top);
      if (top < TERRAIN.towerTargetY) {
        state.restTimer += dt;
        if (state.restTimer > 3) winChallenge();
      } else state.restTimer = 0;
    } else if (state.challenge === 'rover') {
      let reached = false;
      let allLost = state.parts.filter((p) => p.kind !== 'crate').length > 0;
      for (const part of state.parts) {
        if (part.kind === 'crate') continue;
        if (part.body.position.x > TERRAIN.flagX) reached = true;
        if (part.body.position.y < TERRAIN.riverTop + 40) allLost = false;
      }
      if (reached) winChallenge();
      else if (allLost) loseChallenge('Your rover sank in the river! Build it tougher and try again.');
    }
  }

  function removeLostBodies() {
    for (const part of [...state.parts]) {
      if (part.kind === 'crate') continue;
      const p = part.body.position;
      if (p.y > 760 || p.x < -60 || p.x > STAGE.width + 60) {
        particles.dust(p.x, Math.min(p.y, 700), 6);
        removePart(part);
        state.lostParts += 1;
      }
    }
    if (state.crate) {
      const p = state.crate.body.position;
      if (p.y > 780) {
        Body.setPosition(state.crate.body, { x: state.crate.x0, y: state.crate.y0 });
        Body.setVelocity(state.crate.body, { x: 0, y: 0 });
      }
    }
  }

  // Wind, thrusters, balloons, wheel motors and the bridge winch act
  // before each engine step.
  Events.on(engine, 'beforeUpdate', () => {
    if (state.mode !== 'test') return;
    // The winch: in the bridge challenge a tow cable keeps the crate
    // creeping right until it rests on the far bank — the bridge, not the
    // push, is what the player has to get right.
    if (state.challenge === 'bridge' && state.crate && state.status === 'playing') {
      const c = state.crate.body;
      if (c.position.x < TERRAIN.gapRight + 24 && Math.abs(c.velocity.x) < 2) {
        Body.applyForce(c, c.position, { x: c.mass * 0.0012, y: 0 });
      }
    }
    for (const body of Composite.allBodies(engine.world)) {
      if (body.isStatic) continue;
      if (state.wind !== 0) {
        Body.applyForce(body, body.position, { x: state.wind * body.mass * 0.00045, y: 0 });
      }
    }
    for (const part of state.balloons) {
      const body = part.body;
      if (body.isStatic) continue;
      Body.applyForce(body, body.position, { x: 0, y: -body.mass * engine.gravity.y * 0.00115 });
    }
    const firing = state.thrustersOn && state.thrusters.length > 0;
    if (firing) {
      for (const t of state.thrusters) {
        if (t.body.isStatic) continue;
        const dir = t.body.angle - Math.PI / 2;
        const at = worldPoint(t.body, t.local);
        Body.applyForce(t.body, at, { x: Math.cos(dir) * t.body.mass * 0.006, y: Math.sin(dir) * t.body.mass * 0.006 });
        particles.flame(at.x, at.y, dir);
      }
      startThruster();
    } else stopThruster();
    if (state.driveHeld) {
      for (const part of state.parts) {
        if (part.kind === 'wheel' && !part.body.isStatic) {
          Body.setAngularVelocity(part.body, 0.35);
        }
      }
    }
  });

  Events.on(engine, 'collisionStart', (event) => {
    if (state.mode !== 'test') return;
    for (const pair of event.pairs) {
      const speed = Vector.magnitude(Vector.sub(pair.bodyA.velocity, pair.bodyB.velocity));
      if (speed > 3.5) {
        const c = pair.collision.supports[0] ?? { x: (pair.bodyA.position.x + pair.bodyB.position.x) / 2, y: (pair.bodyA.position.y + pair.bodyB.position.y) / 2 };
        if (speed > 7) { particles.sparks(c.x, c.y, 6); playThud(speed); }
        else if (speed > 4.5) { particles.dust(c.x, c.y, 5); playThud(speed * 0.6); }
      }
    }
  });

  function step(dt) {
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.status !== 'playing') state.statusTimer += dt;
    particles.update(dt);
    if (state.mode === 'test') {
      state.time += dt;
      Engine.update(engine, dt * 1000);
      checkBreaks();
      checkChallenge(dt);
      removeLostBodies();
    }
    if (state.drag) {
      const d = state.drag;
      if (d.constraint) {
        d.constraint.pointA.x = d.mouse.x;
        d.constraint.pointA.y = d.mouse.y;
      }
    }
  }

  function startDrag(x, y) {
    const body = bodyAt(x, y);
    if (!body) return false;
    const local = localPoint(body, { x, y });
    const constraint = Constraint.create({ pointA: { x, y }, bodyB: body, pointB: local, length: 0, stiffness: 0.12, damping: 0.06 });
    Composite.add(engine.world, constraint);
    state.drag = { constraint, mouse: { x, y } };
    return true;
  }

  function moveDrag(x, y) {
    if (state.drag) { state.drag.mouse.x = x; state.drag.mouse.y = y; }
  }

  function endDrag() {
    if (state.drag && state.drag.constraint) Composite.remove(engine.world, state.drag.constraint);
    state.drag = null;
  }

  function moveBuildPart(x, y) {
    const body = bodyAt(x, y);
    if (!body) return false;
    const part = partOf(body);
    if (!part || part.kind === 'crate') return false;
    Body.setPosition(body, { x: Math.max(UI.buildMinX, Math.min(UI.buildMaxX, x)), y: Math.max(UI.buildMinY, Math.min(UI.buildMaxY, y)) });
    part.x0 = body.position.x;
    part.y0 = body.position.y;
    return true;
  }

  // A lively demo scene for the title screen and screenshots.
  function loadDemo() {
    clearBuild();
    const beam = (x, y, a) => addPart('beam', x, y, a);
    beam(430, 585, 0.12); beam(560, 578, -0.1); beam(690, 585, 0.1);
    addPart('block', 380, 560, 0);
    addPart('block', 380, 506, 0);
    addPart('wheel', 850, 570, 0);
    addPart('ball', 950, 560, 0);
    const bal = addPart('balloon', 1050, 300, 0);
    if (bal) addRope(1050, 330, 950, 560);
    state.boltsSpent = 0;
    startTest();
  }

  makeCrate();
  setChallenge('bridge');

  return {
    state, engine, terrain, particles,
    addPart, addRope, addSpring, attachThruster, removePart, removeJoint,
    bodyAt, partOf, setChallenge, startTest, backToBuild, pauseToggle,
    resetPositions, clearBuild, step, startDrag, moveDrag, endDrag,
    moveBuildPart, loadDemo, say, budgetLeft, playPop,
  };
}
