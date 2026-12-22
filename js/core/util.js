/* Shared utility helpers. */
if (typeof window !== 'undefined') window.G = window.G || {};

/* Height of airborne projectiles and effects above the ground plane. */
G.LIFT = 18;

const IMUL = Math.imul;
G.U = {
  clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
  lerp(a, b, t) { return a + (b - a) * t; },
  rand(a, b) { return a + Math.random() * (b - a); },
  randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; },

  /* Choose n distinct random elements. */
  pickN(arr, n) {
    const c = arr.slice();
    const out = [];
    while (out.length < n && c.length) out.push(c.splice(Math.floor(Math.random() * c.length), 1)[0]);
    return out;
  },

  dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); },
  dist2(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; },

  /* Normalize a vector; return [0,0] for a zero vector. */
  norm(x, y) { const m = Math.hypot(x, y); return m > 1e-6 ? [x / m, y / m] : [0, 0]; },

  /* Frame-rate-independent interpolation. */
  damp(a, b, rate, dt) { return b + (a - b) * Math.exp(-rate * dt); },

  /* Deterministic2D hash in[0,1), used for repeatable map generation. */
  hash(x, y, seed = 0) {
    // Use 32-bit integer Math.imul operations for this hot map-building function
    // so V8 can keep it on the optimized path.
    let h = IMUL(x | 0, 374761393) ^ IMUL(y | 0, 668265263) ^ IMUL(seed | 0, 2246822519);
    h = IMUL(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  },

  /* Format seconds as minutes and seconds. */
  mmss(s) {
    const m = Math.floor(s / 60);
    return m + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  },

};
