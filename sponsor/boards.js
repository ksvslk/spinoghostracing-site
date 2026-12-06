// Exact browser/Node port of godot/sponsor_boards.gd + godot/sponsorship.gd +
// rust/sim/src/track.rs (rotate_start) + rust/gdext/src/lib.rs (assign_layers).
//
// Used by spinoghostracing.com/sponsor to preview existing sponsor boards and
// show the exact spot where a new board will stand in the already-shipped game
// without requiring a game update.

export const BOARD_ALLOWED = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 &.-'!?";
export const BOARD_EVERY = { road: 1600.0, billboard: 1300.0 };
export const PLOTS_MIN = 2;
export const PLOTS_MAX = 12;

export const SCHEMES = [
  {
    name: "RED",
    band: [184, 31, 36],
    bandHex: "#b81f24",
    ink: "#ffffff",
    face: "#faf7ed",
    stripe: "#b81f24",
    signInk: "#1a1a1f",
  },
  {
    name: "NIGHT",
    band: [20, 20, 26],
    bandHex: "#14141a",
    ink: "#fac729",
    face: "#1a1a1f",
    stripe: "#fac729",
    signInk: "#faf7ed",
  },
  {
    name: "OCEAN",
    band: [26, 87, 184],
    bandHex: "#1a57b8",
    ink: "#ffffff",
    face: "#f2f7ff",
    stripe: "#1a57b8",
    signInk: "#0f295c",
  },
];

// Surface & border lookup colours (mirrors site/tools/og/looks.json)
export const SURFACE_COLORS = [
  "#333333", "#444444", "#999999", "#888888", "#686868", "#aa4433", "#777777",
  "#888888", "#7a6050", "#5c4033", "#4a3326", "#3d2b1f", "#2a1e12", "#9c4a30",
  "#d2b48c", "#a8946e", "#eacc9b", "#ffffff", "#eef4ff", "#a0e0ff", "#88d8ff",
  "#b0d0e0", "#3d6c2e", "#2d4c1e", "#4a6b2c", "#b05a22", "#8b5a2b", "#c19a6b",
  "#4a2e15", "#c4d79b", "#3a8ac7", "#104b7d", "#556b6b", "#60646b", "#888f99",
  "#7a828e", "#b87333", "#ffd700", "#b22222", "#2222b2", "#1a1a1a", "#00aaff",
  "#e0ffff", "#090a0f", "#ff2200", "#68200b", "#99ff00", "#39ff14", "#ff00ff",
  "#32cd32", "#aaaaaa", "#dd1111", "#1144dd", "#ffcc00", "#222222", "#999999",
  "#8b5a2b", "#aa3322", "#0044aa", "#ccffff", "#aa9966", "#888888", "#aaaaaa",
  "#ff2222", "#163820", "#dcb881", "#5dade2", "#e0f7fa", "#a04000", "#2c3e50",
  "#1e3f20", "#424756", "#275d2b",
];

export const BORDER_STYLES = [
  { name: "none", a: "#ffffff", b: "#222222", dash: 40, width: 0 },
  { name: "curb", a: "#ffffff", b: "#222222", dash: 40, width: 28 },
  { name: "curb_red", a: "#ffffff", b: "#dd1111", dash: 40, width: 28 },
  { name: "curb_blue", a: "#ffffff", b: "#1144dd", dash: 40, width: 28 },
  { name: "curb_yellow", a: "#ffd700", b: "#111111", dash: 40, width: 28 },
  { name: "tire_wall", a: "#222222", b: "#3a3a42", dash: 36, width: 32 },
  { name: "barrier_concrete", a: "#8e9299", b: "#70747c", dash: 60, width: 30 },
  { name: "barrier_wood", a: "#8b5a2b", b: "#6e4520", dash: 50, width: 26 },
  { name: "barrier_brick", a: "#aa3322", b: "#8a291b", dash: 44, width: 30 },
  { name: "barrier_water", a: "#1060cc", b: "#e8ecf4", dash: 44, width: 32 },
  { name: "barrier_ice", a: "#a8e6ff", b: "#dff7ff", dash: 48, width: 30 },
  { name: "barrier_sandbags", a: "#a89668", b: "#8c7a50", dash: 34, width: 30 },
  { name: "barrier_chainlink", a: "#7f8690", b: "#555b64", dash: 24, width: 20 },
  { name: "armco_guardrail", a: "#b4bac4", b: "#7e8590", dash: 64, width: 24 },
  { name: "techpro_barrier", a: "#e02424", b: "#f3f4f6", dash: 44, width: 34 },
];

const ONE = 2 ** 32;
const CLEARANCE = 120.0;
const LAYER_CELL = 256.0;

const STRAIGHT_SAMPLES = 24;
const STRAIGHT_DEGREES = 14.0;
const SLOT_SPACING = 500.0;
const BOARD_CLEARANCE = 220.0;
const UNDER_CLEAR = 200.0;
const BRIDGE_GAP = 70.0;
const DECK_MARGIN = 24.0;
const ROAD_LETTERS = 0.62;
const ROAD_LETTERS_MAX = 1.05;
const BAND_KERB = 12.0;
const BILLBOARD_W = 420.0;
const BILLBOARD_H = 140.0;
const BILLBOARD_GAP = 46.0;
const SIGN_SAG = 20.0;
const BILLBOARD_STRETCH = 1.8;
const ROAD_MAX_ALONG = 1400.0;
const SIGN_LETTERS = 0.62;
const SIGN_ROOM = 0.92;
const SIGN_FRAME = "#1a1a1f";

/** Godot 4 String::hash() (unsigned 32-bit DJB2). Verified 1:1 against Godot 4.7.1. */
export function godotHash(str) {
  let h = 5381 >>> 0;
  for (const ch of String(str)) {
    h = ((((h << 5) >>> 0) + h) + ch.codePointAt(0)) >>> 0;
  }
  return h;
}

export function cleanTyping(raw) {
  let out = "";
  for (const ch of String(raw || "").toUpperCase()) {
    if (BOARD_ALLOWED.includes(ch)) out += ch;
  }
  while (out.includes("  ")) out = out.replace("  ", " ");
  return out;
}

export function cleanText(raw) {
  return cleanTyping(raw).trim().slice(0, 24);
}

export function lapOfPoints(pts) {
  const n = pts.length;
  if (n < 2) return 0;
  let lap = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    lap += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return lap;
}

export function lapOfOutline(flat) {
  if (!Array.isArray(flat) || flat.length < 6) return 0;
  const n = Math.floor(flat.length / 2);
  let lap = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    lap += Math.hypot(Number(flat[2 * j]) - Number(flat[2 * i]), Number(flat[2 * j + 1]) - Number(flat[2 * i + 1]));
  }
  return lap;
}

export function capacityOf(lapUnits, kind = "road") {
  const every = BOARD_EVERY[kind] ?? 1600.0;
  return Math.max(PLOTS_MIN, Math.min(PLOTS_MAX, Math.trunc(lapUnits / every)));
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
}

function angleBetween(ax, ay, bx, by) {
  return Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
}

function rotateStart(edge, start) {
  const n = edge.length;
  if (start <= 0 || n < 3 || start >= n - 1) return edge;
  const dx = edge[n - 1].x - edge[0].x;
  const dy = edge[n - 1].y - edge[0].y;
  if (dx * dx + dy * dy > 64 * 64) return edge;
  const turned = [];
  for (let i = start; i < n - 1; i++) turned.push({ ...edge[i] });
  for (let i = 0; i < start; i++) turned.push({ ...edge[i] });
  turned.push({ ...edge[start] });
  let run = 0;
  for (let i = 0; i < turned.length; i++) {
    if (i > 0) run += Math.hypot(turned[i].x - turned[i - 1].x, turned[i].y - turned[i - 1].y);
    turned[i].s = run;
  }
  return turned;
}

function ribbonDist2(sg, px, py) {
  const dx = sg.b.x - sg.a.x;
  const dy = sg.b.y - sg.a.y;
  const len = Math.hypot(dx, dy);
  if (len === 0) return (px - sg.a.x) ** 2 + (py - sg.a.y) ** 2;
  const rx = px - sg.a.x;
  const ry = py - sg.a.y;
  const along = (rx * dx + ry * dy) / len;
  const across = Math.abs((dx * ry - dy * rx) / len);
  const over = along < 0 ? -along : along > len ? along - len : 0;
  const half = Math.max(sg.a.wl, sg.a.wr, sg.b.wl, sg.b.wr);
  const out = Math.max(0, across - half);
  return over * over + out * out;
}

function computeLayers(edges) {
  const segs = [];
  edges.forEach((e, edgeIdx) => {
    for (let i = 0; i + 1 < e.length; i++) {
      segs.push({ edge: edgeIdx, i, a: e[i], b: e[i + 1] });
    }
  });
  const layers = new Int32Array(segs.length);
  let floor = Infinity;
  let top = -Infinity;
  for (const e of edges) {
    for (const p of e) {
      if (p.z < floor) floor = p.z;
      if (p.z > top) top = p.z;
    }
  }
  if (top - floor < CLEARANCE) return { segs, layers, hasMultipleLayers: false };

  const totals = edges.map((e) => e[e.length - 1].s);
  const ceiling = top - CLEARANCE;
  const grid = new Map();
  segs.forEach((sg, k) => {
    if (sg.a.z > ceiling) return;
    const pad = Math.max(sg.a.wl, sg.a.wr, sg.b.wl, sg.b.wr) + 1;
    const x0 = Math.floor((Math.min(sg.a.x, sg.b.x) - pad) / LAYER_CELL);
    const x1 = Math.floor((Math.max(sg.a.x, sg.b.x) + pad) / LAYER_CELL);
    const y0 = Math.floor((Math.min(sg.a.y, sg.b.y) - pad) / LAYER_CELL);
    const y1 = Math.floor((Math.max(sg.a.y, sg.b.y) + pad) / LAYER_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const key = `${cx},${cy}`;
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(k);
      }
    }
  });

  const order = segs.map((_, k) => k).sort((p, q) => segs[p].a.z - segs[q].a.z || p - q);
  const seen = new Int32Array(segs.length).fill(-1);
  let maxLayer = 0;
  for (const k of order) {
    const sg = segs[k];
    if (sg.a.z - floor < CLEARANCE) continue;
    const midX = (sg.a.x + sg.b.x) * 0.5;
    const midY = (sg.a.y + sg.b.y) * 0.5;
    const half = Math.max(sg.a.wl, sg.a.wr, sg.b.wl, sg.b.wr);
    const limit = sg.a.z - CLEARANCE;
    let lowest = 0;
    const x0 = Math.floor((midX - half - 1) / LAYER_CELL);
    const x1 = Math.floor((midX + half + 1) / LAYER_CELL);
    const y0 = Math.floor((midY - half - 1) / LAYER_CELL);
    const y1 = Math.floor((midY + half + 1) / LAYER_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cy = y0; cy <= y1; cy++) {
        const list = grid.get(`${cx},${cy}`);
        if (!list) continue;
        for (const j of list) {
          if (seen[j] === k) continue;
          seen[j] = k;
          const other = segs[j];
          if (other.a.z > limit) continue;
          if (other.edge === sg.edge) {
            const total = totals[sg.edge];
            let ds = Math.abs(sg.a.s - other.a.s);
            if (total > 0) ds = Math.min(ds, total - ds);
            if (ds < 80) continue;
          }
          if (ribbonDist2(other, midX, midY) <= half * half) {
            lowest = Math.max(lowest, layers[j] + 1);
          }
        }
      }
    }
    layers[k] = lowest;
    if (lowest > maxLayer) maxLayer = lowest;
  }
  return { segs, layers: maxLayer >= 1 ? layers : new Int32Array(0), hasMultipleLayers: maxLayer >= 1 };
}

/** Parse a baked level JSON (from Supabase Storage `tracks` bucket). */
export function parseLevel(level) {
  const rawEdges = [];
  for (const raw of Array.isArray(level.samples) ? level.samples : []) {
    if (!Array.isArray(raw)) continue;
    const pts = [];
    for (let o = 0; o + 9 < raw.length; o += 10) {
      const x = Number(raw[o]) / ONE;
      const y = Number(raw[o + 1]) / ONE;
      const z = Number(raw[o + 2]) / ONE;
      const s = Number(raw[o + 3]) / ONE;
      const tx = Number(raw[o + 4]) / ONE;
      const ty = Number(raw[o + 5]) / ONE;
      const wl = Number(raw[o + 6]) / ONE;
      const wr = Number(raw[o + 7]) / ONE;
      const surface = clamp(Math.trunc(Number(raw[o + 8]) || 0), 0, SURFACE_COLORS.length - 1);
      const border = clamp(Math.trunc(Number(raw[o + 9]) || 0), 0, BORDER_STYLES.length - 1);
      if (![x, y, z, s, tx, ty, wl, wr].every(Number.isFinite)) continue;
      pts.push({ x, y, z, s, tx, ty, wl, wr, surface, border });
    }
    if (pts.length >= 2) rawEdges.push(pts);
  }
  if (!rawEdges.length) throw new Error("level has no road samples");
  const startSample = Math.max(0, Math.trunc(Number(level.start_sample) || 0));
  const edges = rawEdges.map((e, idx) => (idx === 0 ? rotateStart(e, startSample) : e));

  const centre = [];
  const widths = [];
  const heights = [];
  for (const e of edges) {
    for (const p of e) {
      centre.push({ x: p.x, y: p.y });
      widths.push({ x: p.wl, y: p.wr });
      heights.push(p.z);
    }
  }
  const items = [];
  for (const ent of Array.isArray(level.entities) ? level.entities : []) {
    const x = Number(ent.x);
    const y = Number(ent.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    items.push({
      pos: { x, y },
      radius: Number.isFinite(Number(ent.radius)) ? Number(ent.radius) : 40.0,
      kind: Math.trunc(Number(ent.kind) || 0),
      rotation: Number(ent.rotation) || 0,
    });
  }

  const { segs, layers, hasMultipleLayers } = computeLayers(edges);
  const lap = lapOfPoints(centre);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < centre.length; i++) {
    const pad = Math.max(widths[i].x, widths[i].y) + 260;
    if (centre[i].x - pad < minX) minX = centre[i].x - pad;
    if (centre[i].y - pad < minY) minY = centre[i].y - pad;
    if (centre[i].x + pad > maxX) maxX = centre[i].x + pad;
    if (centre[i].y + pad > maxY) maxY = centre[i].y + pad;
  }

  return {
    name: String(level.name || ""),
    background: clamp(Math.trunc(Number(level.background) || 0), 0, SURFACE_COLORS.length - 1),
    edges,
    segs,
    centre,
    widths,
    heights: Float64Array.from(heights),
    layers,
    hasMultipleLayers,
    items,
    lap,
    bounds: { minX, minY, maxX, maxY },
  };
}

// ---------------------------------------------------------------- placement

function bridgeMask(centre, heights) {
  const n = centre.length;
  const mask = new Uint8Array(n);
  if (heights.length !== n) return mask;
  const cell = UNDER_CLEAR;
  const grid = new Map();
  for (let i = 0; i < n; i++) {
    const key = `${Math.floor(centre[i].x / cell)},${Math.floor(centre[i].y / cell)}`;
    let list = grid.get(key);
    if (!list) {
      list = [];
      grid.set(key, list);
    }
    list.push(i);
  }
  const clear2 = UNDER_CLEAR * UNDER_CLEAR;
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(centre[i].x / cell);
    const cy = Math.floor(centre[i].y / cell);
    let hit = false;
    for (let dx = -1; dx <= 1 && !hit; dx++) {
      for (let dy = -1; dy <= 1 && !hit; dy++) {
        const list = grid.get(`${cx + dx},${cy + dy}`);
        if (!list) continue;
        for (let t = 0; t < list.length; t++) {
          const j = list[t];
          if (j === i) continue;
          if (Math.abs(heights[i] - heights[j]) >= BRIDGE_GAP) {
            const ux = centre[i].x - centre[j].x;
            const uy = centre[i].y - centre[j].y;
            if (ux * ux + uy * uy < clear2) {
              hit = true;
              break;
            }
          }
        }
      }
    }
    if (hit) mask[i] = 1;
  }
  return mask;
}

function hwAt(widths, i, side) {
  if (i < 0 || i >= widths.length) return 150.0;
  return side > 0 ? widths[i].x : widths[i].y;
}

function raisedMask(crossings, centre, widths, heights, layers) {
  const n = centre.length;
  const mask = new Uint8Array(crossings);
  if (layers.length !== n - 1 || heights.length !== n) return mask;
  const cell = UNDER_CLEAR;
  const grid = new Map();
  for (let i = 0; i < n; i++) {
    const key = `${Math.floor(centre[i].x / cell)},${Math.floor(centre[i].y / cell)}`;
    let list = grid.get(key);
    if (!list) {
      list = [];
      grid.set(key, list);
    }
    list.push(i);
  }
  const decks = [];
  for (let s = 0; s < layers.length; s++) {
    if (layers[s] >= 1) {
      mask[s] = 1;
      mask[s + 1] = 1;
      decks.push(s);
    }
  }
  let widestDeck = 0;
  for (const d of decks) {
    widestDeck = Math.max(widestDeck, Math.max(hwAt(widths, d, 1), hwAt(widths, d, -1)) + DECK_MARGIN);
  }
  let widestHw = 0;
  for (const w of widths) widestHw = Math.max(widestHw, Math.max(w.x, w.y));
  const widestBand = (widestHw > 0 ? widestHw : 150.0) * ROAD_LETTERS_MAX * 0.62;
  const span = Math.ceil((widestDeck + widestBand) / cell);

  for (const d of decks) {
    const reach = Math.max(hwAt(widths, d, 1), hwAt(widths, d, -1)) + DECK_MARGIN;
    const cx = Math.floor(centre[d].x / cell);
    const cy = Math.floor(centre[d].y / cell);
    for (let dx = -span; dx <= span; dx++) {
      for (let dy = -span; dy <= span; dy++) {
        const list = grid.get(`${cx + dx},${cy + dy}`);
        if (!list) continue;
        for (const j of list) {
          if (mask[j] === 1 || heights[d] - heights[j] < BRIDGE_GAP) continue;
          const bandR = Math.max(hwAt(widths, j, 1), hwAt(widths, j, -1)) * ROAD_LETTERS_MAX * 0.62;
          const r = reach + bandR;
          const ux = centre[d].x - centre[j].x;
          const uy = centre[d].y - centre[j].y;
          if (ux * ux + uy * uy < r * r) mask[j] = 1;
        }
      }
    }
  }
  return mask;
}

function radiusOf(a, b, c) {
  const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  if (Math.abs(cross) < 1e-3) return Infinity;
  const ab = Math.hypot(a.x - b.x, a.y - b.y);
  const bc = Math.hypot(b.x - c.x, b.y - c.y);
  const ca = Math.hypot(c.x - a.x, c.y - a.y);
  return (ab * bc * ca) / (2.0 * Math.abs(cross));
}

function straightLength(centre, noAd, i) {
  const n = centre.length;
  const hx = centre[(i + 2) % n].x - centre[(i - 2 + n) % n].x;
  const hy = centre[(i + 2) % n].y - centre[(i - 2 + n) % n].y;
  let total = 0;
  const maxStep = Math.trunc(n / 4);
  for (const dir of [1, -1]) {
    let j = i;
    let run = 0;
    for (let step = 0; step < maxStep; step++) {
      const k = (j + dir + n) % n;
      if (noAd[k] === 1) break;
      const sx = centre[k].x - centre[j].x;
      const sy = centre[k].y - centre[j].y;
      const gx = centre[(k + 2) % n].x - centre[(k - 2 + n) % n].x;
      const gy = centre[(k + 2) % n].y - centre[(k - 2 + n) % n].y;
      const deg = Math.abs(angleBetween(hx, hy, gx, gy)) * (180 / Math.PI);
      if (deg > STRAIGHT_DEGREES) break;
      run += Math.hypot(sx, sy);
      j = k;
    }
    total += run;
  }
  return total;
}

function findStraights(centre, slotMask, noAd) {
  const n = centre.length;
  const out = [];
  let lastAt = -1e9;
  let travelled = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) travelled += Math.hypot(centre[i].x - centre[i - 1].x, centre[i].y - centre[i - 1].y);
    if (travelled - lastAt < SLOT_SPACING) continue;
    if (slotMask[i] === 1) continue;
    lastAt = travelled;
    const a = centre[(i - 12 + n) % n];
    const b = centre[i];
    const c = centre[(i + 12) % n];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    out.push({
      i,
      s: travelled,
      len: straightLength(centre, noAd, i),
      radius: radiusOf(a, b, c),
      turn: cross > 0 ? 1 : cross < 0 ? -1 : 0,
      blocked: noAd[i] === 1,
    });
  }
  return out;
}

function spanClear(centre, noAd, i, half) {
  const n = centre.length;
  if (!n) return true;
  for (const dir of [1, -1]) {
    let j = i;
    let run = 0;
    while (run <= half) {
      if (noAd[j] === 1) return false;
      const k = (j + dir + n) % n;
      run += Math.hypot(centre[k].x - centre[j].x, centre[k].y - centre[j].y);
      j = k;
    }
  }
  return true;
}

function bandHalfHeight(widths, i, size) {
  const hw = hwAt(widths, i, 1);
  const letters = Math.min(hw * ROAD_LETTERS * Math.sqrt(size), hw * ROAD_LETTERS_MAX);
  return letters * 0.62;
}

function bandFit(centre, widths, i, halfAlong, halfH) {
  const n = centre.length;
  let back = i;
  let run = 0;
  while (run < halfAlong) {
    const k = (back - 1 + n) % n;
    run += Math.hypot(centre[back].x - centre[k].x, centre[back].y - centre[k].y);
    back = k;
  }
  let fore = i;
  run = 0;
  while (run < halfAlong) {
    const k = (fore + 1) % n;
    run += Math.hypot(centre[fore].x - centre[k].x, centre[fore].y - centre[k].y);
    fore = k;
  }
  const cx = centre[fore].x - centre[back].x;
  const cy = centre[fore].y - centre[back].y;
  const len = Math.hypot(cx, cy);
  if (len < 1.0) return { ok: false, dir: { x: 1, y: 0 } };
  const dir = { x: cx / len, y: cy / len };
  let j = back;
  while (true) {
    const vx = centre[j].x - centre[i].x;
    const vy = centre[j].y - centre[i].y;
    const off = Math.abs(vx * dir.y - vy * dir.x);
    const hw = Math.min(widths[j].x, widths[j].y);
    if (off + halfH > hw - BAND_KERB) return { ok: false, dir };
    if (j === fore) break;
    j = (j + 1) % n;
  }
  return { ok: true, dir };
}

function clearAlong(s, along, placed, lap, kind) {
  for (const other of placed) {
    if (kind && other.kind !== kind) continue;
    let d = Math.abs(s - other.s);
    d = Math.min(d, lap - d);
    if (d < (along + other.along) * 0.5 + BOARD_CLEARANCE) return false;
  }
  return true;
}

function bandClearOfItems(items, atX, atY, alongX, alongY, acrossX, acrossY, halfAlong, halfAcross) {
  for (const item of items) {
    const dx = item.pos.x - atX;
    const dy = item.pos.y - atY;
    const r = item.radius;
    if (Math.abs(dx * alongX + dy * alongY) < halfAlong + r &&
        Math.abs(dx * acrossX + dy * acrossY) < halfAcross + r) {
      return false;
    }
  }
  return true;
}

function signSide(board, centre, widths, at, first) {
  const n = centre.length;
  for (const side of [first, -first]) {
    const acrossX = board.across.x * side;
    const acrossY = board.across.y * side;
    const hw = hwAt(widths, at, side);
    const reach = hw + BILLBOARD_GAP + board.h + 40.0;
    const cx = centre[at].x + acrossX * (hw + BILLBOARD_GAP + board.h * 0.5);
    const cy = centre[at].y + acrossY * (hw + BILLBOARD_GAP + board.h * 0.5);
    const radius = board.w * 0.5 + 60.0;
    const lim = radius + 150.0;
    const lim2 = lim * lim;
    let clear = true;
    for (let j = 0; j < n; j += 8) {
      const diff = Math.abs(j - at);
      const gap = Math.min(diff, n - diff);
      if (gap < 40) continue;
      const ux = centre[j].x - cx;
      const uy = centre[j].y - cy;
      if (ux * ux + uy * uy < lim2) {
        clear = false;
        break;
      }
    }
    if (clear && reach > 0) return side;
  }
  return 0;
}

function defaultMeasureText(text, fontSize) {
  if (typeof document !== "undefined") {
    if (!defaultMeasureText._ctx) {
      const c = document.createElement("canvas");
      defaultMeasureText._ctx = c.getContext("2d");
    }
    const ctx = defaultMeasureText._ctx;
    ctx.font = `900 ${Math.trunc(fontSize)}px "Barlow Condensed Black", "Barlow Condensed", Impact, sans-serif`;
    return ctx.measureText(text).width;
  }
  // Rough fallback if called in headless Node without an explicit measurer.
  return String(text).length * Math.trunc(fontSize) * 0.44;
}

function measureBoard(kind, size, text, measureText) {
  const scaleUp = Math.sqrt(size);
  if (kind === "billboard") {
    const h = BILLBOARD_H * scaleUp;
    const font = (h - 10.0 * scaleUp) * SIGN_LETTERS;
    const need = measureText(text, Math.trunc(font)) / SIGN_ROOM + 12.0 * scaleUp;
    const w = clamp(need, BILLBOARD_W * scaleUp, BILLBOARD_W * scaleUp * BILLBOARD_STRETCH);
    return { w, h, font, along: w };
  }
  const letters = 150.0 * ROAD_LETTERS * scaleUp;
  const width = measureText(text, Math.trunc(letters));
  const along = Math.min(width + letters * 0.7, ROAD_MAX_ALONG);
  return { w: along, h: letters * 1.24, font: letters, along };
}

/** Precompute track slot geometry once per parsed track. */
export function prepareTrack(track) {
  if (track._prep) return track._prep;
  const slotMask = bridgeMask(track.centre, track.heights);
  const noAd = raisedMask(slotMask, track.centre, track.widths, track.heights, track.layers);
  const slots = track.centre.length >= STRAIGHT_SAMPLES * 4 ? findStraights(track.centre, slotMask, noAd) : [];
  track._prep = {
    slotMask,
    noAd,
    slots,
    capacity: {
      road: capacityOf(track.lap, "road"),
      billboard: capacityOf(track.lap, "billboard"),
    },
  };
  return track._prep;
}

function placeOne(plot, track, prep, placed, outBoards, measureText, fallback = true) {
  const { centre, widths, items, lap } = track;
  const { slots, noAd } = prep;
  const n = centre.length;
  const kind = String(plot.kind || "road");
  const size = Number(plot.size || 1);
  const text = String(plot.text || "").trim().toUpperCase();
  const geo = measureBoard(kind, size, text, measureText);
  const h = godotHash(`${text}|${kind}|${size}`);
  const k = h % slots.length;

  for (let tries = 0; tries < slots.length; tries++) {
    const slot = slots[(k + tries) % slots.length];
    if (kind === "road" && slot.blocked) continue;
    const here = { ...geo };
    if (kind === "road") {
      if (here.along > slot.len) continue;
      const fit = bandFit(centre, widths, slot.i, here.along * 0.5, bandHalfHeight(widths, slot.i, size));
      if (!fit.ok) continue;
      if (!spanClear(centre, noAd, slot.i, here.along * 0.5)) continue;
      here.chord = fit.dir;
    } else {
      if (Number.isFinite(slot.radius)) {
        const most = Math.sqrt(8.0 * slot.radius * SIGN_SAG);
        if (here.w > most) {
          if (most < BILLBOARD_W * 0.6) continue;
          here.w = most;
          here.along = most;
        }
      }
    }
    if (!clearAlong(slot.s, here.along, placed, lap, kind)) continue;
    const i = slot.i;
    let aheadX = centre[(i + 4) % n].x - centre[(i - 4 + n) % n].x;
    let aheadY = centre[(i + 4) % n].y - centre[(i - 4 + n) % n].y;
    if (here.chord) {
      aheadX = here.chord.x;
      aheadY = here.chord.y;
    }
    const aheadLen = Math.hypot(aheadX, aheadY) || 1;
    const alongX = aheadX / aheadLen;
    const alongY = aheadY / aheadLen;
    const angle = Math.atan2(aheadY, aheadX);
    const acrossX = -alongY;
    const acrossY = alongX;

    if (kind === "road" && !bandClearOfItems(items, centre[i].x, centre[i].y, alongX, alongY, acrossX, acrossY, here.along * 0.5, here.h * 0.6)) {
      continue;
    }

    const board = {
      i,
      pos: { x: centre[i].x, y: centre[i].y },
      angle,
      across: { x: acrossX, y: acrossY },
      kind,
      size,
      text,
      w: here.w,
      h: here.h,
      font: here.font,
      along: here.along,
      scheme: clamp(Math.trunc(Number(plot.scheme) || 0), 0, SCHEMES.length - 1),
      sponsor: String(plot.sponsor || ""),
      transaction: String(plot.transaction || ""),
      expires_at: Number(plot.expires_at || 0),
      candidate: Boolean(plot.candidate),
      placeholder: Boolean(plot.placeholder),
    };

    if (kind === "billboard") {
      const outer = slot.turn > 0 ? -1.0 : 1.0;
      const side = signSide(board, centre, widths, i, outer);
      if (side === 0) continue;
      board.across = { x: acrossX * side, y: acrossY * side };
      board.half_width = hwAt(widths, i, side);
      const reach = board.half_width + BILLBOARD_GAP + board.h * 0.5;
      if (!bandClearOfItems(
        items,
        centre[i].x + acrossX * side * reach,
        centre[i].y + acrossY * side * reach,
        alongX, alongY, acrossX, acrossY,
        board.w * 0.5, board.h * 0.5,
      )) {
        continue;
      }
      board.side = side;
    } else {
      board.half_width = hwAt(widths, i, 1);
    }

    board.text_angle = Math.abs(wrapAngle(angle)) <= Math.PI * 0.5 ? angle : angle + Math.PI;
    outBoards.push(board);
    placed.push({ s: slot.s, along: geo.along, kind });
    return true;
  }

  if (!fallback) return false;
  if (kind === "billboard") {
    return placeOne({ ...plot, kind: "road" }, track, prep, placed, outBoards, measureText, true);
  }
  if (size > 1) {
    return placeOne({ ...plot, size: Math.trunc(size / 2) }, track, prep, placed, outBoards, measureText, true);
  }
  return false;
}

/**
 * Lay out existing boards on `track`, plus an optional `candidate` plot
 * (strict fit: no silent fallback to another kind/size, matching SponsorPicker).
 *
 * Returns:
 *   { boards, candidateBoard, fits, taken, capacity, left, reason }
 */
export function layoutBoards(track, existingPlots, candidate = null, measureText = defaultMeasureText) {
  const prep = prepareTrack(track);
  const boards = [];
  const cap = prep.capacity;
  const stood = { road: 0, billboard: 0 };
  const placed = [];

  if (!prep.slots.length) {
    return {
      boards: [],
      candidateBoard: null,
      fits: false,
      taken: { road: 0, billboard: 0 },
      capacity: cap,
      left: 0,
      reason: "Track has no straight sections long enough for a board.",
    };
  }

  const sorted = [...(existingPlots || [])].sort((a, b) => (Number(a.bought_at) || 0) - (Number(b.bought_at) || 0));
  for (const p of sorted) {
    const kind = String(p.kind || "road");
    if ((stood[kind] || 0) >= (cap[kind] || 0)) continue;
    if (placeOne(p, track, prep, placed, boards, measureText, true)) {
      stood[kind] = (stood[kind] || 0) + 1;
    }
  }

  let candidateBoard = null;
  let fits = false;
  let reason = "";
  const candKind = candidate ? String(candidate.kind || "road") : "road";
  const takenCount = sorted.filter((p) => String(p.kind || "road") === candKind).length;
  const left = Math.max(0, (cap[candKind] || 0) - takenCount);

  if (candidate) {
    if (left <= 0) {
      reason = `All ${cap[candKind]} ${candKind} plots on this track are currently taken.`;
    } else {
      const ok = placeOne({ ...candidate, candidate: true }, track, prep, placed, boards, measureText, false);
      if (ok) {
        candidateBoard = boards[boards.length - 1];
        fits = true;
      } else {
        const sizeWord = Number(candidate.size) > 1 ? "big (4×)" : "small (1×)";
        const kindWord = candKind === "billboard" ? "billboard" : "road band";
        const tip = Number(candidate.size) > 1
          ? "Try Small 1× or shorter text."
          : candKind === "billboard"
            ? "Try a Road band instead."
            : "Try a Billboard instead.";
        reason = `No open spot fits a ${sizeWord} ${kindWord} with this text here. ${tip}`;
      }
    }
  }

  return {
    boards,
    candidateBoard,
    fits,
    taken: {
      road: sorted.filter((p) => String(p.kind || "road") === "road").length,
      billboard: sorted.filter((p) => String(p.kind || "road") === "billboard").length,
    },
    capacity: cap,
    left,
    reason,
  };
}

// ---------------------------------------------------------------- drawing

function signSpine(track, b) {
  const centre = track.centre;
  const widths = track.widths;
  const n = centre.length;
  if (n < 8 || b.i == null) return [];
  const i = b.i;
  const side = b.side;
  const half = b.w * 0.5;
  const idxs = [i];
  let run = 0;
  let j = i;
  while (run < half) {
    const k = (j + 1) % n;
    run += Math.hypot(centre[j].x - centre[k].x, centre[j].y - centre[k].y);
    idxs.push(k);
    j = k;
  }
  run = 0;
  j = i;
  while (run < half) {
    const k = (j - 1 + n) % n;
    run += Math.hypot(centre[j].x - centre[k].x, centre[j].y - centre[k].y);
    idxs.unshift(k);
    j = k;
  }
  const wall = [];
  let outX = 0, outY = 0;
  for (const idx of idxs) {
    const tx = centre[(idx + 2) % n].x - centre[(idx - 2 + n) % n].x;
    const ty = centre[(idx + 2) % n].y - centre[(idx - 2 + n) % n].y;
    const tl = Math.hypot(tx, ty);
    if (tl < 0.01) continue;
    const ax = (-ty / tl) * side;
    const ay = (tx / tl) * side;
    const hw = hwAt(widths, idx, side);
    wall.push({ x: centre[idx].x + ax * (hw + BILLBOARD_GAP), y: centre[idx].y + ay * (hw + BILLBOARD_GAP) });
    outX += ax;
    outY += ay;
  }
  if (wall.length < 2) return [];
  const first = wall[0];
  const last = wall[wall.length - 1];
  const chX = last.x - first.x;
  const chY = last.y - first.y;
  const chLen = Math.hypot(chX, chY);
  if (chLen < 1.0) return [];
  const alongX = chX / chLen;
  const alongY = chY / chLen;
  let acrossX = -alongY;
  let acrossY = alongX;
  if (acrossX * outX + acrossY * outY < 0) {
    acrossX = -acrossX;
    acrossY = -acrossY;
  }
  const mid = wall[Math.trunc(wall.length / 2)];
  let farthest = -Infinity;
  for (const p of wall) {
    const d = (p.x - mid.x) * acrossX + (p.y - mid.y) * acrossY;
    if (d > farthest) farthest = d;
  }
  const origX = mid.x + acrossX * farthest;
  const origY = mid.y + acrossY * farthest;
  const avgX = (first.x + last.x) * 0.5;
  const avgY = (first.y + last.y) * 0.5;
  const proj = (avgX - origX) * alongX + (avgY - origY) * alongY;
  const cenX = origX + alongX * proj;
  const cenY = origY + alongY * proj;

  const out = [];
  const steps = 4;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps - 0.5;
    out.push({
      inner: { x: cenX + alongX * (t * b.w), y: cenY + alongY * (t * b.w) },
      across: { x: acrossX, y: acrossY },
    });
  }
  return out;
}

function linesFor(text, base, room, faceH, measureText) {
  const oneW = measureText(text, Math.trunc(base));
  const one = oneW <= room ? base : (base * room) / Math.max(oneW, 1);
  let best = { rows: [text], size: one };
  const words = text.split(" ").filter(Boolean);
  if (words.length < 2) return best;
  let topSplit = 1;
  let topGap = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const c = words.slice(i).join(" ");
    const gap = Math.abs(measureText(a, Math.trunc(base)) - measureText(c, Math.trunc(base)));
    if (gap < topGap) {
      topGap = gap;
      topSplit = i;
    }
  }
  const rowA = words.slice(0, topSplit).join(" ");
  const rowB = words.slice(topSplit).join(" ");
  const widest = Math.max(measureText(rowA, Math.trunc(base)), measureText(rowB, Math.trunc(base)));
  let two = widest <= room ? base : (base * room) / Math.max(widest, 1);
  two = Math.min(two, faceH / 2.15);
  if (two > one * 1.15) best = { rows: [rowA, rowB], size: two };
  return best;
}

function drawPolygon(ctx, pts, fillStyle) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function ribbonPoly(a, b) {
  const out = [];
  for (let i = 0; i < a.length; i++) out.push(a[i]);
  for (let i = b.length - 1; i >= 0; i--) out.push(b[i]);
  return out;
}

function insetEdge(from, to, d) {
  return from.map((a, k) => {
    const b = to[k];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    return len > 0.01 ? { x: a.x + (dx / len) * d, y: a.y + (dy / len) * d } : { ...a };
  });
}

function drawRoadBoard(ctx, b, measureText) {
  const scaleUp = Math.sqrt(b.size);
  const hw = b.half_width;
  let size = Math.min(hw * ROAD_LETTERS * scaleUp, hw * ROAD_LETTERS_MAX);
  let width = measureText(b.text, Math.trunc(size));
  const room = b.along - size * 0.7;
  if (width > room && width > 0) {
    size *= room / width;
    width = room;
  }
  const look = SCHEMES[b.scheme] || SCHEMES[0];
  const [r, g, bl] = look.band;
  ctx.save();
  ctx.translate(b.pos.x, b.pos.y);
  ctx.rotate(b.text_angle);
  ctx.fillStyle = `rgba(${r},${g},${bl},0.34)`;
  ctx.fillRect(-width * 0.5 - size * 0.35, -size * 0.62, width + size * 0.7, size * 1.24);
  const pr = Math.round(245 * 0.85 + r * 0.15);
  const pg = Math.round(245 * 0.85 + g * 0.15);
  const pb = Math.round(237 * 0.85 + bl * 0.15);
  ctx.fillStyle = `rgba(${pr},${pg},${pb},0.90)`;
  ctx.font = `900 ${Math.trunc(size)}px "Barlow Condensed Black", "Barlow Condensed", Impact, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(b.text, 0, size * 0.04);
  if (b.candidate) {
    ctx.strokeStyle = "#f5c518";
    ctx.lineWidth = Math.max(8, size * 0.08);
    ctx.strokeRect(-width * 0.5 - size * 0.42, -size * 0.70, width + size * 0.84, size * 1.40);
  }
  ctx.restore();
}

function drawBillboard(ctx, track, b, measureText) {
  const spine = signSpine(track, b);
  if (spine.length < 2) return null;
  const scaleUp = Math.sqrt(b.size);
  const h = b.h;
  const look = SCHEMES[b.scheme] || SCHEMES[0];
  const inner = spine.map((pt) => pt.inner);
  const outer = spine.map((pt) => ({ x: pt.inner.x + pt.across.x * h, y: pt.inner.y + pt.across.y * h }));

  const lLen = Math.hypot(0.55, 0.75);
  const lx = (0.55 / lLen) * h * 0.22;
  const ly = (0.75 / lLen) * h * 0.22;
  const frame = ribbonPoly(inner, outer);
  drawPolygon(ctx, frame.map((v) => ({ x: v.x + lx, y: v.y + ly })), "rgba(0,0,0,0.30)");

  // Standing legs under the sign
  const postW = 8.0 * scaleUp;
  const dropY = h * 0.22;
  const midPt = {
    x: (inner[0].x + outer[outer.length - 1].x) * 0.5,
    y: (inner[0].y + outer[outer.length - 1].y) * 0.5,
  };
  ctx.strokeStyle = "#212126";
  ctx.lineWidth = postW;
  ctx.lineCap = "round";
  for (const c of [inner[0], inner[inner.length - 1], outer[0], outer[outer.length - 1]]) {
    const dx = midPt.x - c.x;
    const dy = midPt.y - c.y;
    const dl = Math.hypot(dx, dy) || 1;
    const fx = c.x + (dx / dl) * postW * 0.9;
    const fy = c.y + (dy / dl) * postW * 0.9;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy + dropY);
    ctx.stroke();
  }

  drawPolygon(ctx, frame, SIGN_FRAME);
  const lip = 5.0 * scaleUp;
  drawPolygon(ctx, ribbonPoly(insetEdge(inner, outer, lip), insetEdge(outer, inner, lip)), look.face);
  drawPolygon(ctx, ribbonPoly(insetEdge(outer, inner, lip), insetEdge(inner, outer, h - h * 0.20)), look.stripe);

  const midI = Math.trunc(spine.length / 2);
  const midInner = spine[midI].inner;
  const midAcross = spine[midI].across;
  const chX = spine[spine.length - 1].inner.x - spine[0].inner.x;
  const chY = spine[spine.length - 1].inner.y - spine[0].inner.y;
  let angle = Math.atan2(chY, chX);
  if (Math.abs(wrapAngle(angle)) > Math.PI * 0.5) angle += Math.PI;
  const centrePt = { x: midInner.x + midAcross.x * (h * 0.40), y: midInner.y + midAcross.y * (h * 0.40) };

  const room = b.w * SIGN_ROOM;
  const lines = linesFor(b.text, b.font, room, h * 0.80 - 5.0 * scaleUp, measureText);
  const size = lines.size;
  const rows = lines.rows;
  const lineH = size * 1.02;

  ctx.save();
  ctx.translate(centrePt.x, centrePt.y);
  ctx.rotate(angle);
  ctx.fillStyle = look.signInk;
  ctx.font = `900 ${Math.trunc(size)}px "Barlow Condensed Black", "Barlow Condensed", Impact, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let k = 0; k < rows.length; k++) {
    const y = (k - (rows.length - 1) * 0.5) * lineH + size * 0.04;
    ctx.fillText(rows[k], 0, y);
  }
  ctx.restore();

  if (b.candidate) {
    ctx.beginPath();
    ctx.moveTo(frame[0].x, frame[0].y);
    for (let i = 1; i < frame.length; i++) ctx.lineTo(frame[i].x, frame[i].y);
    ctx.closePath();
    ctx.strokeStyle = "#f5c518";
    ctx.lineWidth = Math.max(8, 10 * scaleUp);
    ctx.stroke();
  }
  return centrePt;
}

function drawTrackGeometry(ctx, track, scale) {
  const segs = track.segs;
  const layers = track.layers;
  const maxLayer = layers.length ? Math.max(...layers) : 0;

  for (let layer = 0; layer <= maxLayer; layer++) {
    // Bridge shadow under raised deck
    if (layer > 0) {
      ctx.save();
      ctx.beginPath();
      for (let k = 0; k < segs.length; k++) {
        if ((layers[k] || 0) !== layer) continue;
        const { a, b } = segs[k];
        const nxA = -a.ty, nyA = a.tx;
        const nxB = -b.ty, nyB = b.tx;
        const off = 36;
        ctx.moveTo(a.x + nxA * a.wl + off, a.y + nyA * a.wl + off);
        ctx.lineTo(b.x + nxB * b.wl + off, b.y + nyB * b.wl + off);
        ctx.lineTo(b.x - nxB * b.wr + off, b.y - nyB * b.wr + off);
        ctx.lineTo(a.x - nxA * a.wr + off, a.y - nyA * a.wr + off);
        ctx.closePath();
      }
      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.fill();
      ctx.restore();
    }

    // Road quads grouped by surface colour
    const bySurf = new Map();
    for (let k = 0; k < segs.length; k++) {
      if ((layers.length ? layers[k] : 0) !== layer) continue;
      const sg = segs[k];
      const col = SURFACE_COLORS[sg.a.surface] || "#333333";
      let list = bySurf.get(col);
      if (!list) {
        list = [];
        bySurf.set(col, list);
      }
      list.push(sg);
    }
    for (const [col, list] of bySurf) {
      ctx.beginPath();
      for (const { a, b } of list) {
        const nxA = -a.ty, nyA = a.tx;
        const nxB = -b.ty, nyB = b.tx;
        ctx.moveTo(a.x + nxA * a.wl, a.y + nyA * a.wl);
        ctx.lineTo(b.x + nxB * b.wl, b.y + nyB * b.wl);
        ctx.lineTo(b.x - nxB * b.wr, b.y - nyB * b.wr);
        ctx.lineTo(a.x - nxA * a.wr, a.y - nyA * a.wr);
        ctx.closePath();
      }
      ctx.fillStyle = col;
      ctx.fill();
    }

    // Walls / kerbs
    const minW = Math.max(18, 2.2 / Math.max(scale, 0.001));
    ctx.lineCap = "butt";
    for (let k = 0; k < segs.length; k++) {
      if ((layers.length ? layers[k] : 0) !== layer) continue;
      const { a, b } = segs[k];
      const bs = BORDER_STYLES[a.border] || BORDER_STYLES[2];
      if (bs.width <= 0) continue;
      const w = Math.max(bs.width, minW);
      const nxA = -a.ty, nyA = a.tx;
      const nxB = -b.ty, nyB = b.tx;
      const stripe = Math.floor(a.s / bs.dash) % 2 === 0 ? bs.a : bs.b;
      ctx.strokeStyle = stripe;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x + nxA * (a.wl + w * 0.3), a.y + nyA * (a.wl + w * 0.3));
      ctx.lineTo(b.x + nxB * (b.wl + w * 0.3), b.y + nyB * (b.wl + w * 0.3));
      ctx.moveTo(a.x - nxA * (a.wr + w * 0.3), a.y - nyA * (a.wr + w * 0.3));
      ctx.lineTo(b.x - nxB * (b.wr + w * 0.3), b.y - nyB * (b.wr + w * 0.3));
      ctx.stroke();
    }
  }

  // Start / finish checkered strip at sample 0
  if (track.edges[0]?.length >= 2) {
    const p = track.edges[0][0];
    const angle = Math.atan2(p.ty, p.tx);
    const totalW = p.wl + p.wr;
    const cells = Math.max(4, Math.round(totalW / 32));
    const cellW = totalW / cells;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    for (let row = 0; row < 2; row++) {
      for (let c = 0; c < cells; c++) {
        ctx.fillStyle = (row + c) % 2 === 0 ? "#ffffff" : "#111116";
        ctx.fillRect((row - 1) * cellW, -p.wr + c * cellW, cellW, cellW);
      }
    }
    ctx.restore();
  }

  // Track entities (ramps, pads, oil, obstacles) subtly drawn for context
  for (const item of track.items) {
    ctx.save();
    ctx.translate(item.pos.x, item.pos.y);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(22, item.radius * 0.65), 0, Math.PI * 2);
    // 0 oil, 1 ice, 2 ramp, 3 boost, 4 fatal, 5 obstacle, 6 boost v2
    const cols = ["rgba(20,20,25,0.7)", "rgba(160,224,255,0.6)", "rgba(245,197,24,0.5)", "rgba(255,70,220,0.45)", "rgba(232,52,47,0.55)", "rgba(120,126,138,0.65)", "rgba(255,70,220,0.45)"];
    ctx.fillStyle = cols[item.kind] || "rgba(255,255,255,0.2)";
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Render either the full circuit (`mode = "full"`) or a zoomed-in view
 * centered on the candidate board (`mode = "zoom"`).
 */
export function renderTrackCanvas(canvas, track, layout, mode = "full", measureText = defaultMeasureText, focusTransaction = "") {
  const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const cw = Math.max(240, canvas.clientWidth || 640);
  const ch = Math.max(180, canvas.clientHeight || 420);
  const W = Math.round(cw * dpr);
  const H = Math.round(ch * dpr);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Dark slate backdrop with a subtle tint of the track's ground colour
  ctx.fillStyle = "#101218";
  ctx.fillRect(0, 0, W, H);
  const bgCol = SURFACE_COLORS[track.background] || "#163820";
  ctx.save();
  ctx.globalAlpha = mode === "zoom" ? 0.22 : 0.14;
  ctx.fillStyle = bgCol;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  const boards = layout?.boards || [];
  const cand = layout?.candidateBoard || (focusTransaction ? boards.find((b) => b.transaction === focusTransaction) : null) || null;
  let cx, cy, scale;

  if (mode === "zoom" && cand) {
    const spine = cand.kind === "billboard" ? signSpine(track, cand) : null;
    if (spine && spine.length >= 2) {
      const m = spine[Math.trunc(spine.length / 2)];
      cx = m.inner.x + m.across.x * (cand.h * 0.4);
      cy = m.inner.y + m.across.y * (cand.h * 0.4);
    } else {
      cx = cand.pos.x;
      cy = cand.pos.y;
    }
    const span = Math.max(1500, (cand.along || 600) * 2.1);
    scale = Math.min(W, H) / span;
  } else {
    const b = track.bounds;
    const bw = Math.max(1, b.maxX - b.minX);
    const bh = Math.max(1, b.maxY - b.minY);
    const pad = Math.min(W, H) * 0.08;
    scale = Math.min((W - pad * 2) / bw, (H - pad * 2) / bh);
    cx = (b.minX + b.maxX) * 0.5;
    cy = (b.minY + b.maxY) * 0.5;
  }

  ctx.save();
  ctx.translate(W * 0.5, H * 0.5);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  drawTrackGeometry(ctx, track, scale);

  // Road boards first, then billboards above walls
  let candPin = null;
  for (const b of boards) {
    const isFocus = b === cand;
    if (b.kind !== "billboard") {
      drawRoadBoard(ctx, isFocus && !b.candidate ? { ...b, candidate: true } : b, measureText);
      if (isFocus) candPin = b.pos;
    }
  }
  for (const b of boards) {
    const isFocus = b === cand;
    if (b.kind === "billboard") {
      const pt = drawBillboard(ctx, track, isFocus && !b.candidate ? { ...b, candidate: true } : b, measureText);
      if (isFocus && pt) candPin = pt;
    }
  }
  ctx.restore();

  // Screen-space beacon on full-circuit view so the user immediately spots their board
  if (mode === "full") {
    const toScreen = (p) => ({
      x: W * 0.5 + (p.x - cx) * scale,
      y: H * 0.5 + (p.y - cy) * scale,
    });
    for (const b of boards) {
      if (b === cand) continue;
      const sp = toScreen(b.pos);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4.5 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fill();
      ctx.strokeStyle = "#0f1015";
      ctx.lineWidth = 1.5 * dpr;
      ctx.stroke();
    }
    if (candPin) {
      const sp = toScreen(candPin);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 18 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245,197,24,0.22)";
      ctx.fill();
      ctx.strokeStyle = "#f5c518";
      ctx.lineWidth = 2.5 * dpr;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 6 * dpr, 0, Math.PI * 2);
      ctx.fillStyle = "#e8342f";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2 * dpr;
      ctx.stroke();
    }
  }
}
