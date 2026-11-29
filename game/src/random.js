// GRAVITY WORKS — random: one job, a tiny seeded generator so staged
// screenshots (and the title screen's clouds) are the same every run.
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  function range(min, max) {
    return min + (max - min) * next();
  }
  function pick(list) {
    return list[Math.floor(next() * list.length) % list.length];
  }
  return { next, range, pick };
}
