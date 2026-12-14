// Lantern Cove renderer. drawScene paints one full frame from state S;
// it never mutates game state. Virtual resolution is 1280x720, the water
// surface sits at y=430 and the dock runs along the left edge.

import { UPGRADES, SPOTS } from './config.js';

const W = 1280;
const H = 720;
const SURFACE = 430;
const TAU = Math.PI * 2;

// Click targets for the shop columns; main.js hit-tests against these.
export const SHOP_ROWS = [
  { gear: 'rod',  x: 282, y: 254, w: 224, h: 298 },
  { gear: 'bait', x: 528, y: 254, w: 224, h: 298 },
  { gear: 'line', x: 774, y: 254, w: 224, h: 298 },
];

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixColor(c1, c2, t) {
  const a = hexRgb(c1);
  const b = hexRgb(c2);
  return `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t))).join(',')})`;
}
// Sky keyframes across the day: dawn, morning, afternoon, golden, dusk.
const SKY = [
  { t: 0.0, top: '#3a4a7a', mid: '#c97e6a', low: '#f2c48d', water: '#274b63', deep: '#12283c' },
  { t: 0.25, top: '#5d9ec4', mid: '#a8d3e0', low: '#eaf3e2', water: '#2e6b7e', deep: '#173d4d' },
  { t: 0.55, top: '#4f93c9', mid: '#9fd0e4', low: '#eef6ea', water: '#2a6a80', deep: '#153c4e' },
  { t: 0.8, top: '#5a5a96', mid: '#d98a68', low: '#f7c873', water: '#33566e', deep: '#16293e' },
  { t: 1.0, top: '#232c52', mid: '#7a4a6e', low: '#e08a5e', water: '#1d3a52', deep: '#0c1c2e' },
];
function skyAt(dayT) {
  const t = clamp(dayT, 0, 1);
  for (let i = 1; i < SKY.length; i++) {
    if (t <= SKY[i].t) {
      const a = SKY[i - 1];
      const b = SKY[i];
      const k = (t - a.t) / (b.t - a.t);
      const out = {};
      for (const key of ['top', 'mid', 'low', 'water', 'deep']) out[key] = mixColor(a[key], b[key], k);
      return out;
    }
  }
  return SKY[SKY.length - 1];
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, r = 16) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = 'rgba(9,24,40,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// A fish drawn facing +x when dir=1. size 1 is roughly 64px long.
export function drawFishShape(ctx, sp, x, y, size, dir = 1, phase = 0) {
  const L = 64 * size;
  const Hh = 26 * size;
  const wag = Math.sin(phase) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(wag * 0.4);
  if (sp.pattern === 'glow') {
    ctx.shadowColor = sp.color;
    ctx.shadowBlur = 18 * size;
  }
  // Tail
  ctx.fillStyle = sp.color;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.quadraticCurveTo(-L * 0.62, -Hh * 0.75 + wag * L * 0.2, -L * 0.66, -Hh * 0.8);
  ctx.quadraticCurveTo(-L * 0.55, 0, -L * 0.66, Hh * 0.8);
  ctx.quadraticCurveTo(-L * 0.62, Hh * 0.75 + wag * L * 0.2, -L * 0.38, 0);
  ctx.fill();
  // Body
  const grad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
  grad.addColorStop(0, sp.color);
  grad.addColorStop(0.65, sp.color);
  grad.addColorStop(1, sp.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, L / 2, Hh / 2, 0, 0, TAU);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Pattern clipped to body
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, L / 2, Hh / 2, 0, 0, TAU);
  ctx.clip();
  if (sp.pattern === 'stripes') {
    ctx.fillStyle = 'rgba(20,30,40,0.35)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * L * 0.16 - 3 * size, -Hh / 2, 6 * size, Hh);
  } else if (sp.pattern === 'spots') {
    ctx.fillStyle = 'rgba(20,30,40,0.4)';
    const spots = [[-0.25, -0.15], [-0.05, 0.18], [0.12, -0.2], [0.28, 0.08], [-0.35, 0.2]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx * L, sy * Hh, 3.2 * size, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  // Dorsal fin
  ctx.fillStyle = sp.color;
  ctx.beginPath();
  ctx.moveTo(-L * 0.12, -Hh * 0.42);
  ctx.quadraticCurveTo(L * 0.05, -Hh * 0.95, L * 0.22, -Hh * 0.4);
  ctx.closePath();
  ctx.fill();
  // Pectoral fin
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.ellipse(L * 0.12, Hh * 0.22, L * 0.13, Hh * 0.16, 0.7 + wag, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  ctx.lineWidth = 1.6 * size;
  ctx.beginPath();
  ctx.arc(L * 0.22, 0, Hh * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(L * 0.34, -Hh * 0.12, 4.4 * size, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#14202c';
  ctx.beginPath();
  ctx.arc(L * 0.36, -Hh * 0.12, 2.4 * size, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.5)';
  ctx.lineWidth = 1.4 * size;
  ctx.beginPath();
  ctx.arc(L * 0.46, Hh * 0.08, 3.4 * size, 0.4, 2.2);
  ctx.stroke();
  ctx.restore();
}

function drawSky(ctx, S, t) {
  const sky = skyAt(S.dayT);
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE);
  grad.addColorStop(0, sky.top);
  grad.addColorStop(0.55, sky.mid);
  grad.addColorStop(1, sky.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURFACE);
  // Sun arcs from left-dawn to right-dusk.
  const sunX = mix(180, 1100, S.dayT);
  const sunY = SURFACE - 60 - Math.sin(S.dayT * Math.PI) * 230;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,236,180,0.85)');
  glow.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, TAU);
  ctx.fill();
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  const clouds = [[180, 90, 1], [520, 60, 0.7], [860, 110, 1.2], [1140, 70, 0.8]];
  for (const [cx, cy, s] of clouds) {
    const x = ((cx + t * 0.006 * s) % (W + 240)) - 120;
    for (const [ox, oy, r] of [[0, 0, 30], [34, 6, 22], [-34, 8, 20], [8, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(x + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.55, 0, 0, TAU);
      ctx.fill();
    }
  }
  // Birds
  ctx.strokeStyle = 'rgba(30,40,60,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = 380 + i * 260 + Math.sin(t * 0.01 + i * 2) * 18;
    const by = 150 + i * 36 + Math.cos(t * 0.013 + i) * 6;
    const flap = Math.sin(t * 0.12 + i * 1.7) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 11, by + flap);
    ctx.stroke();
  }
  // Hills, two layers.
  const hill = (base, amp, color, seed) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, SURFACE);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.011 + seed * 2) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, SURFACE);
    ctx.closePath();
    ctx.fill();
  };
  hill(SURFACE - 40, 90, 'rgba(52,84,96,0.75)', 1.3);
  hill(SURFACE - 6, 62, 'rgba(34,64,74,0.95)', 4.1);
  drawLighthouse(ctx, S, t);
}

function drawLighthouse(ctx, S, t) {
  const x = 1052;
  const baseY = SURFACE - 58;
  // Rock
  ctx.fillStyle = '#2c4a55';
  ctx.beginPath();
  ctx.ellipse(x, baseY + 58, 95, 26, 0, 0, TAU);
  ctx.fill();
  // Tower
  ctx.fillStyle = '#e9e2d2';
  ctx.beginPath();
  ctx.moveTo(x - 26, baseY + 52);
  ctx.lineTo(x - 17, baseY - 78);
  ctx.lineTo(x + 17, baseY - 78);
  ctx.lineTo(x + 26, baseY + 52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b5524a';
  ctx.fillRect(x - 21, baseY - 38, 42, 20);
  ctx.fillRect(x - 24, baseY + 14, 48, 20);
  // Lamp room + roof
  ctx.fillStyle = '#33424f';
  ctx.fillRect(x - 15, baseY - 100, 30, 22);
  const lampGlow = 0.35 + S.dayT * 0.65;
  ctx.fillStyle = `rgba(255,214,120,${lampGlow})`;
  ctx.fillRect(x - 9, baseY - 95, 18, 12);
  ctx.fillStyle = '#7a3b36';
  ctx.beginPath();
  ctx.moveTo(x - 22, baseY - 100);
  ctx.lineTo(x, baseY - 124);
  ctx.lineTo(x + 22, baseY - 100);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3230';
  ctx.fillRect(x - 6, baseY + 24, 12, 28);
  // Rotating beam after golden hour.
  if (S.dayT > 0.62) {
    const a = Math.sin(t * 0.008) * 0.5 - 0.12;
    const beam = ctx.createLinearGradient(x, baseY - 89, x - 520, baseY - 89 + Math.tan(a) * -520);
    beam.addColorStop(0, `rgba(255,226,150,${0.34 * lampGlow})`);
    beam.addColorStop(1, 'rgba(255,226,150,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 8, baseY - 96);
    ctx.lineTo(x - 540, baseY - 150 + Math.sin(t * 0.008) * 130);
    ctx.lineTo(x - 540, baseY - 10 + Math.sin(t * 0.008) * 130);
    ctx.lineTo(x - 8, baseY - 82);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWater(ctx, S, t) {
  const sky = skyAt(S.dayT);
  const grad = ctx.createLinearGradient(0, SURFACE, 0, H);
  grad.addColorStop(0, sky.water);
  grad.addColorStop(1, sky.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE, W, H - SURFACE);
  // Deep zone shading on the right, where the rare fish live.
  const deep = ctx.createLinearGradient(760, 0, W, 0);
  deep.addColorStop(0, 'rgba(4,18,34,0)');
  deep.addColorStop(1, 'rgba(4,18,34,0.4)');
  ctx.fillStyle = deep;
  ctx.fillRect(760, SURFACE, W - 760, H - SURFACE);
  // Sun glitter path
  const sunX = mix(180, 1100, S.dayT);
  ctx.fillStyle = 'rgba(255,240,190,0.16)';
  for (let i = 0; i < 26; i++) {
    const y = SURFACE + 8 + i * 11;
    const wob = Math.sin(t * 0.05 + i * 1.7) * (8 + i * 1.6);
    const w = 26 + i * 4.5 + Math.sin(t * 0.09 + i) * 14;
    ctx.fillRect(sunX + wob - w / 2, y, w, 2.4);
  }
  // Wave lines
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 9; row++) {
    const y = SURFACE + 16 + row * 32;
    ctx.strokeStyle = `rgba(255,255,255,${0.13 - row * 0.011})`;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const yy = y + Math.sin(x * 0.018 + t * 0.045 + row * 1.3) * 2.6;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Surface line
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, SURFACE - 1, W, 2);
  // Floating lanterns at the deep spot
  if (S.spot === 2) {
    for (const lx of [860, 1010, 1170]) {
      const ly = SURFACE - 6 + Math.sin(t * 0.04 + lx) * 3;
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 54);
      glow.addColorStop(0, 'rgba(255,196,96,0.55)');
      glow.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lx - 56, ly - 56, 112, 112);
      ctx.fillStyle = '#f7c873';
      rr(ctx, lx - 8, ly - 12, 16, 20, 4);
      ctx.fill();
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  // Reeds at the bay
  if (S.spot === 1) {
    ctx.lineWidth = 3.4;
    for (let i = 0; i < 14; i++) {
      const x = 330 + i * 26 + Math.sin(i * 7.3) * 8;
      const hgt = 52 + (i % 4) * 14;
      ctx.strokeStyle = i % 2 ? 'rgba(96,138,88,0.9)' : 'rgba(74,116,72,0.9)';
      ctx.beginPath();
      ctx.moveTo(x, SURFACE + 16);
      ctx.quadraticCurveTo(x + Math.sin(t * 0.03 + i) * 5, SURFACE - hgt * 0.5,
        x + Math.sin(t * 0.03 + i) * 9, SURFACE - hgt);
      ctx.stroke();
      ctx.fillStyle = '#7a5a38';
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(t * 0.03 + i) * 9, SURFACE - hgt - 6, 4, 11, 0.2, 0, TAU);
      ctx.fill();
    }
  }
}

function drawDock(ctx) {
  // Posts
  ctx.fillStyle = '#4c3a2a';
  for (const x of [36, 150, 262]) ctx.fillRect(x - 7, SURFACE + 8, 14, 92);
  // Deck planks
  const grad = ctx.createLinearGradient(0, 352, 0, SURFACE + 14);
  grad.addColorStop(0, '#9a6b42');
  grad.addColorStop(1, '#6e4a2c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 356, 304, SURFACE - 356 + 12);
  ctx.fillStyle = '#b98356';
  ctx.fillRect(0, 352, 304, 9);
  ctx.strokeStyle = 'rgba(46,30,18,0.55)';
  ctx.lineWidth = 2;
  for (let x = 38; x < 304; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 356);
    ctx.lineTo(x, SURFACE + 10);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(46,30,18,0.8)';
  for (let x = 19; x < 304; x += 38) {
    ctx.beginPath();
    ctx.arc(x, 358, 2.2, 0, TAU);
    ctx.fill();
  }
  // Bucket and crate props
  ctx.fillStyle = '#5d7d8a';
  ctx.beginPath();
  ctx.moveTo(52, 356);
  ctx.lineTo(58, 326);
  ctx.lineTo(88, 326);
  ctx.lineTo(94, 356);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7fa3b0';
  ctx.fillRect(56, 322, 34, 6);
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(112, 318, 40, 34);
  ctx.strokeStyle = '#5f4126';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(112, 318, 40, 34);
  ctx.beginPath();
  ctx.moveTo(112, 318);
  ctx.lineTo(152, 352);
  ctx.moveTo(152, 318);
  ctx.lineTo(112, 352);
  ctx.stroke();
}

function rodTip(S) {
  const tension = clamp(S.hooked ? S.hooked.tension : 0, 0, 1);
  let x = mix(415, 458, tension);
  let y = mix(212, 288, tension);
  if (S.mode === 'aim' && S.charging) {
    x -= 42 * clamp(S.power, 0, 1);
    y += 20 * clamp(S.power, 0, 1);
  }
  return { x, y };
}

function drawFisherman(ctx, S, t) {
  const sway = Math.sin(t * 0.02) * 1.6;
  ctx.save();
  ctx.translate(sway, 0);
  // Shadow
  ctx.fillStyle = 'rgba(20,26,30,0.25)';
  ctx.beginPath();
  ctx.ellipse(240, 356, 27, 6, 0, 0, TAU);
  ctx.fill();
  // Legs and boots
  ctx.strokeStyle = '#2c3a44';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(233, 318);
  ctx.lineTo(228, 350);
  ctx.moveTo(252, 318);
  ctx.lineTo(260, 350);
  ctx.stroke();
  ctx.fillStyle = '#3d2c1e';
  rr(ctx, 214, 348, 24, 9, 4); ctx.fill();
  rr(ctx, 252, 348, 24, 9, 4); ctx.fill();
  // Torso: teal sweater with a cream stripe
  ctx.fillStyle = '#4b7d86';
  rr(ctx, 220, 282, 44, 44, 14);
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(220, 306, 44, 7);
  // Head, cap, beard
  ctx.fillStyle = '#d99e6b';
  ctx.beginPath();
  ctx.arc(242, 268, 17, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a8f96';
  ctx.beginPath();
  ctx.arc(248, 280, 10, 0.15 * Math.PI, 0.95 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#274b63';
  ctx.beginPath();
  ctx.arc(242, 262, 17, Math.PI, TAU);
  ctx.fill();
  ctx.fillRect(242, 258, 26, 5);
  ctx.fillStyle = '#14202c';
  ctx.beginPath();
  ctx.arc(252, 268, 2.2, 0, TAU);
  ctx.fill();
  // Arms to the rod grip
  ctx.strokeStyle = '#d99e6b';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(226, 292);
  ctx.lineTo(244, 314);
  ctx.lineTo(272, 324);
  ctx.moveTo(258, 292);
  ctx.lineTo(272, 324);
  ctx.stroke();
  // Rod: long, tapered, bends with tension
  const base = { x: 272, y: 324 };
  const tip = rodTip(S);
  const tension = clamp(S.hooked ? S.hooked.tension : 0, 0, 1);
  const ctrl = {
    x: (base.x + tip.x) / 2 + 10 * tension,
    y: (base.y + tip.y) / 2 + 30 * tension,
  };
  const rodPath = () => {
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y);
  };
  ctx.lineCap = 'round';
  rodPath();
  ctx.strokeStyle = '#2a1e14';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  rodPath();
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  rodPath();
  ctx.strokeStyle = '#d8a860';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Guide rings
  ctx.strokeStyle = '#2a1e14';
  ctx.lineWidth = 1.6;
  for (const k of [0.3, 0.52, 0.72, 0.88]) {
    const u = 1 - k;
    const gx = u * u * base.x + 2 * u * k * ctrl.x + k * k * tip.x;
    const gy = u * u * base.y + 2 * u * k * ctrl.y + k * k * tip.y;
    ctx.beginPath();
    ctx.arc(gx, gy + 3, 3.6, 0, TAU);
    ctx.stroke();
  }
  // Reel
  ctx.fillStyle = '#33424f';
  ctx.beginPath();
  ctx.arc(282, 332, 8, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#d8a860';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawFish(ctx, S, t) {
  for (const f of S.fish) {
    if (!f.sp) continue;
    ctx.save();
    ctx.globalAlpha = f.state === 'approach' ? 0.85 : 0.5;
    drawFishShape(ctx, f.sp, f.x, f.y, f.size * 0.8, f.dir, f.phase + t * 0.14);
    ctx.restore();
  }
  const h = S.hooked;
  if (h && h.sp && (S.mode === 'reel' || S.mode === 'caught')) {
    const kick = Math.sin(t * 0.5) * (h.tension > 0.65 ? 6 : 2.5);
    drawFishShape(ctx, h.sp, h.x, h.y + kick, 1.25, -1, t * 0.3);
  }
}

function drawLineAndBobber(ctx, S, t) {
  if (!['cast', 'wait', 'bite', 'reel', 'caught'].includes(S.mode)) return;
  const tip = rodTip(S);
  let end = { x: S.bobber.x, y: S.bobber.y };
  if ((S.mode === 'reel' || S.mode === 'caught') && S.hooked) {
    end = { x: S.hooked.x - 34, y: S.hooked.y };
  }
  const tension = clamp(S.hooked ? S.hooked.tension : 0, 0, 1);
  const sag = S.mode === 'reel' ? mix(56, 6, tension) : 42;
  ctx.strokeStyle = S.mode === 'reel' ? 'rgba(255,238,196,0.95)' : 'rgba(245,240,220,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + end.x) / 2, (tip.y + end.y) / 2 + sag, end.x, end.y);
  ctx.stroke();
  if (S.bobber.active && S.mode !== 'reel' && S.mode !== 'caught') {
    const dip = S.mode === 'bite' ? 6 + Math.sin(t * 0.6) * 3 : Math.sin(t * 0.08) * 2;
    const bx = S.bobber.x;
    const by = S.bobber.y + dip;
    ctx.save();
    ctx.shadowColor = 'rgba(255,220,140,0.8)';
    ctx.shadowBlur = S.mode === 'bite' ? 16 : 6;
    ctx.fillStyle = '#f6efdc';
    ctx.beginPath();
    ctx.ellipse(bx, by + 3, 6.5, 9.5, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d84f42';
    ctx.beginPath();
    ctx.ellipse(bx, by - 3, 6.5, 6, 0, Math.PI, TAU);
    ctx.fill();
    ctx.restore();
    if (S.mode === 'bite') {
      const bounce = Math.abs(Math.sin(t * 0.25)) * 10;
      text(ctx, '!', bx, by - 44 - bounce, 44, '#ffdf6b', 'center', 900);
      ctx.strokeStyle = 'rgba(255,223,107,0.7)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(bx, by, 22 + Math.sin(t * 0.3) * 5, 0, TAU);
      ctx.stroke();
    }
  }
}

function drawEffects(ctx, S) {
  for (const r of S.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${r.alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.32, 0, 0, TAU);
    ctx.stroke();
  }
  for (const p of S.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHUD(ctx, S) {
  panel(ctx, 18, 14, W - 36, 56, 16);
  text(ctx, 'LANTERN COVE', 42, 43, 21, '#f2e4c3', 'left', 800);
  // Day progress
  text(ctx, 'DAY', 330, 43, 13, '#9fb8c8', 'left', 700);
  rr(ctx, 372, 36, 380, 13, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  const dayGrad = ctx.createLinearGradient(372, 0, 752, 0);
  dayGrad.addColorStop(0, '#f7c873');
  dayGrad.addColorStop(1, '#e07a4e');
  rr(ctx, 372, 36, Math.max(13, 380 * (1 - S.dayT)), 13, 7);
  ctx.fillStyle = dayGrad;
  ctx.fill();
  const remain = Math.max(0, Math.ceil((1 - S.dayT) * 180));
  text(ctx, `${Math.floor(remain / 60)}:${String(remain % 60).padStart(2, '0')}`, 772, 43, 17, '#fff', 'left', 700);
  // Coins and catch count
  ctx.fillStyle = '#f7c873';
  ctx.beginPath();
  ctx.arc(1022, 42, 10, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#b9832e';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, String(S.coins), 1042, 43, 20, '#ffe9b8', 'left', 800);
  text(ctx, `✦ ${S.caught.length}`, 1178, 43, 18, '#cfe8d8', 'left', 800);
  // Spot tabs
  SPOTS.forEach((spot, i) => {
    const x = 24 + i * 154;
    const active = S.spot === i;
    rr(ctx, x, 82, 142, 36, 11);
    ctx.fillStyle = active ? '#f2c48d' : 'rgba(9,24,40,0.72)';
    ctx.fill();
    if (!active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    text(ctx, spot.name, x + 71, 101, 14.5, active ? '#43301c' : '#dfeaf2', 'center', 700);
  });
  text(ctx, 'S Shop · L Log · H Help', W - 30, 101, 13.5, 'rgba(230,240,248,0.75)', 'right', 600);
}

function drawAim(ctx, S, t) {
  if (S.mode !== 'aim') return;
  const pulse = 1 + Math.sin(t * 0.14) * 0.12;
  ctx.strokeStyle = 'rgba(255,233,184,0.9)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(S.aimX, S.aimY, 26 * pulse, 9 * pulse, 0, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(S.aimX, S.aimY, 5, 2.4, 0, 0, TAU);
  ctx.stroke();
  if (S.charging) {
    const x = 330;
    const y = 196;
    panel(ctx, x, y, 190, 44, 12);
    text(ctx, 'POWER', x + 16, y + 22, 12, '#9fb8c8', 'left', 800);
    rr(ctx, x + 72, y + 15, 102, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fill();
    const g = ctx.createLinearGradient(x + 72, 0, x + 174, 0);
    g.addColorStop(0, '#7fc97f');
    g.addColorStop(0.7, '#f2c48d');
    g.addColorStop(1, '#e05a4e');
    rr(ctx, x + 72, y + 15, Math.max(10, 102 * S.power), 14, 7);
    ctx.fillStyle = g;
    ctx.fill();
  } else {
    text(ctx, 'Hold to charge your cast', 640, 668, 16, 'rgba(240,246,250,0.85)', 'center', 600);
  }
}

function drawTension(ctx, S) {
  if (S.mode !== 'reel' || !S.hooked) return;
  const x = 420;
  const y = 624;
  const w = 440;
  panel(ctx, x - 18, y - 34, w + 36, 92, 14);
  text(ctx, 'LINE TENSION', x, y - 14, 12.5, '#9fb8c8', 'left', 800);
  text(ctx, 'DISTANCE', x + w, y - 14, 12.5, '#9fb8c8', 'right', 800);
  // Zones: green safe, amber warning, red snap
  const zones = [[0, 0.55, '#69b96f'], [0.55, 0.82, '#e8b64c'], [0.82, 1, '#d84f42']];
  for (const [a, b, color] of zones) {
    ctx.fillStyle = color;
    ctx.fillRect(x + a * w, y, (b - a) * w, 15);
  }
  rr(ctx, x, y, w, 15, 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const mx = x + clamp(S.hooked.tension, 0, 1) * w;
  ctx.fillStyle = '#fff';
  ctx.fillRect(mx - 2.4, y - 6, 4.8, 27);
  // Distance bar
  rr(ctx, x, y + 26, w, 9, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fill();
  rr(ctx, x, y + 26, Math.max(9, w * clamp(S.hooked.dist, 0, 1)), 9, 5);
  ctx.fillStyle = '#7fc4c9';
  ctx.fill();
  text(ctx, 'REEL', x, y + 50, 11.5, '#8fd0a0', 'left', 800);
  text(ctx, 'LET IT RUN', x + w / 2, y + 50, 11.5, '#e8c98a', 'center', 800);
  text(ctx, 'SNAP!', x + w, y + 50, 11.5, '#f0907f', 'right', 800);
}

function stars(ctx, rarity, x, y, size = 21) {
  let str = '';
  for (let i = 0; i < 5; i++) str += i < rarity ? '★' : '☆';
  text(ctx, str, x, y, size, '#f7c873', 'center', 700);
}

function drawCatchCard(ctx, S, t) {
  if (!S.catchCard) return;
  const c = S.catchCard;
  ctx.fillStyle = 'rgba(4,14,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 430, 118, 420, 452, 22);
  text(ctx, 'A CATCH FROM THE COVE', 640, 158, 14, '#9fb8c8', 'center', 800);
  const glow = ctx.createRadialGradient(640, 262, 8, 640, 262, 150);
  glow.addColorStop(0, 'rgba(255,226,150,0.35)');
  glow.addColorStop(1, 'rgba(255,226,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(490, 112, 300, 300);
  drawFishShape(ctx, c.sp, 640, 262, 2.5, 1, t * 0.16);
  text(ctx, c.sp.name, 640, 372, 34, '#fff6e0', 'center', 800);
  stars(ctx, c.sp.rarity, 640, 410);
  text(ctx, `${c.kg.toFixed(2)} kg`, 640, 448, 20, '#dfeaf2', 'center', 700);
  text(ctx, `+${c.price} coins`, 640, 486, 22, '#f7c873', 'center', 800);
  text(ctx, c.sp.desc, 640, 522, 13.5, 'rgba(210,226,238,0.8)', 'center', 500);
  text(ctx, 'Click or press Space to continue', 640, 548, 13, 'rgba(210,226,238,0.65)', 'center', 600);
}

function drawTitle(ctx, S, t) {
  ctx.fillStyle = 'rgba(5,16,30,0.34)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 320, 104, 640, 500, 26);
  text(ctx, '✦', 640, 162, 26, '#f7c873', 'center', 700);
  text(ctx, 'LANTERN COVE', 640, 216, 58, '#fff3d0', 'center', 900);
  text(ctx, 'A quiet place. A patient line. A story in every catch.', 640, 264, 17, '#cfe0ec', 'center', 500);
  const pulse = 0.92 + Math.sin(t * 0.08) * 0.08;
  ctx.save();
  ctx.globalAlpha = pulse;
  rr(ctx, 452, 300, 376, 56, 16);
  ctx.fillStyle = '#c99a4e';
  ctx.fill();
  ctx.restore();
  text(ctx, 'CLICK OR PRESS ENTER TO BEGIN', 640, 329, 17, '#2e2110', 'center', 800);
  const lines = [
    '1 / 2 / 3   Choose a spot',
    'Hold mouse or Space to cast  ·  Click or Space to hook',
    'Hold to reel, release to let the fish run',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 402 + i * 34, 16, '#e6eef5', 'center', 600));
  text(ctx, 'S Shop    L Catch log    H Help    M Sound', 640, 520, 15, '#f2c48d', 'center', 700);
  text(ctx, 'Three minutes until dusk. Ten species. One legend.', 640, 558, 14, 'rgba(210,226,238,0.75)', 'center', 500);
}

function drawShop(ctx, S) {
  ctx.fillStyle = 'rgba(4,14,26,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 260, 120, 760, 480, 22);
  text(ctx, 'THE TACKLE SHOP', 640, 162, 28, '#fff3d0', 'center', 800);
  text(ctx, `You have ${S.coins} coins — click a column to buy the next tier`, 640, 196, 15, '#cfe0ec', 'center', 600);
  const labels = { rod: 'ROD', bait: 'BAIT', line: 'LINE' };
  const blurbs = {
    rod: 'Cast farther into deep water',
    bait: 'Rarer fish come to look',
    line: 'Survive harder fights',
  };
  for (const row of SHOP_ROWS) {
    const tiers = UPGRADES[row.gear];
    const owned = S.gear[row.gear];
    const next = tiers[owned + 1];
    rr(ctx, row.x, row.y, row.w, row.h, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fill();
    ctx.strokeStyle = next && S.coins >= next.cost ? 'rgba(247,200,115,0.75)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    const cx = row.x + row.w / 2;
    text(ctx, labels[row.gear], cx, row.y + 34, 19, '#f2c48d', 'center', 800);
    text(ctx, blurbs[row.gear], cx, row.y + 62, 12.5, 'rgba(210,226,238,0.75)', 'center', 500);
    tiers.forEach((tier, i) => {
      const y = row.y + 104 + i * 40;
      const isOwned = i <= owned;
      const isNext = i === owned + 1;
      text(ctx, `${isOwned ? '●' : '○'} ${tier.name}`, row.x + 20, y, 14.5,
        isOwned ? '#a8d8a8' : isNext ? '#fff3d0' : 'rgba(210,226,238,0.5)', 'left', isNext ? 800 : 600);
      if (i > 0) {
        text(ctx, `${tier.cost}c`, row.x + row.w - 18, y, 13.5,
          isOwned ? 'rgba(168,216,168,0.7)' : '#f7c873', 'right', 700);
      }
    });
    if (next) {
      const afford = S.coins >= next.cost;
      rr(ctx, row.x + 22, row.y + row.h - 52, row.w - 44, 36, 11);
      ctx.fillStyle = afford ? '#c99a4e' : 'rgba(255,255,255,0.12)';
      ctx.fill();
      text(ctx, afford ? `BUY · ${next.cost} coins` : `NEED ${next.cost} coins`, cx, row.y + row.h - 33, 14.5,
        afford ? '#2e2110' : 'rgba(210,226,238,0.6)', 'center', 800);
    } else {
      text(ctx, 'BEST IN THE COVE', cx, row.y + row.h - 33, 14, '#a8d8a8', 'center', 800);
    }
  }
  text(ctx, 'Esc or S to close', 640, 578, 13, 'rgba(210,226,238,0.65)', 'center', 600);
}

function drawLog(ctx, S) {
  ctx.fillStyle = 'rgba(4,14,26,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 96, 600, 528, 22);
  text(ctx, 'CATCH LOG', 640, 140, 27, '#fff3d0', 'center', 800);
  const totalKg = S.caught.reduce((a, c) => a + c.kg, 0);
  text(ctx, `${S.caught.length} fish · ${totalKg.toFixed(1)} kg · ${S.totalEarned} coins earned`, 640, 174, 15, '#cfe0ec', 'center', 600);
  if (S.caught.length === 0) {
    text(ctx, 'Nothing yet. The cove is waiting.', 640, 300, 17, 'rgba(210,226,238,0.8)', 'center', 600);
  }
  const rows = S.caught.slice(-11).reverse();
  rows.forEach((c, i) => {
    const y = 222 + i * 34;
    const sp = c.sp;
    if (sp) drawFishShape(ctx, sp, 420, y, 0.5, 1, 0);
    text(ctx, c.name, 468, y, 15.5, '#eef4f8', 'left', 700);
    text(ctx, `${c.kg.toFixed(2)} kg`, 720, y, 14.5, '#cfe0ec', 'left', 600);
    let starStr = '';
    for (let k = 0; k < 5; k++) starStr += k < c.rarity ? '★' : '☆';
    text(ctx, starStr, 812, y, 14, '#f7c873', 'left', 700);
    text(ctx, `${c.price}c`, 900, y, 14.5, '#f7c873', 'right', 700);
  });
  text(ctx, 'Esc or L to close', 640, 596, 13, 'rgba(210,226,238,0.65)', 'center', 600);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(4,14,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 360, 110, 560, 500, 22);
  text(ctx, 'HOW TO FISH', 640, 156, 27, '#fff3d0', 'center', 800);
  const lines = [
    ['Aim', 'Move the mouse over the water. Farther and deeper'],
    ['', 'casts meet rarer fish.'],
    ['Cast', 'Hold mouse or Space to charge, release to throw.'],
    ['Wait', 'Watch the bobber. Small dips are nibbles — wait'],
    ['', 'for the big splash and the !'],
    ['Hook', 'Click or Space inside the bite window.'],
    ['Reel', 'Hold to reel, release to let it run. Keep the'],
    ['', 'tension marker out of the red or the line snaps.'],
    ['Spots', 'Keys 1/2/3. Deep water holds the legends.'],
    ['Shop', 'S. Better rod, bait and line change everything.'],
  ];
  lines.forEach(([head, body], i) => {
    const y = 208 + i * 34;
    if (head) text(ctx, head, 430, y, 16, '#f2c48d', 'left', 800);
    text(ctx, body, 520, y, 15.5, '#e6eef5', 'left', 500);
  });
  text(ctx, 'Esc or H to close', 640, 578, 13, 'rgba(210,226,238,0.65)', 'center', 600);
}

function drawDayEnd(ctx, S) {
  ctx.fillStyle = 'rgba(4,14,26,0.5)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 380, 128, 520, 464, 22);
  text(ctx, `DAY ${S.day} — DUSK`, 640, 182, 30, '#fff3d0', 'center', 800);
  const today = S.caught.filter((c) => c.day === S.day);
  const earned = today.reduce((a, c) => a + c.price, 0);
  const best = today.slice().sort((a, b) => b.price - a.price)[0];
  text(ctx, `${today.length} fish caught today`, 640, 240, 19, '#e6eef5', 'center', 700);
  text(ctx, `${earned} coins earned`, 640, 278, 19, '#f7c873', 'center', 700);
  if (best) {
    if (best.sp) drawFishShape(ctx, best.sp, 640, 356, 1.7, 1, 0);
    text(ctx, `Best: ${best.name} · ${best.kg.toFixed(2)} kg · ${best.price} coins`, 640, 424, 16, '#cfe0ec', 'center', 600);
  } else {
    text(ctx, 'The fish keep their secrets tonight.', 640, 356, 16, '#cfe0ec', 'center', 600);
  }
  text(ctx, `Purse: ${S.coins} coins`, 640, 472, 17, '#ffe9b8', 'center', 700);
  rr(ctx, 492, 502, 296, 48, 14);
  ctx.fillStyle = '#c99a4e';
  ctx.fill();
  text(ctx, 'START THE NEXT DAY', 640, 527, 16, '#2e2110', 'center', 800);
}

function drawToast(ctx, S) {
  if (!S.message || S.messageT <= 0) return;
  const alpha = clamp(S.messageT / 0.4, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  panel(ctx, 430, 132, 420, 44, 12);
  text(ctx, S.message, 640, 155, 15.5, '#f2e4c3', 'center', 700);
  ctx.restore();
}

export function drawScene(ctx, S, t) {
  if (!ctx || !S) return;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, S, t);
  drawWater(ctx, S, t);
  drawFish(ctx, S, t);
  drawDock(ctx);
  drawFisherman(ctx, S, t);
  drawLineAndBobber(ctx, S, t);
  drawEffects(ctx, S);
  if (S.mode !== 'title') {
    drawHUD(ctx, S);
    drawAim(ctx, S, t);
    drawTension(ctx, S);
  }
  if (S.mode === 'title') drawTitle(ctx, S, t);
  if (S.mode === 'shop') drawShop(ctx, S);
  if (S.mode === 'log') drawLog(ctx, S);
  if (S.mode === 'help') drawHelp(ctx);
  if (S.mode === 'dayend') drawDayEnd(ctx, S);
  drawCatchCard(ctx, S, t);
  drawToast(ctx, S);
  ctx.restore();
}
