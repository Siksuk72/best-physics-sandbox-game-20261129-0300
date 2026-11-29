// GRAVITY WORKS — render: one job, every pixel of the game on one canvas.
// Sky, hills, river, parts with material texture, joints, the toolbar rail,
// the top bar, HUD banners and the title screen — all drawn in code.
import { CHALLENGE_ORDER, CHALLENGES, COLORS, LAYOUT, PARTS, STAGE, TERRAIN, TOOL_ORDER, UI } from './config.js';
import { createRandom } from './random.js';
import { isMuted } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const rng = createRandom(20261129);
  const clouds = [];
  for (let i = 0; i < 9; i += 1) {
    clouds.push({ x: rng.range(0, STAGE.width), y: rng.range(70, 260), s: rng.range(0.6, 1.4), v: rng.range(4, 12) });
  }
  const stars = [];
  for (let i = 0; i < 60; i += 1) stars.push({ x: rng.range(0, STAGE.width), y: rng.range(0, 220), r: rng.range(0.6, 1.8) });
  let time = 0;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, STAGE.height);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(0.45, COLORS.skyMid);
    g.addColorStop(0.75, COLORS.skyLow);
    g.addColorStop(1, '#f7c873');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (const s of stars) { ctx.globalAlpha = 0.5; ctx.fillRect(s.x, s.y, s.r, s.r); }
    ctx.globalAlpha = 1;
    // Sun with glow.
    const sg = ctx.createRadialGradient(1050, 130, 10, 1050, 130, 120);
    sg.addColorStop(0, 'rgba(255,217,122,0.95)');
    sg.addColorStop(0.4, 'rgba(255,190,90,0.45)');
    sg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(920, 0, 260, 260);
    ctx.fillStyle = COLORS.sun;
    ctx.beginPath();
    ctx.arc(1050, 130, 42, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,235,220,0.85)';
    for (const c of clouds) {
      const x = ((c.x + time * c.v) % (STAGE.width + 200)) - 100;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 46 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 30 * c.s, c.y + 6, 34 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 32 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hills.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    ctx.quadraticCurveTo(220, 430, 480, 545);
    ctx.quadraticCurveTo(760, 640, 1020, 520);
    ctx.quadraticCurveTo(1180, 470, 1280, 540);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.quadraticCurveTo(300, 520, 620, 585);
    ctx.quadraticCurveTo(950, 640, 1280, 575);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.fill();
  }

  function drawTerrain() {
    // River in the gap, with moving waves.
    ctx.fillStyle = COLORS.river;
    ctx.fillRect(TERRAIN.gapLeft, TERRAIN.riverTop, TERRAIN.gapRight - TERRAIN.gapLeft, STAGE.height - TERRAIN.riverTop);
    ctx.strokeStyle = COLORS.riverDark;
    ctx.lineWidth = 2;
    for (let row = 0; row < 3; row += 1) {
      ctx.beginPath();
      for (let x = TERRAIN.gapLeft; x <= TERRAIN.gapRight; x += 12) {
        const y = TERRAIN.riverTop + 14 + row * 18 + Math.sin(x * 0.05 + time * 2 + row * 2) * 3;
        if (x === TERRAIN.gapLeft) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Plateaus: dirt with grass tops.
    for (const [x0, x1] of [[0, TERRAIN.gapLeft], [TERRAIN.gapRight, STAGE.width]]) {
      ctx.fillStyle = COLORS.dirt;
      ctx.fillRect(x0, TERRAIN.groundY, x1 - x0, STAGE.height - TERRAIN.groundY);
      ctx.fillStyle = COLORS.dirtDark;
      for (let x = x0 + 14; x < x1; x += 46) {
        ctx.beginPath();
        ctx.ellipse(x, TERRAIN.groundY + 42, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = COLORS.grass;
      ctx.fillRect(x0, TERRAIN.groundY, x1 - x0, 16);
      ctx.fillStyle = '#4c8a3c';
      for (let x = x0 + 8; x < x1; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, TERRAIN.groundY + 16);
        ctx.lineTo(x + 5, TERRAIN.groundY + 4);
        ctx.lineTo(x + 10, TERRAIN.groundY + 16);
        ctx.fill();
      }
      // Cliff edge highlight.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      if (x1 === TERRAIN.gapLeft) ctx.fillRect(x1 - 6, TERRAIN.groundY, 6, STAGE.height - TERRAIN.groundY);
      else ctx.fillRect(x0, TERRAIN.groundY, 6, STAGE.height - TERRAIN.groundY);
    }
    // The wooden launch ramp: top surface meets the ground tangentially.
    ctx.save();
    ctx.translate(TERRAIN.ramp.x, TERRAIN.ramp.y);
    ctx.rotate(TERRAIN.ramp.angle);
    ctx.fillStyle = COLORS.wood;
    ctx.fillRect(-TERRAIN.ramp.w / 2, -TERRAIN.ramp.h / 2, TERRAIN.ramp.w, TERRAIN.ramp.h);
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 2;
    ctx.strokeRect(-TERRAIN.ramp.w / 2, -TERRAIN.ramp.h / 2, TERRAIN.ramp.w, TERRAIN.ramp.h);
    ctx.beginPath();
    for (let x = -TERRAIN.ramp.w / 2 + 22; x < TERRAIN.ramp.w / 2; x += 30) {
      ctx.moveTo(x, -TERRAIN.ramp.h / 2);
      ctx.lineTo(x, TERRAIN.ramp.h / 2);
    }
    ctx.stroke();
    ctx.restore();
    // Stone piers rising from the river.
    for (const p of TERRAIN.piers) {
      ctx.fillStyle = '#8a8f9e';
      ctx.fillRect(p.x - TERRAIN.pierWidth / 2, TERRAIN.pierTop, TERRAIN.pierWidth, STAGE.height - TERRAIN.pierTop);
      ctx.fillStyle = '#6b7080';
      ctx.fillRect(p.x - TERRAIN.pierWidth / 2 - 4, TERRAIN.pierTop - 6, TERRAIN.pierWidth + 8, 10);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1;
      for (let y = TERRAIN.pierTop + 22; y < STAGE.height; y += 26) {
        ctx.beginPath();
        ctx.moveTo(p.x - TERRAIN.pierWidth / 2, y);
        ctx.lineTo(p.x + TERRAIN.pierWidth / 2, y);
        ctx.stroke();
      }
    }
    // Flag on the far bank.
    ctx.strokeStyle = '#e8e0d0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(TERRAIN.flagX, TERRAIN.groundY);
    ctx.lineTo(TERRAIN.flagX, TERRAIN.groundY - 64);
    ctx.stroke();
    const wave = Math.sin(time * 5) * 4;
    ctx.fillStyle = '#4cc2a1';
    ctx.beginPath();
    ctx.moveTo(TERRAIN.flagX, TERRAIN.groundY - 64);
    ctx.lineTo(TERRAIN.flagX + 44, TERRAIN.groundY - 52 + wave);
    ctx.lineTo(TERRAIN.flagX, TERRAIN.groundY - 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillText('FLAG', TERRAIN.flagX - 16, TERRAIN.groundY - 70);
  }

  function drawBeam(part) {
    const def = PARTS.beam;
    ctx.save();
    ctx.translate(part.body.position.x, part.body.position.y);
    ctx.rotate(part.body.angle);
    ctx.fillStyle = COLORS.wood;
    roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 4);
    ctx.fill();
    ctx.strokeStyle = COLORS.woodDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-def.w / 2 + 8, 0);
    ctx.lineTo(def.w / 2 - 8, 0);
    ctx.stroke();
    ctx.fillStyle = COLORS.woodDark;
    ctx.beginPath(); ctx.arc(-def.w / 2 + 10, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(def.w / 2 - 10, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBlock(part) {
    const def = PARTS.block;
    ctx.save();
    ctx.translate(part.body.position.x, part.body.position.y);
    ctx.rotate(part.body.angle);
    ctx.fillStyle = '#a06a33';
    roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 5);
    ctx.fill();
    ctx.strokeStyle = '#6e4519';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-def.w / 2, -def.h / 2); ctx.lineTo(def.w / 2, def.h / 2);
    ctx.moveTo(def.w / 2, -def.h / 2); ctx.lineTo(-def.w / 2, def.h / 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawWheel(part) {
    const def = PARTS.wheel;
    const p = part.body.position;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#22242e';
    ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(part.body.angle);
    ctx.strokeStyle = COLORS.metalLight;
    ctx.lineWidth = 5;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(i * Math.PI / 2) * (def.r - 3), Math.sin(i * Math.PI / 2) * (def.r - 3));
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.metalLight;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b13c';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBall(part) {
    const p = part.body.position;
    ctx.fillStyle = COLORS.crate;
    ctx.beginPath(); ctx.arc(p.x, p.y, PARTS.ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(p.x - 7, p.y - 8, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8e2f26';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, PARTS.ball.r - 1, 0, Math.PI * 2); ctx.stroke();
  }

  function drawBalloon(part) {
    const p = part.body.position;
    ctx.strokeStyle = '#d9c08a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 28);
    ctx.lineTo(p.x, p.y + 52);
    ctx.stroke();
    const g = ctx.createLinearGradient(p.x, p.y - 30, p.x, p.y + 30);
    g.addColorStop(0, '#ff7aa8');
    g.addColorStop(1, '#c22a63');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 28, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(p.x - 10, p.y - 12, 7, 11, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawThruster(part) {
    const p = part.body.position;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(part.body.angle);
    ctx.fillStyle = '#e8b13c';
    roundRect(-17, -13, 34, 26, 5);
    ctx.fill();
    ctx.strokeStyle = '#8a6a1a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#3d4454';
    ctx.beginPath();
    ctx.moveTo(-17, -9); ctx.lineTo(-26, -13); ctx.lineTo(-26, 13); ctx.lineTo(-17, 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Trebuchet MS, sans-serif';
    ctx.fillText('F', -4, 4);
    ctx.restore();
  }

  function drawCrate(part) {
    const p = part.body.position;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(part.body.angle);
    ctx.fillStyle = COLORS.crate;
    roundRect(-26, -26, 52, 52, 4);
    ctx.fill();
    ctx.strokeStyle = '#7e2a20';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, -26); ctx.lineTo(26, 26);
    ctx.moveTo(26, -26); ctx.lineTo(-26, 26);
    ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 20px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★', 0, 7);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function drawJoints(world) {
    for (const joint of world.state.joints) {
      if (joint.broken || !joint.constraint) continue;
      const a = joint.aPart ? joint.aPart.body.position : joint.aLocal;
      const b = joint.bPart ? joint.bPart.body.position : joint.bLocal;
      const ax = joint.aPart ? a.x + (joint.aLocal.x * Math.cos(joint.aPart.body.angle) - joint.aLocal.y * Math.sin(joint.aPart.body.angle)) : joint.aLocal.x;
      const ay = joint.aPart ? a.y + (joint.aLocal.x * Math.sin(joint.aPart.body.angle) + joint.aLocal.y * Math.cos(joint.aPart.body.angle)) : joint.aLocal.y;
      const bx = joint.bPart ? b.x + (joint.bLocal.x * Math.cos(joint.bPart.body.angle) - joint.bLocal.y * Math.sin(joint.bPart.body.angle)) : joint.bLocal.x;
      const by = joint.bPart ? b.y + (joint.bLocal.x * Math.sin(joint.bPart.body.angle) + joint.bLocal.y * Math.cos(joint.bPart.body.angle)) : joint.bLocal.y;
      if (joint.isRope) {
        const sag = Math.max(8, joint.length - Math.hypot(bx - ax, by - ay)) * 0.9 + 10;
        ctx.strokeStyle = COLORS.rope;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by);
        ctx.stroke();
      } else if (joint.isSpring) {
        ctx.strokeStyle = COLORS.spring;
        ctx.lineWidth = 3;
        ctx.beginPath();
        const segs = 8;
        for (let i = 0; i <= segs; i += 1) {
          const t = i / segs;
          const px = ax + (bx - ax) * t;
          const py = ay + (by - ay) * t + (i % 2 === 0 ? 0 : (i % 4 === 1 ? -8 : 8)) * (i > 0 && i < segs ? 1 : 0);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = '#2b2b2b';
        ctx.beginPath(); ctx.arc(ax, ay, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath(); ctx.arc(ax, ay, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawToolIcon(tool, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 2;
    if (tool === 'beam') {
      ctx.fillStyle = COLORS.wood;
      ctx.fillRect(-24, -5, 48, 10);
      ctx.fillStyle = COLORS.woodDark;
      ctx.fillRect(-24, -5, 48, 3);
    } else if (tool === 'block') {
      ctx.fillStyle = '#a06a33';
      ctx.fillRect(-14, -14, 28, 28);
      ctx.strokeStyle = '#6e4519';
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(14, 14); ctx.moveTo(14, -14); ctx.lineTo(-14, 14); ctx.stroke();
    } else if (tool === 'wheel') {
      ctx.fillStyle = '#22242e';
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = COLORS.metalLight;
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.moveTo(0, -11); ctx.lineTo(0, 11); ctx.stroke();
    } else if (tool === 'ball') {
      ctx.fillStyle = COLORS.crate;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    } else if (tool === 'rope') {
      ctx.strokeStyle = COLORS.rope;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.quadraticCurveTo(0, 16, 22, -10);
      ctx.stroke();
    } else if (tool === 'spring') {
      ctx.strokeStyle = COLORS.spring;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-11, -9); ctx.lineTo(0, 9); ctx.lineTo(11, -9); ctx.lineTo(22, 0);
      ctx.stroke();
    } else if (tool === 'thruster') {
      ctx.fillStyle = '#e8b13c';
      ctx.fillRect(-14, -8, 28, 16);
      ctx.fillStyle = '#ff7a3c';
      ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-24, 0); ctx.lineTo(-14, 6); ctx.closePath(); ctx.fill();
    } else if (tool === 'balloon') {
      ctx.fillStyle = '#e2578a';
      ctx.beginPath(); ctx.ellipse(0, -4, 12, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d9c08a';
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, 18); ctx.stroke();
    } else if (tool === 'grab') {
      ctx.strokeStyle = '#7fb2ff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(16, 16); ctx.stroke();
    } else if (tool === 'erase') {
      ctx.strokeStyle = '#ff7a6b';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(10, 10); ctx.moveTo(10, -10); ctx.lineTo(-10, 10); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRail(world, input) {
    ctx.fillStyle = 'rgba(20,16,40,0.88)';
    roundRect(0, 60, UI.railWidth, 652, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.fillText('PARTS', 14, 78);
    for (let i = 0; i < TOOL_ORDER.length; i += 1) {
      const tool = TOOL_ORDER[i];
      const r = LAYOUT.railButton(8, i);
      const selected = input.state.tool === tool;
      ctx.fillStyle = selected ? '#ffd97a' : 'rgba(255,255,255,0.10)';
      roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      if (selected) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
      drawToolIcon(tool, r.x + 26, r.y + 26);
      ctx.fillStyle = selected ? '#241a10' : '#fff';
      ctx.font = 'bold 12px Trebuchet MS, sans-serif';
      ctx.fillText(PARTS[tool].label, r.x + 50, r.y + 22);
      ctx.fillStyle = selected ? '#5a4a28' : 'rgba(255,255,255,0.6)';
      ctx.font = '11px Trebuchet MS, sans-serif';
      const cost = PARTS[tool].cost;
      ctx.fillText(cost > 0 ? `${cost} bolts · ${PARTS[tool].key}` : `key ${PARTS[tool].key}`, r.x + 50, r.y + 38);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px Trebuchet MS, sans-serif';
    ctx.fillText('Q / E rotate', 14, 668);
    ctx.fillText('C clear all', 14, 684);
    ctx.fillText('D drive wheels', 14, 700);
  }

  function drawTopBar(world, input, screen) {
    ctx.fillStyle = 'rgba(20,16,40,0.88)';
    ctx.fillRect(0, 0, STAGE.width, UI.barHeight);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 17px Trebuchet MS, sans-serif';
    ctx.fillText('GRAVITY WORKS', 14, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '11px Trebuchet MS, sans-serif';
    ctx.fillText('build · break · launch', 14, 44);
    for (let i = 0; i < CHALLENGE_ORDER.length; i += 1) {
      const id = CHALLENGE_ORDER[i];
      const r = LAYOUT.challengeTab(i);
      const active = world.state.challenge === id;
      ctx.fillStyle = active ? '#ffd97a' : 'rgba(255,255,255,0.12)';
      roundRect(r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#241a10' : '#fff';
      ctx.font = 'bold 12px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CHALLENGES[id].name, r.x + r.w / 2, r.y + 18);
      ctx.font = '10px Trebuchet MS, sans-serif';
      ctx.fillStyle = active ? '#5a4a28' : 'rgba(255,255,255,0.6)';
      ctx.fillText(id === 'free' ? 'sandbox' : `budget ${CHALLENGES[id].budget}`, r.x + r.w / 2, r.y + 34);
      ctx.textAlign = 'left';
    }
    // Gravity and wind steppers: label right-aligned, value between the buttons.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Gravity', 796, 36);
    ctx.fillText('Wind', 936, 36);
    ctx.textAlign = 'center';
    ctx.fillText(world.state.gravity.toFixed(2), 848, 36);
    ctx.fillText(world.state.wind > 0 ? `+${world.state.wind.toFixed(2)}` : world.state.wind.toFixed(2), 988, 36);
    ctx.textAlign = 'left';
    for (const [rect, label] of [[LAYOUT.gravityMinus, '−'], [LAYOUT.gravityPlus, '+'], [LAYOUT.windMinus, '−'], [LAYOUT.windPlus, '+']]) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      roundRect(rect.x, rect.y, rect.w, rect.h, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, rect.x + rect.w / 2, rect.y + 25);
      ctx.textAlign = 'left';
    }
    // Sound toggle.
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(LAYOUT.soundButton.x, LAYOUT.soundButton.y, LAYOUT.soundButton.w, LAYOUT.soundButton.h, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isMuted() ? '✕' : '♪', LAYOUT.soundButton.x + 21, LAYOUT.soundButton.y + 30);
    ctx.textAlign = 'left';
    // TEST / BUILD button (on the title screen it is the PLAY button).
    const tb = LAYOUT.testButton;
    const testing = world.state.mode === 'test';
    ctx.fillStyle = testing && screen !== SCREEN_TITLE ? '#4cc2a1' : '#e2574c';
    roundRect(tb.x, tb.y, tb.w, tb.h, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(screen === SCREEN_TITLE ? '▶ PLAY  (Space)' : testing ? '◼ BACK TO BUILD' : '▶ TEST  (Space)', tb.x + tb.w / 2, tb.y + 29);
    ctx.textAlign = 'left';
  }

  function drawHud(world) {
    const s = world.state;
    const chal = CHALLENGES[s.challenge];
    // Challenge banner under the top bar.
    ctx.fillStyle = 'rgba(20,16,40,0.72)';
    roundRect(150, 66, 760, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText(`${chal.name} — ${chal.goal}`, 164, 86);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '12px Trebuchet MS, sans-serif';
    ctx.fillText(chal.hint, 164, 103);
    // Score / bolts / mode panel, right side.
    ctx.fillStyle = 'rgba(20,16,40,0.72)';
    roundRect(930, 66, 336, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillText(`SCORE ${s.score}`, 946, 86);
    ctx.fillStyle = world.budgetLeft() < 10 ? '#ff9a8a' : '#7ee2a8';
    ctx.fillText(`BOLTS ${world.budgetLeft()}`, 1080, 86);
    ctx.fillStyle = s.mode === 'test' ? '#4cc2a1' : '#ffd97a';
    ctx.fillText(s.mode === 'test' ? '● TESTING' : s.mode === 'paused' ? '❚❚ PAUSED' : '✎ BUILD', 1190, 86);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '11px Trebuchet MS, sans-serif';
    ctx.fillText(`time ${s.time.toFixed(0)}s · breaks ${s.breaks} · height ${Math.max(0, Math.round(s.bestHeight))}px`, 946, 103);
    // Tower target line.
    if (s.challenge === 'tower') {
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(UI.buildMinX, TERRAIN.towerTargetY);
      ctx.lineTo(UI.buildMaxX, TERRAIN.towerTargetY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.fillText('▲ TARGET — hold a part above this line for 3 s', UI.buildMinX + 8, TERRAIN.towerTargetY - 8);
    }
    // Toast message.
    if (s.messageTimer > 0 && s.message) {
      ctx.font = 'bold 14px Trebuchet MS, sans-serif';
      const w = Math.min(900, ctx.measureText(s.message).width + 36);
      ctx.fillStyle = 'rgba(20,16,40,0.85)';
      roundRect((STAGE.width - w) / 2, 122, w, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(s.message, STAGE.width / 2, 144);
      ctx.textAlign = 'left';
    }
    // Win / lose banner.
    if (s.status === 'won') {
      ctx.fillStyle = 'rgba(20,60,30,0.88)';
      roundRect(340, 250, 600, 120, 16);
      ctx.fill();
      ctx.strokeStyle = '#ffd97a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 34px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ CHALLENGE COMPLETE ★', 640, 300);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px Trebuchet MS, sans-serif';
      ctx.fillText(`Score ${s.score} — press R to build again`, 640, 338);
      ctx.textAlign = 'left';
    } else if (s.status === 'lost') {
      ctx.fillStyle = 'rgba(80,20,20,0.88)';
      roundRect(340, 250, 600, 120, 16);
      ctx.fill();
      ctx.strokeStyle = '#ff9a8a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ff9a8a';
      ctx.font = 'bold 30px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPLASH! Try again', 640, 300);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 16px Trebuchet MS, sans-serif';
      ctx.fillText('Press R to rebuild — Space to test again', 640, 338);
      ctx.textAlign = 'left';
    }
  }

  function drawGhost(world, input) {
    const s = world.state;
    if (s.mode !== 'build') return;
    const tool = input.state.tool;
    if (tool === 'grab' || tool === 'erase') return;
    const m = input.state.mouse;
    if (m.x < UI.buildMinX || m.x > UI.buildMaxX || m.y < UI.buildMinY || m.y > UI.buildMaxY) return;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.translate(m.x, m.y);
    ctx.rotate(input.state.ghostAngle);
    const def = PARTS[tool];
    if (tool === 'beam') {
      ctx.fillStyle = COLORS.wood;
      roundRect(-def.w / 2, -def.h / 2, def.w, def.h, 4);
      ctx.fill();
    } else if (tool === 'block') {
      ctx.fillStyle = '#a06a33';
      ctx.fillRect(-27, -27, 54, 54);
    } else if (tool === 'wheel') {
      ctx.fillStyle = '#22242e';
      ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
    } else if (tool === 'ball') {
      ctx.fillStyle = COLORS.crate;
      ctx.beginPath(); ctx.arc(0, 0, def.r, 0, Math.PI * 2); ctx.fill();
    } else if (tool === 'balloon') {
      ctx.fillStyle = '#e2578a';
      ctx.beginPath(); ctx.ellipse(0, 0, 28, 32, 0, 0, Math.PI * 2); ctx.fill();
    } else if (tool === 'thruster') {
      ctx.fillStyle = '#e8b13c';
      ctx.fillRect(-17, -13, 34, 26);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    // Pending rope / spring line.
    const start = tool === 'rope' ? input.state.ropeStart : tool === 'spring' ? input.state.springStart : null;
    if (start) {
      ctx.strokeStyle = tool === 'rope' ? COLORS.rope : COLORS.spring;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.fillText('click the second point', m.x + 12, m.y - 10);
    }
  }

  function drawTitle(world, best) {
    ctx.fillStyle = 'rgba(16,12,34,0.62)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 84px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRAVITY WORKS', 640, 210);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px Trebuchet MS, sans-serif';
    ctx.fillText('Build it. Break it. Launch it across the valley.', 640, 256);
    ctx.font = '17px Trebuchet MS, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('A physics sandbox: beams, wheels, ropes, springs, thrusters and balloons.', 640, 300);
    ctx.fillText('Three challenges — BRIDGE THE GAP · SKY TOWER · ROVER RUN — plus free build.', 640, 328);
    ctx.fillText('Joints snap under stress. The crate must cross the river. Mind the gap!', 640, 356);
    ctx.fillStyle = '#e2574c';
    roundRect(490, 396, 300, 62, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px Trebuchet MS, sans-serif';
    ctx.fillText('▶  PLAY  (Space)', 640, 435);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '15px Trebuchet MS, sans-serif';
    ctx.fillText('Mouse: pick a part, click to place · Q/E rotate · Space test · R rebuild · D drive · F thrusters', 640, 500);
    ctx.fillText('1–0 switch tools · C clear · H help · M mute', 640, 526);
    if (best > 0) {
      ctx.fillStyle = '#ffd97a';
      ctx.font = 'bold 18px Trebuchet MS, sans-serif';
      ctx.fillText(`Best score: ${best}`, 640, 566);
    }
    ctx.textAlign = 'left';
  }

  function drawHelp() {
    ctx.fillStyle = 'rgba(16,12,34,0.78)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 34px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOW TO PLAY', 640, 130);
    ctx.fillStyle = '#fff';
    ctx.font = '17px Trebuchet MS, sans-serif';
    const lines = [
      'BUILD — pick a part from the rail (keys 1–0), click to place it. Parts pin together where their ends meet.',
      'Beams span, blocks stack, wheels roll, ropes hang, springs bounce, thrusters push, balloons lift.',
      'TEST — press Space. Gravity, wind, joints and breakage take over. Joints snap when stretched too far.',
      'BRIDGE THE GAP — bridge the river so the red ★ crate rolls onto the far bank and rests there.',
      'SKY TOWER — stack parts above the gold line and hold them for 3 seconds.',
      'ROVER RUN — build a rover, hold D to motor the wheels, cross the gap and reach the flag.',
      'Grab drags parts while testing. Erase refunds half the bolts. R rebuilds, C clears, F toggles thrusters.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 180 + i * 36));
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 18px Trebuchet MS, sans-serif';
    ctx.fillText('Press H or Space to close', 640, 180 + lines.length * 36 + 20);
    ctx.textAlign = 'left';
  }

  function draw(world, input, screen, best) {
    time += 1 / 60;
    drawSky();
    drawTerrain();
    if (screen === SCREEN_TITLE) {
      // A live demo world runs behind the title.
      drawJoints(world);
      for (const part of world.state.parts) {
        if (part.kind === 'beam') drawBeam(part);
        else if (part.kind === 'block') drawBlock(part);
        else if (part.kind === 'wheel') drawWheel(part);
        else if (part.kind === 'ball') drawBall(part);
        else if (part.kind === 'balloon') drawBalloon(part);
        else if (part.kind === 'thruster') drawThruster(part);
        else if (part.kind === 'crate') drawCrate(part);
      }
      world.particles.draw(ctx);
      drawTopBar(world, input, screen);
      drawTitle(world, best);
      return;
    }
    drawJoints(world);
    for (const part of world.state.parts) {
      if (part.kind === 'beam') drawBeam(part);
      else if (part.kind === 'block') drawBlock(part);
      else if (part.kind === 'wheel') drawWheel(part);
      else if (part.kind === 'ball') drawBall(part);
      else if (part.kind === 'balloon') drawBalloon(part);
      else if (part.kind === 'thruster') drawThruster(part);
      else if (part.kind === 'crate') drawCrate(part);
    }
    world.particles.draw(ctx);
    drawTopBar(world, input, screen);
    drawRail(world, input);
    drawHud(world);
    drawGhost(world, input);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(16,12,34,0.55)';
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 44px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('❚❚  PAUSED', 640, 340);
      ctx.font = '18px Trebuchet MS, sans-serif';
      ctx.fillText('Press P or Space to resume', 640, 380);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_HELP) {
      drawHelp();
    }
  }

  return { draw };
}
