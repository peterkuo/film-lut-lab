'use strict';

/**
 * Film LUT Lab — Film stocks, default grading params, and procedural sample scenes.
 * All stock names are darkroom-inspired original codes (no third-party trademark claims).
 */
const FILM_SCHEMA_VERSION = 1;

const FILM_LEAK_MODES = ['none', 'amberLeft', 'roseCorner', 'warmBand', 'prismEdge'];
const FILM_GRAIN_SIZES = ['fine', 'classic', 'coarse'];

const DEFAULT_GRADE = Object.freeze({
  stock: 'p400',
  strength: 85,
  exposure: 0,
  contrast: 0,
  warmth: 0,
  tint: 0,
  fade: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  grain: 22,
  grainSize: 1,
  vignette: 22,
  leak: 0,
  leakMode: 0,
  halation: 0,
  dateStamp: false
});

const FILM_STOCKS = Object.freeze([
  {
    id: 'neutral',
    code: 'NE100',
    badge: '#7e7971',
    bw: false,
    matrix: [
      1, 0, 0,
      0, 1, 0,
      0, 0, 1
    ],
    gamma: [1, 1, 1],
    toe: [0, 0, 0],
    shoulder: [0, 0, 0],
    lift: [0, 0, 0],
    gain: [1, 1, 1],
    shadowTint: [0, 0, 0],
    highlightTint: [0, 0, 0],
    satScale: 1,
    contrastBias: 0,
    defaults: { strength: 100, grain: 0, vignette: 0, halation: 0, fade: 0 }
  },
  {
    id: 'p400',
    code: 'P400',
    badge: '#d4a26a',
    bw: false,
    matrix: [
      1.04, 0.02, -0.04,
      -0.01, 1.01, 0.01,
      -0.03, 0.03, 0.96
    ],
    gamma: [0.95, 0.97, 1.02],
    toe: [0.022, 0.020, 0.026],
    shoulder: [0.09, 0.07, 0.11],
    lift: [0.018, 0.015, 0.012],
    gain: [1.03, 1.00, 0.95],
    shadowTint: [0.005, 0.010, 0.014],
    highlightTint: [0.026, 0.012, -0.014],
    satScale: 0.92,
    contrastBias: -0.04,
    defaults: { strength: 85, grain: 22, vignette: 22, halation: 6, fade: 8 }
  },
  {
    id: 'g200',
    code: 'G200',
    badge: '#d98a3c',
    bw: false,
    matrix: [
      1.08, 0.03, -0.07,
      0.00, 1.02, -0.02,
      -0.06, 0.02, 0.92
    ],
    gamma: [0.92, 0.96, 1.06],
    toe: [0.014, 0.014, 0.022],
    shoulder: [0.07, 0.06, 0.10],
    lift: [0.012, 0.009, 0.006],
    gain: [1.05, 1.01, 0.91],
    shadowTint: [-0.006, 0.004, 0.020],
    highlightTint: [0.040, 0.018, -0.024],
    satScale: 1.08,
    contrastBias: 0.08,
    defaults: { strength: 88, grain: 26, vignette: 26, halation: 10, fade: 5 }
  },
  {
    id: 't800',
    code: 'T800',
    badge: '#3b8799',
    bw: false,
    matrix: [
      0.94, -0.02, 0.06,
      -0.02, 1.00, 0.04,
      0.04, 0.05, 1.06
    ],
    gamma: [1.00, 0.98, 0.93],
    toe: [0.015, 0.022, 0.032],
    shoulder: [0.08, 0.08, 0.06],
    lift: [0.004, 0.012, 0.022],
    gain: [0.97, 0.99, 1.06],
    shadowTint: [-0.018, 0.012, 0.034],
    highlightTint: [0.024, 0.004, -0.012],
    satScale: 0.96,
    contrastBias: 0.07,
    defaults: { strength: 90, grain: 30, vignette: 32, halation: 44, fade: 4 }
  },
  {
    id: 's400',
    code: 'S400',
    badge: '#438f68',
    bw: false,
    matrix: [
      0.98, -0.01, 0.02,
      -0.03, 1.07, -0.02,
      0.02, -0.01, 1.01
    ],
    gamma: [0.98, 0.95, 1.01],
    toe: [0.020, 0.016, 0.024],
    shoulder: [0.08, 0.06, 0.09],
    lift: [0.014, 0.008, 0.018],
    gain: [0.98, 1.03, 0.99],
    shadowTint: [0.014, -0.004, 0.022],
    highlightTint: [-0.012, 0.016, 0.008],
    satScale: 1.02,
    contrastBias: 0.04,
    defaults: { strength: 88, grain: 25, vignette: 24, halation: 4, fade: 6 }
  },
  {
    id: 'v50',
    code: 'V50',
    badge: '#9b4e6b',
    bw: false,
    matrix: [
      1.09, -0.04, -0.04,
      -0.04, 1.10, -0.04,
      -0.03, -0.04, 1.09
    ],
    gamma: [0.97, 0.97, 0.98],
    toe: [0.000, 0.000, 0.000],
    shoulder: [0.04, 0.04, 0.04],
    lift: [-0.008, -0.008, -0.006],
    gain: [1.04, 1.03, 1.04],
    shadowTint: [0.006, -0.004, 0.016],
    highlightTint: [0.016, 0.004, -0.004],
    satScale: 1.24,
    contrastBias: 0.22,
    defaults: { strength: 84, grain: 10, vignette: 28, halation: 0, fade: 0 }
  },
  {
    id: 'cc',
    code: 'CC',
    badge: '#6d7d87',
    bw: false,
    matrix: [
      0.92, 0.05, 0.03,
      0.03, 0.97, 0.01,
      0.02, 0.04, 0.93
    ],
    gamma: [0.99, 0.98, 0.97],
    toe: [0.012, 0.014, 0.016],
    shoulder: [0.09, 0.08, 0.08],
    lift: [0.008, 0.012, 0.014],
    gain: [0.96, 0.98, 1.00],
    shadowTint: [-0.010, 0.008, 0.016],
    highlightTint: [0.018, 0.012, -0.006],
    satScale: 0.78,
    contrastBias: 0.16,
    defaults: { strength: 92, grain: 18, vignette: 20, halation: 0, fade: 6 }
  },
  {
    id: 'tx400',
    code: 'TX400',
    badge: '#52504c',
    bw: true,
    matrix: [
      0.34, 0.56, 0.10,
      0.34, 0.56, 0.10,
      0.34, 0.56, 0.10
    ],
    gamma: [0.98, 0.98, 0.98],
    toe: [0.004, 0.004, 0.004],
    shoulder: [0.06, 0.06, 0.06],
    lift: [-0.006, -0.006, -0.006],
    gain: [1.04, 1.04, 1.04],
    shadowTint: [0.002, 0.001, 0.000],
    highlightTint: [0.006, 0.004, 0.000],
    satScale: 0.0,
    contrastBias: 0.28,
    defaults: { strength: 100, grain: 42, vignette: 30, halation: 0, fade: 4 }
  },
  {
    id: 'hp400',
    code: 'HP400',
    badge: '#8f8d88',
    bw: true,
    matrix: [
      0.28, 0.58, 0.14,
      0.28, 0.58, 0.14,
      0.28, 0.58, 0.14
    ],
    gamma: [0.93, 0.93, 0.93],
    toe: [0.028, 0.028, 0.028],
    shoulder: [0.11, 0.11, 0.11],
    lift: [0.024, 0.024, 0.024],
    gain: [0.98, 0.98, 0.98],
    shadowTint: [0.004, 0.003, 0.000],
    highlightTint: [0.008, 0.006, 0.002],
    satScale: 0.0,
    contrastBias: 0.02,
    defaults: { strength: 100, grain: 26, vignette: 20, halation: 0, fade: 12 }
  }
]);

const FILM_STOCK_MAP = Object.freeze(
  Object.fromEntries(FILM_STOCKS.map(s => [s.id, s]))
);

const SAMPLE_SCENES = Object.freeze(['harbor', 'studio', 'night']);

function clampGrade(raw) {
  const num = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const stockId = raw && FILM_STOCK_MAP[raw.stock] ? raw.stock : DEFAULT_GRADE.stock;
  return {
    stock: stockId,
    strength: Math.round(num(raw?.strength, 0, 100, DEFAULT_GRADE.strength)),
    exposure: Math.round(num(raw?.exposure, -1.5, 1.5, DEFAULT_GRADE.exposure) * 100) / 100,
    contrast: Math.round(num(raw?.contrast, -50, 50, DEFAULT_GRADE.contrast)),
    warmth: Math.round(num(raw?.warmth, -50, 50, DEFAULT_GRADE.warmth)),
    tint: Math.round(num(raw?.tint, -50, 50, DEFAULT_GRADE.tint)),
    fade: Math.round(num(raw?.fade, 0, 50, DEFAULT_GRADE.fade)),
    highlights: Math.round(num(raw?.highlights, -50, 50, DEFAULT_GRADE.highlights)),
    shadows: Math.round(num(raw?.shadows, -50, 50, DEFAULT_GRADE.shadows)),
    saturation: Math.round(num(raw?.saturation, -50, 50, DEFAULT_GRADE.saturation)),
    grain: Math.round(num(raw?.grain, 0, 100, DEFAULT_GRADE.grain)),
    grainSize: Math.round(num(raw?.grainSize, 0, 2, DEFAULT_GRADE.grainSize)),
    vignette: Math.round(num(raw?.vignette, 0, 100, DEFAULT_GRADE.vignette)),
    leak: Math.round(num(raw?.leak, 0, 100, DEFAULT_GRADE.leak)),
    leakMode: Math.round(num(raw?.leakMode, 0, FILM_LEAK_MODES.length - 1, DEFAULT_GRADE.leakMode)),
    halation: Math.round(num(raw?.halation, 0, 100, DEFAULT_GRADE.halation)),
    dateStamp: Boolean(raw?.dateStamp)
  };
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawHarborScene(ctx, w, h) {
  // Golden-hour coastal sky with broad photographic dynamic range
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0.0, '#1e3552');
  sky.addColorStop(0.28, '#3f5b7c');
  sky.addColorStop(0.55, '#9d7c7a');
  sky.addColorStop(0.78, '#e39a6d');
  sky.addColorStop(0.93, '#f6cc96');
  sky.addColorStop(1.0, '#fff0cc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft setting sun disc + atmospheric bloom
  const sx = w * 0.66, sy = h * 0.48;
  const sunGlow = ctx.createRadialGradient(sx, sy, w * 0.01, sx, sy, w * 0.34);
  sunGlow.addColorStop(0.0, 'rgba(255,250,232,1)');
  sunGlow.addColorStop(0.14, 'rgba(255,222,164,0.88)');
  sunGlow.addColorStop(0.45, 'rgba(244,148,96,0.28)');
  sunGlow.addColorStop(1.0, 'rgba(244,148,96,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h * 0.7);

  // Layered soft atmospheric cloud bands
  const rnd = seededRand(1042);
  for (let i = 0; i < 22; i++) {
    const cx = rnd() * w;
    const cy = h * (0.06 + rnd() * 0.36);
    const rw = w * (0.12 + rnd() * 0.28);
    const rh = h * (0.012 + rnd() * 0.026);
    const cg = ctx.createRadialGradient(cx, cy, rw * 0.05, cx, cy, rw);
    cg.addColorStop(0, i % 3 === 0 ? 'rgba(255,228,198,0.22)' : 'rgba(218,168,152,0.14)');
    cg.addColorStop(0.6, 'rgba(196,158,150,0.06)');
    cg.addColorStop(1, 'rgba(196,158,150,0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Distant mountain range (cool shadow separation)
  ctx.fillStyle = '#38465d';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.56);
  ctx.bezierCurveTo(w * 0.14, h * 0.39, w * 0.28, h * 0.44, w * 0.42, h * 0.50);
  ctx.bezierCurveTo(w * 0.56, h * 0.46, w * 0.72, h * 0.42, w * 0.88, h * 0.49);
  ctx.lineTo(w, h * 0.46);
  ctx.lineTo(w, h * 0.62);
  ctx.lineTo(0, h * 0.62);
  ctx.closePath();
  ctx.fill();

  // Mid headland with foliage tones (shows Fuji emerald vs Kodak warm green)
  const hill = ctx.createLinearGradient(0, h * 0.44, 0, h * 0.62);
  hill.addColorStop(0, '#3a5547');
  hill.addColorStop(1, '#1e2c26');
  ctx.fillStyle = hill;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.59);
  ctx.bezierCurveTo(w * 0.12, h * 0.46, w * 0.26, h * 0.45, w * 0.46, h * 0.59);
  ctx.lineTo(w * 0.46, h * 0.64);
  ctx.lineTo(0, h * 0.64);
  ctx.closePath();
  ctx.fill();

  // Coastal harbor water with golden sun path
  const water = ctx.createLinearGradient(0, h * 0.58, 0, h);
  water.addColorStop(0.0, '#c8916b');
  water.addColorStop(0.16, '#626f7e');
  water.addColorStop(0.50, '#2a4152');
  water.addColorStop(1.0, '#121d26');
  ctx.fillStyle = water;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Specular sun ripples
  for (let i = 0; i < 85; i++) {
    const t = i / 85;
    const ry = h * (0.585 + t * 0.39);
    const spread = w * (0.04 + t * 0.24);
    const rx = sx + (rnd() - 0.5) * spread;
    const rw = w * (0.015 + rnd() * (0.04 + t * 0.08));
    const rh = Math.max(1.2, h * (0.002 + t * 0.006));
    ctx.fillStyle = `rgba(255, ${Math.round(218 - t * 48)}, ${Math.round(160 - t * 50)}, ${(0.45 - t * 0.3) * (0.5 + rnd() * 0.7)})`;
    ctx.fillRect(rx - rw * 0.5, ry, rw, rh);
  }

  // Sunlit harbor architecture + red lighthouse beacon (left third)
  const bx = w * 0.22;
  const by = h * 0.54;
  // White plaster warehouse
  const wallGrad = ctx.createLinearGradient(bx - w * 0.14, by, bx + w * 0.06, by);
  wallGrad.addColorStop(0, '#463f3c');
  wallGrad.addColorStop(0.65, '#8c7a6b');
  wallGrad.addColorStop(1, '#e8cfa9');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(bx - w * 0.15, by - h * 0.09, w * 0.19, h * 0.15);
  // Roof
  ctx.fillStyle = '#5c3128';
  ctx.beginPath();
  ctx.moveTo(bx - w * 0.16, by - h * 0.09);
  ctx.lineTo(bx - w * 0.055, by - h * 0.15);
  ctx.lineTo(bx + w * 0.05, by - h * 0.09);
  ctx.closePath();
  ctx.fill();
  // Warm arched windows
  ctx.fillStyle = '#f8c97a';
  for (let i = 0; i < 3; i++) {
    const wx = bx - w * 0.115 + i * w * 0.055;
    const wy = by - h * 0.045;
    ctx.fillRect(wx, wy, w * 0.022, h * 0.036);
  }

  // Lighthouse tower with crimson stripe & glowing lamp
  const lx = w * 0.39;
  const ly = h * 0.58;
  ctx.fillStyle = '#ded4c2';
  ctx.beginPath();
  ctx.moveTo(lx - w * 0.022, ly);
  ctx.lineTo(lx - w * 0.014, ly - h * 0.24);
  ctx.lineTo(lx + w * 0.014, ly - h * 0.24);
  ctx.lineTo(lx + w * 0.022, ly);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b4382d';
  ctx.fillRect(lx - w * 0.0185, ly - h * 0.16, w * 0.037, h * 0.055);
  ctx.fillRect(lx - w * 0.0155, ly - h * 0.255, w * 0.031, h * 0.018);
  // Lamp glow (strong highlight for halation test)
  const lamp = ctx.createRadialGradient(lx, ly - h * 0.23, 1, lx, ly - h * 0.23, w * 0.08);
  lamp.addColorStop(0, 'rgba(255,255,244,1)');
  lamp.addColorStop(0.22, 'rgba(255,212,130,0.85)');
  lamp.addColorStop(1, 'rgba(255,140,70,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath();
  ctx.arc(lx, ly - h * 0.23, w * 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Sailboat silhouette
  const boatX = w * 0.77, boatY = h * 0.65;
  ctx.fillStyle = '#1b2229';
  ctx.beginPath();
  ctx.moveTo(boatX - w * 0.055, boatY);
  ctx.lineTo(boatX + w * 0.06, boatY);
  ctx.lineTo(boatX + w * 0.045, boatY + h * 0.022);
  ctx.lineTo(boatX - w * 0.04, boatY + h * 0.022);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8c499';
  ctx.beginPath();
  ctx.moveTo(boatX, boatY - h * 0.145);
  ctx.lineTo(boatX + w * 0.034, boatY - h * 0.01);
  ctx.lineTo(boatX, boatY - h * 0.01);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6f5f59';
  ctx.beginPath();
  ctx.moveTo(boatX - w * 0.004, boatY - h * 0.13);
  ctx.lineTo(boatX - w * 0.034, boatY - h * 0.012);
  ctx.lineTo(boatX - w * 0.004, boatY - h * 0.012);
  ctx.closePath();
  ctx.fill();

  // Foreground wooden pier + glowing string lanterns
  ctx.fillStyle = '#1a1512';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.76);
  ctx.lineTo(w * 0.56, h * 0.79);
  ctx.lineTo(w * 0.56, h * 0.82);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    const px = w * (0.06 + i * 0.088);
    ctx.fillStyle = '#241c17';
    ctx.fillRect(px - 3, h * 0.67, 6, h * 0.15);
    const lGlow = ctx.createRadialGradient(px, h * 0.665, 1, px, h * 0.665, w * 0.035);
    lGlow.addColorStop(0, 'rgba(255,248,214,1)');
    lGlow.addColorStop(0.3, 'rgba(255,180,96,0.75)');
    lGlow.addColorStop(1, 'rgba(255,130,50,0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(px, h * 0.665, w * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle layered cypress/pine silhouette on far-left headland edge
  const trees = [
    [0.02, 0.56, 0.036, 0.24, '#1b3126'],
    [0.055, 0.57, 0.028, 0.19, '#233d2f'],
    [0.088, 0.57, 0.022, 0.14, '#2c4c39'],
    [0.118, 0.57, 0.016, 0.095, '#335742']
  ];
  for (const [tx, baseY, halfW, height, col] of trees) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(w * tx, h * (baseY - height));
    ctx.quadraticCurveTo(w * (tx + halfW * 0.55), h * (baseY - height * 0.35), w * (tx + halfW), h * baseY);
    ctx.lineTo(w * (tx - halfW), h * baseY);
    ctx.quadraticCurveTo(w * (tx - halfW * 0.55), h * (baseY - height * 0.35), w * tx, h * (baseY - height));
    ctx.closePath();
    ctx.fill();
  }
}

function drawStudioScene(ctx, w, h) {
  // Warm plaster backdrop with soft window light slats
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#ddd2c1');
  bg.addColorStop(0.55, '#c4b39c');
  bg.addColorStop(1, '#7a6856');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal sunlit window bars
  ctx.save();
  ctx.fillStyle = 'rgba(255, 246, 226, 0.34)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(w * (0.1 + i * 0.22), 0);
    ctx.lineTo(w * (0.25 + i * 0.22), 0);
    ctx.lineTo(w * (0.08 + i * 0.22), h * 0.72);
    ctx.lineTo(w * (-0.07 + i * 0.22), h * 0.72);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Warm peach linen drape on right
  const drape = ctx.createLinearGradient(w * 0.62, 0, w, h * 0.85);
  drape.addColorStop(0, '#e6b89c');
  drape.addColorStop(0.45, '#cb8d70');
  drape.addColorStop(1, '#854e3c');
  ctx.fillStyle = drape;
  ctx.beginPath();
  ctx.moveTo(w * 0.72, 0);
  ctx.quadraticCurveTo(w * 0.62, h * 0.42, w * 0.69, h * 0.74);
  ctx.lineTo(w, h * 0.74);
  ctx.lineTo(w, 0);
  ctx.closePath();
  ctx.fill();

  // Soft fold shadow on drape
  ctx.fillStyle = 'rgba(90, 42, 30, 0.22)';
  ctx.beginPath();
  ctx.moveTo(w * 0.83, 0);
  ctx.quadraticCurveTo(w * 0.78, h * 0.4, w * 0.85, h * 0.74);
  ctx.lineTo(w * 0.90, h * 0.74);
  ctx.quadraticCurveTo(w * 0.84, h * 0.4, w * 0.89, 0);
  ctx.closePath();
  ctx.fill();

  // Travertine stone table
  const table = ctx.createLinearGradient(0, h * 0.66, 0, h);
  table.addColorStop(0, '#cfc2ae');
  table.addColorStop(0.4, '#b8a58e');
  table.addColorStop(1, '#6f5d4b');
  ctx.fillStyle = table;
  ctx.fillRect(0, h * 0.66, w, h * 0.34);

  // Botanical olive stem inside ceramic vase
  ctx.strokeStyle = '#3b4a36';
  ctx.lineWidth = Math.max(2, w * 0.005);
  ctx.beginPath();
  ctx.moveTo(w * 0.44, h * 0.45);
  ctx.quadraticCurveTo(w * 0.36, h * 0.26, w * 0.29, h * 0.14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.46, h * 0.45);
  ctx.quadraticCurveTo(w * 0.56, h * 0.28, w * 0.62, h * 0.16);
  ctx.stroke();
  const leaves = [
    [0.37, 0.32, -0.7, '#4c6d4c'], [0.33, 0.24, -0.4, '#3e5c3f'], [0.42, 0.26, 0.4, '#60845c'],
    [0.31, 0.18, -0.9, '#557952'], [0.51, 0.34, 0.7, '#466845'], [0.56, 0.25, 0.5, '#648860'],
    [0.50, 0.24, -0.3, '#3c583d'], [0.60, 0.19, 0.8, '#537650']
  ];
  for (const [lx, ly, ang, col] of leaves) {
    ctx.save();
    ctx.translate(w * lx, h * ly);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.036, h * 0.014, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Contact shadows
  ctx.fillStyle = 'rgba(54, 42, 32, 0.35)';
  ctx.beginPath();
  ctx.ellipse(w * 0.51, h * 0.74, w * 0.14, h * 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.32, h * 0.77, w * 0.075, h * 0.022, 0, 0, Math.PI * 2);
  ctx.fill();

  // Matte cream ceramic vase
  const vase = ctx.createRadialGradient(w * 0.40, h * 0.50, w * 0.02, w * 0.45, h * 0.57, w * 0.16);
  vase.addColorStop(0, '#fcf8ef');
  vase.addColorStop(0.55, '#ded2be');
  vase.addColorStop(1, '#8c7e6b');
  ctx.fillStyle = vase;
  ctx.beginPath();
  ctx.moveTo(w * 0.40, h * 0.42);
  ctx.bezierCurveTo(w * 0.32, h * 0.52, w * 0.31, h * 0.67, w * 0.39, h * 0.735);
  ctx.lineTo(w * 0.51, h * 0.735);
  ctx.bezierCurveTo(w * 0.59, h * 0.67, w * 0.58, h * 0.52, w * 0.50, h * 0.42);
  ctx.closePath();
  ctx.fill();

  // Warm terracotta citrus sphere (skin-tone sensitivity check)
  const orange = ctx.createRadialGradient(w * 0.255, h * 0.695, w * 0.01, w * 0.285, h * 0.72, w * 0.085);
  orange.addColorStop(0, '#f4ba7c');
  orange.addColorStop(0.45, '#d8703b');
  orange.addColorStop(1, '#7a2f16');
  ctx.fillStyle = orange;
  ctx.beginPath();
  ctx.arc(w * 0.285, h * 0.72, w * 0.062, 0, Math.PI * 2);
  ctx.fill();

  // Small blue glazed cup (cool-color balance check)
  const cup = ctx.createRadialGradient(w * 0.635, h * 0.69, w * 0.008, w * 0.66, h * 0.715, w * 0.075);
  cup.addColorStop(0, '#9fc0cf');
  cup.addColorStop(0.5, '#4b738b');
  cup.addColorStop(1, '#233b4a');
  ctx.fillStyle = cup;
  ctx.beginPath();
  ctx.roundRect(w * 0.615, h * 0.675, w * 0.095, h * 0.085, [6, 6, 22, 22]);
  ctx.fill();

  // Subtle neutral gray reference card on lower right corner
  const swatches = ['#1e1d1c', '#5b5854', '#9e9992', '#dcd6cc', '#b84b3e', '#d69948', '#488263', '#3b6a94'];
  const sw = w * 0.022, sh = h * 0.026, sx = w * 0.78, sy = h * 0.89;
  swatches.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(sx + i * (sw + 2), sy, sw, sh);
  });
}

function drawNightScene(ctx, w, h) {
  // Deep rainy twilight alley
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  sky.addColorStop(0, '#0a1220');
  sky.addColorStop(0.5, '#13243a');
  sky.addColorStop(1, '#222b3d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Dark wet alley walls
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, w * 0.28, h * 0.72);
  ctx.fillRect(w * 0.70, 0, w * 0.30, h * 0.72);

  // Wet asphalt road
  const road = ctx.createLinearGradient(0, h * 0.64, 0, h);
  road.addColorStop(0, '#141a24');
  road.addColorStop(0.4, '#1b222e');
  road.addColorStop(1, '#090c12');
  ctx.fillStyle = road;
  ctx.fillRect(0, h * 0.64, w, h * 0.36);

  // Warm tungsten shop awning (left)
  const awning = ctx.createRadialGradient(w * 0.22, h * 0.50, 4, w * 0.22, h * 0.50, w * 0.26);
  awning.addColorStop(0, 'rgba(255,244,210,1)');
  awning.addColorStop(0.25, 'rgba(255,176,82,0.78)');
  awning.addColorStop(1, 'rgba(255,130,45,0)');
  ctx.fillStyle = awning;
  ctx.fillRect(0, h * 0.28, w * 0.52, h * 0.42);
  ctx.fillStyle = '#ffebc2';
  ctx.fillRect(w * 0.14, h * 0.47, w * 0.12, h * 0.08);
  ctx.fillStyle = '#c84228';
  ctx.fillRect(w * 0.12, h * 0.42, w * 0.16, h * 0.045);

  // Crimson neon sign bar (triggers halation spectacularly!)
  const neon = ctx.createRadialGradient(w * 0.74, h * 0.32, 4, w * 0.74, h * 0.32, w * 0.28);
  neon.addColorStop(0, 'rgba(255,220,220,1)');
  neon.addColorStop(0.18, 'rgba(255,70,76,0.78)');
  neon.addColorStop(1, 'rgba(200,20,40,0)');
  ctx.fillStyle = neon;
  ctx.fillRect(w * 0.44, h * 0.05, w * 0.56, h * 0.54);
  ctx.fillStyle = '#fff0ee';
  ctx.fillRect(w * 0.70, h * 0.19, w * 0.08, h * 0.26);
  ctx.strokeStyle = '#ff4b58';
  ctx.lineWidth = 4;
  ctx.strokeRect(w * 0.695, h * 0.185, w * 0.09, h * 0.27);

  // Cool cyan streetlight (center)
  const cyan = ctx.createRadialGradient(w * 0.49, h * 0.24, 3, w * 0.49, h * 0.24, w * 0.24);
  cyan.addColorStop(0, 'rgba(225,252,255,1)');
  cyan.addColorStop(0.22, 'rgba(72,210,235,0.62)');
  cyan.addColorStop(1, 'rgba(20,120,160,0)');
  ctx.fillStyle = cyan;
  ctx.fillRect(w * 0.25, 0, w * 0.48, h * 0.54);
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.arc(w * 0.49, h * 0.24, w * 0.018, 0, Math.PI * 2);
  ctx.fill();

  // Shimmering wet asphalt reflections
  const reflections = [
    [0.20, 0.08, 'rgba(255,180,92,0.34)'],
    [0.49, 0.10, 'rgba(78,215,235,0.28)'],
    [0.74, 0.11, 'rgba(255,78,86,0.36)']
  ];
  const rnd = seededRand(2099);
  for (const [rx, spread, col] of reflections) {
    for (let i = 0; i < 42; i++) {
      const t = i / 42;
      const y = h * (0.645 + t * 0.34);
      const rw = w * (0.02 + rnd() * spread) * (0.5 + t * 0.8);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.2 + rnd() * 0.45 * (1 - t * 0.4);
      ctx.fillRect(w * rx + (rnd() - 0.5) * w * 0.04 - rw * 0.5, y, rw, Math.max(1.5, h * 0.006));
    }
  }
  ctx.globalAlpha = 1;

  // Soft distant bokeh lights
  const bokehs = [
    [0.42, 0.52, 0.018, 'rgba(255,224,150,0.65)'],
    [0.57, 0.48, 0.024, 'rgba(110,224,240,0.52)'],
    [0.52, 0.56, 0.014, 'rgba(255,112,102,0.68)'],
    [0.37, 0.57, 0.012, 'rgba(255,232,190,0.55)']
  ];
  for (const [bx, by, br, col] of bokehs) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(w * bx, h * by, w * br, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createSampleCanvas(sceneId = 'harbor', width = 1200, height = 800) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (sceneId === 'studio') drawStudioScene(ctx, width, height);
  else if (sceneId === 'night') drawNightScene(ctx, width, height);
  else drawHarborScene(ctx, width, height);
  return canvas;
}

if (typeof module !== 'undefined') {
  module.exports = {
    FILM_SCHEMA_VERSION,
    FILM_LEAK_MODES,
    FILM_GRAIN_SIZES,
    DEFAULT_GRADE,
    FILM_STOCKS,
    FILM_STOCK_MAP,
    SAMPLE_SCENES,
    clampGrade
  };
}
