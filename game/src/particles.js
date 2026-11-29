// GRAVITY WORKS — particles: one job, splinters, dust, sparks and confetti
// that make breaks and wins feel heavy. Pure canvas drawing, no assets.
import { createRandom } from './random.js';

const rng = createRandom(20261129);

export function createParticles() {
  const list = [];
  function add(x, y, vx, vy, life, size, color, shape, gravity) {
    list.push({ x, y, vx, vy, life, maxLife: life, size, color, shape, gravity: gravity ?? 900, rot: rng.range(0, Math.PI * 2), spin: rng.range(-6, 6) });
  }
  function splinters(x, y, color, count) {
    for (let i = 0; i < (count ?? 10); i += 1) {
      add(x + rng.range(-12, 12), y + rng.range(-8, 8), rng.range(-160, 160), rng.range(-260, -40), rng.range(0.5, 1.1), rng.range(3, 8), color, 'rect');
    }
  }
  function dust(x, y, count) {
    for (let i = 0; i < (count ?? 8); i += 1) {
      add(x + rng.range(-14, 14), y + rng.range(-6, 6), rng.range(-40, 40), rng.range(-50, -5), rng.range(0.4, 0.9), rng.range(4, 10), '#cbb59a', 'circle', 120);
    }
  }
  function sparks(x, y, count) {
    for (let i = 0; i < (count ?? 8); i += 1) {
      add(x, y, rng.range(-220, 220), rng.range(-220, 60), rng.range(0.2, 0.5), rng.range(2, 4), '#ffd97a', 'circle', 500);
    }
  }
  function flame(x, y, angle) {
    const back = angle + Math.PI;
    add(x + Math.cos(back) * 14, y + Math.sin(back) * 14, Math.cos(back) * rng.range(60, 140) + rng.range(-20, 20), Math.sin(back) * rng.range(60, 140) + rng.range(-20, 20), rng.range(0.15, 0.35), rng.range(4, 9), rng.pick(['#ffb13c', '#ff7a3c', '#ffd97a']), 'circle', 0);
  }
  function confetti(x, y, count) {
    const colors = ['#ffd97a', '#e2574c', '#4cc2a1', '#7fb2ff', '#e2578a'];
    for (let i = 0; i < (count ?? 60); i += 1) {
      add(x + rng.range(-60, 60), y + rng.range(-20, 20), rng.range(-90, 90), rng.range(-260, -60), rng.range(1.2, 2.2), rng.range(4, 8), rng.pick(colors), 'rect', 420);
    }
  }
  function update(dt) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { list.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  }
  function draw(ctx) {
    for (const p of list) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  function clear() { list.length = 0; }
  return { add, splinters, dust, sparks, flame, confetti, update, draw, clear };
}
