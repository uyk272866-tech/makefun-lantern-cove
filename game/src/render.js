import { SPECIES, UPGRADES, SPOTS } from './config.js';

export const SHOP_ROWS = [
  { gear: 'rod', x: 282, y: 254, w: 224, h: 298 },
  { gear: 'bait', x: 528, y: 254, w: 224, h: 298 },
  { gear: 'line', x: 774, y: 254, w: 224, h: 298 }
];

const W = 1280;
const H = 720;
const SURFACE = 430;
const TAU = Math.PI * 2;

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;

function roundedRect(ctx, x, y, w, h, r = 12) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, r = 14, fill = 'rgba(10, 26, 43, 0.88)', stroke = 'rgba(255,255,255,0.16)') {
  roundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, value, x, y, size = 16, color = '#f5f0dd', align = 'left', weight = 500, shadow = false) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 2;
  }
  ctx.fillStyle = color;
  ctx.fillText(String(value), x, y);
  ctx.restore();
}

function wrapText(ctx, value, x, y, maxWidth, lineHeight, size = 15, color = '#d9e2d9', align = 'left') {
  ctx.save();
  ctx.font = `400 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillStyle = color;
  const words = String(value || '').split(/\s+/);
  let line = '';
  let row = 0;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      ctx.fillText(line, x, y + row * lineHeight);
      line = word;
      row++;
    } else {
      line = next;
    }
  }
  if (line) ctx.fillText(line, x, y + row * lineHeight);
  ctx.restore();
  return row + 1;
}

function glowCircle(ctx, x, y, radius, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function getSpecies(value) {
  if (!value) return null;
  if (typeof value === 'object') return value.sp || value.species || value;
  return SPECIES.find((sp) => sp.id === value || sp.name === value) || null;
}

function fishColor(sp) {
  return (sp && sp.color) || '#72c6bf';
}

export function drawFishShape(ctx, sp, x, y, size, dir = 1, phase = 0) {
  const fish = getSpecies(sp) || { color: '#72c6bf', belly: '#e9d6a1', pattern: 'plain' };
  const scale = Math.max(0.1, Number(size) || 1);
  const facing = dir < 0 ? -1 : 1;
  const bodyLength = 48 * scale;
  const bodyHeight = 23 * scale;
  const color = fishColor(fish);
  const belly = fish.belly || '#e9d6a1';
  const pattern = String(fish.pattern || 'plain').toLowerCase();

  ctx.save();
  ctx.translate(x, y + Math.sin(phase) * 1.5 * scale);
  ctx.scale(facing, 1);
  ctx.lineJoin = 'round';

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-bodyLength * 0.34, 0);
  ctx.lineTo(-bodyLength * 0.72, -bodyHeight * 0.57);
  ctx.lineTo(-bodyLength * 0.65, 0);
  ctx.lineTo(-bodyLength * 0.72, bodyHeight * 0.57);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, bodyLength * 0.5, bodyHeight * 0.5, 0, 0, TAU);
  ctx.fill();

  const bellyGrad = ctx.createLinearGradient(0, 0, 0, bodyHeight * 0.58);
  bellyGrad.addColorStop(0, 'rgba(255,255,255,0)');
  bellyGrad.addColorStop(1, belly);
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(bodyLength * 0.03, bodyHeight * 0.1, bodyLength * 0.4, bodyHeight * 0.34, 0, 0, Math.PI);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.19)';
  ctx.beginPath();
  ctx.ellipse(bodyLength * 0.03, -bodyHeight * 0.34, bodyLength * 0.32, bodyHeight * 0.12, -0.05, Math.PI, TAU);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-bodyLength * 0.07, -bodyHeight * 0.34);
  ctx.quadraticCurveTo(bodyLength * 0.05, -bodyHeight * 0.9, bodyLength * 0.28, -bodyHeight * 0.35);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-bodyLength * 0.05, bodyHeight * 0.32);
  ctx.quadraticCurveTo(bodyLength * 0.16, bodyHeight * 0.76, bodyLength * 0.32, bodyHeight * 0.25);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyLength * 0.49, bodyHeight * 0.49, 0, 0, TAU);
  ctx.clip();

  if (pattern.includes('stripe')) {
    ctx.strokeStyle = 'rgba(255,244,207,0.55)';
    ctx.lineWidth = Math.max(1, 2.2 * scale);
    for (let i = -1; i <= 2; i++) {
      const sx = i * bodyLength * 0.2;
      ctx.beginPath();
      ctx.moveTo(sx, -bodyHeight * 0.52);
      ctx.quadraticCurveTo(sx - bodyLength * 0.08, 0, sx, bodyHeight * 0.52);
      ctx.stroke();
    }
  } else if (pattern.includes('spot')) {
    ctx.fillStyle = 'rgba(255,241,183,0.72)';
    for (let i = 0; i < 5; i++) {
      const sx = -bodyLength * 0.24 + i * bodyLength * 0.11;
      const sy = Math.sin(i * 1.8) * bodyHeight * 0.12;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 * scale, 0, TAU);
      ctx.fill();
    }
  } else if (pattern.includes('glow')) {
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = 'rgba(255,231,137,0.56)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-bodyLength * 0.23 + i * bodyLength * 0.14, Math.sin(i + phase) * bodyHeight * 0.12, 2.2 * scale, 0, TAU);
      ctx.fill();
    }
  }

  ctx.restore();

  ctx.fillStyle = '#fff4d6';
  ctx.beginPath();
  ctx.arc(bodyLength * 0.31, -bodyHeight * 0.12, Math.max(1.7, 3 * scale), 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#142332';
  ctx.beginPath();
  ctx.arc(bodyLength * 0.34, -bodyHeight * 0.12, Math.max(0.9, 1.45 * scale), 0, TAU);
  ctx.fill();

  ctx.strokeStyle = 'rgba(31,35,39,0.65)';
  ctx.lineWidth = Math.max(0.8, 1.1 * scale);
  ctx.beginPath();
  ctx.moveTo(bodyLength * 0.43, bodyHeight * 0.04);
  ctx.lineTo(bodyLength * 0.49, bodyHeight * 0.08);
  ctx.stroke();

  ctx.restore();
}

function skyPalette(dayT) {
  const stops = [
    { t: 0, top: '#273d66', mid: '#e98b79', low: '#f3c28b' },
    { t: 0.24, top: '#58a3c1', mid: '#acd5c5', low: '#f1dbad' },
    { t: 0.53, top: '#4d98b2', mid: '#9cc8bc', low: '#f4d5a0' },
    { t: 0.78, top: '#583a61', mid: '#d47870', low: '#f0a76f' },
    { t: 1, top: '#182944', mid: '#66506e', low: '#d98c79' }
  ];
  const t = clamp(dayT || 0, 0, 1);
  let a = stops[0];
  let b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i].t && t <= stops[i + 1].t) {
      a = stops[i];
      b = stops[i + 1];
      break;
    }
  }
  const f = (t - a.t) / Math.max(0.001, b.t - a.t);
  const blend = (key) => {
    const ca = a[key].match(/\w\w/g).map((v) => parseInt(v, 16));
    const cb = b[key].match(/\w\w/g).map((v) => parseInt(v, 16));
    return `rgb(${Math.round(mix(ca[0], cb[0], f))},${Math.round(mix(ca[1], cb[1], f))},${Math.round(mix(ca[2], cb[2], f))})`;
  };
  return { top: blend('top'), mid: blend('mid'), low: blend('low') };
}

function drawSky(ctx, S, t) {
  const p = skyPalette(S.dayT);
  const g = ctx.createLinearGradient(0, 0, 0, SURFACE + 20);
  g.addColorStop(0, p.top);
  g.addColorStop(0.58, p.mid);
  g.addColorStop(1, p.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, SURFACE + 20);

  const afternoon = clamp(Math.sin((S.dayT || 0) * Math.PI), 0, 1);
  const sunX = mix(205, 1050, clamp((S.dayT || 0) * 1.35, 0.08, 0.92));
  const sunY = 156 + Math.sin((S.dayT || 0) * Math.PI) * 48;
  const night = (S.dayT || 0) > 0.87 || (S.dayT || 0) < 0.08;

  if (night) {
    for (let i = 0; i < 44; i++) {
      const sx = (i * 173 + 41) % W;
      const sy = (i * 83 + 29) % 330;
      const twinkle = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.4 + i));
      ctx.fillStyle = `rgba(255,239,196,${twinkle})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 8 === 0 ? 1.6 : 0.8, 0, TAU);
      ctx.fill();
    }
  }

  const orbX = night ? 1050 : sunX;
  const orbY = night ? 112 : sunY;
  glowCircle(ctx, orbX, orbY, night ? 84 : 102, night ? 'rgba(199,222,255,0.34)' : 'rgba(255,229,153,0.48)', 0.82);
  ctx.fillStyle = night ? '#e3e8e8' : '#fff0be';
  ctx.beginPath();
  ctx.arc(orbX, orbY, night ? 25 : 33, 0, TAU);
  ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(87,105,133,0.18)';
    ctx.beginPath();
    ctx.arc(orbX - 9, orbY - 7, 7, 0, TAU);
    ctx.arc(orbX + 10, orbY + 8, 5, 0, TAU);
    ctx.fill();
  } else {
    ctx.globalAlpha = 0.18 + afternoon * 0.12;
    ctx.fillStyle = '#ffeeb6';
    ctx.fillRect(0, 340, W, 6);
    ctx.globalAlpha = 1;
  }

  drawCloud(ctx, 188 + Math.sin(t * 0.025) * 11, 117, 1.0, 0.25);
  drawCloud(ctx, 774 + Math.sin(t * 0.018 + 1) * 14, 86, 0.72, 0.21);
  drawCloud(ctx, 1054 + Math.sin(t * 0.022 + 2) * 12, 205, 0.82, 0.17);

  for (let i = 0; i < 3; i++) {
    const bx = ((i * 470 + t * 3) % 1500) - 90;
    const by = 160 + i * 38 + Math.sin(t * 0.04 + i) * 8;
    ctx.strokeStyle = 'rgba(37,48,65,0.58)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 8, by + 2);
    ctx.quadraticCurveTo(bx, by - 5, bx + 8, by + 2);
    ctx.quadraticCurveTo(bx + 16, by - 5, bx + 24, by + 2);
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, scale, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fff4dc';
  ctx.beginPath();
  ctx.ellipse(x, y, 43 * scale, 12 * scale, 0, 0, TAU);
  ctx.ellipse(x - 22 * scale, y - 5 * scale, 20 * scale, 13 * scale, 0, 0, TAU);
  ctx.ellipse(x + 1 * scale, y - 12 * scale, 24 * scale, 19 * scale, 0, 0, TAU);
  ctx.ellipse(x + 24 * scale, y - 4 * scale, 19 * scale, 12 * scale, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawHills(ctx, S, t) {
  ctx.fillStyle = '#496d70';
  ctx.beginPath();
  ctx.moveTo(0, 355);
  ctx.quadraticCurveTo(115, 306, 222, 341);
  ctx.quadraticCurveTo(321, 364, 450, 312);
  ctx.quadraticCurveTo(554, 281, 644, 338);
  ctx.quadraticCurveTo(774, 372, 866, 320);
  ctx.quadraticCurveTo(1017, 282, 1111, 337);
  ctx.quadraticCurveTo(1194, 365, 1280, 316);
  ctx.lineTo(1280, 433);
  ctx.lineTo(0, 433);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#345b60';
  ctx.beginPath();
  ctx.moveTo(0, 378);
  ctx.quadraticCurveTo(170, 327, 304, 373);
  ctx.quadraticCurveTo(466, 401, 600, 351);
  ctx.quadraticCurveTo(743, 326, 872, 375);
  ctx.quadraticCurveTo(1021, 405, 1120, 360);
  ctx.quadraticCurveTo(1209, 335, 1280, 370);
  ctx.lineTo(1280, 438);
  ctx.lineTo(0, 438);
  ctx.closePath();
  ctx.fill();

  drawLighthouse(ctx, t, S.dayT);
}

function drawLighthouse(ctx, t, dayT) {
  const x = 1022;
  const y = 285;
  const night = dayT > 0.82 || dayT < 0.12;
  if (night) {
    ctx.save();
    ctx.globalAlpha = 0.11 + 0.05 * Math.sin(t * 0.1);
    ctx.fillStyle = '#ffe9a1';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 36);
    ctx.lineTo(515, 314);
    ctx.lineTo(515, 344);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e6d5b7';
  ctx.beginPath();
  ctx.moveTo(x - 22, y + 65);
  ctx.lineTo(x - 15, y - 18);
  ctx.lineTo(x + 15, y - 18);
  ctx.lineTo(x + 24, y + 65);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a554d';
  ctx.fillRect(x - 18, y - 23, 36, 12);
  ctx.fillStyle = '#324755';
  ctx.fillRect(x - 12, y - 38, 24, 16);
  ctx.fillStyle = '#f5c968';
  ctx.fillRect(x - 8, y - 34, 16, 8);
  ctx.fillStyle = '#783e40';
  ctx.beginPath();
  ctx.moveTo(x - 25, y - 38);
  ctx.lineTo(x, y - 54);
  ctx.lineTo(x + 25, y - 38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#71484a';
  ctx.fillRect(x - 4, y + 27, 8, 24);
  if (night) glowCircle(ctx, x, y - 30, 42, 'rgba(255,212,114,0.62)', 0.9);
  ctx.fillStyle = '#ffe4a0';
  ctx.fillRect(x - 5, y - 35, 10, 7);
}

function drawWater(ctx, S, t) {
  const deep = S.spot === 2;
  const g = ctx.createLinearGradient(0, SURFACE, 0, H);
  if (deep) {
    g.addColorStop(0, '#285968');
    g.addColorStop(0.35, '#173e54');
    g.addColorStop(1, '#091d35');
  } else {
    g.addColorStop(0, '#367e80');
    g.addColorStop(0.32, '#205d70');
    g.addColorStop(1, '#102e48');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, SURFACE, W, H - SURFACE);

  const light = ctx.createLinearGradient(660, SURFACE, 800, H);
  light.addColorStop(0, 'rgba(255,228,170,0.13)');
  light.addColorStop(1, 'rgba(255,228,170,0)');
  ctx.fillStyle = light;
  ctx.fillRect(430, SURFACE, 570, H - SURFACE);

  ctx.fillStyle = 'rgba(255,255,255,0.24)';
  ctx.fillRect(0, SURFACE - 2, W, 2);

  for (let row = 0; row < 11; row++) {
    const y = SURFACE + 14 + row * 24;
    const alpha = 0.13 - row * 0.008;
    ctx.strokeStyle = `rgba(${deep ? '148,205,197' : '199,232,202'},${alpha})`;
    ctx.lineWidth = row < 3 ? 2 : 1;
    ctx.beginPath();
    const offset = t * (0.45 + row * 0.09);
    for (let x = -30; x <= W + 20; x += 24) {
      const waveY = y + Math.sin((x + offset * 20) * 0.018 + row) * (2.2 + row * 0.18);
      if (x === -30) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();
  }

  for (let i = 0; i < 38; i++) {
    const x = (i * 173 + t * (8 + (i % 3) * 5)) % W;
    const y = SURFACE + 12 + ((i * 61) % 230);
    const alpha = 0.15 + 0.15 * (0.5 + 0.5 * Math.sin(t * 0.8 + i));
    ctx.fillStyle = `rgba(238,236,193,${alpha})`;
    ctx.fillRect(x, y, 2 + (i % 3), 1);
  }

  if (S.spot === 1) drawReeds(ctx, t);
  if (S.spot === 2) drawLanterns(ctx, t);
}

function drawReeds(ctx, t) {
  for (let i = 0; i < 13; i++) {
    const x = 1050 + i * 20;
    const height = 46 + (i % 4) * 15;
    ctx.strokeStyle = i % 2 ? '#66885f' : '#7c9562';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE + 2);
    ctx.quadraticCurveTo(x + Math.sin(t * 0.03 + i) * 8, SURFACE - height * 0.56, x + Math.sin(t * 0.03 + i) * 13, SURFACE - height);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#926e4e';
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(t * 0.03 + i) * 13, SURFACE - height - 3, 3, 10, -0.12, 0, TAU);
      ctx.fill();
    }
  }
}

function drawLanterns(ctx, t) {
  const positions = [[866, 410], [1074, 410], [1192, 410]];
  for (let i = 0; i < positions.length; i++) {
    const [x, y] = positions[i];
    const bob = Math.sin(t * 0.07 + i * 1.8) * 2;
    glowCircle(ctx, x, y + bob, 48, 'rgba(255,187,88,0.42)', 0.8);
    ctx.strokeStyle = '#7a5945';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 13 + bob);
    ctx.lineTo(x, y + 13 + bob);
    ctx.stroke();
    ctx.fillStyle = '#edb35e';
    roundedRect(ctx, x - 7, y - 9 + bob, 14, 17, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,249,208,0.85)';
    ctx.fillRect(x - 4, y - 5 + bob, 8, 9);
  }
}

function drawDock(ctx) {
  const wood = ctx.createLinearGradient(0, 356, 0, 466);
  wood.addColorStop(0, '#98714f');
  wood.addColorStop(0.42, '#765339');
  wood.addColorStop(1, '#493b34');
  ctx.fillStyle = wood;
  ctx.fillRect(0, 366, 302, 91);

  ctx.fillStyle = '#bd9063';
  ctx.fillRect(0, 360, 302, 13);
  ctx.fillStyle = '#d2a271';
  ctx.fillRect(0, 359, 302, 3);

  for (let i = 0; i < 8; i++) {
    const y = 378 + i * 10;
    ctx.strokeStyle = i % 2 ? 'rgba(49,39,32,0.35)' : 'rgba(234,193,139,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(300, y);
    ctx.stroke();
  }
  for (let x = 20; x < 300; x += 59) {
    ctx.fillStyle = '#46382f';
    ctx.beginPath();
    ctx.arc(x, 367, 2, 0, TAU);
    ctx.fill();
    ctx.fillRect(x - 3, 375, 6, 73);
  }

  for (const x of [31, 262]) {
    ctx.fillStyle = '#4c3d33';
    ctx.fillRect(x - 6, 441, 12, 67);
    ctx.fillStyle = '#735139';
    ctx.fillRect(x - 9, 441, 18, 8);
  }

  ctx.fillStyle = 'rgba(32,35,37,0.18)';
  ctx.fillRect(0, 457, 304, 15);
}

function rodTip(S) {
  const tension = clamp(S.hooked ? S.hooked.tension : 0, 0, 1);
  let x = mix(415, 455, tension);
  let y = mix(215, 285, tension);
  if (S.mode === 'aim' && S.charging) {
    const pull = clamp(S.power, 0, 1);
    x -= 38 * pull;
    y += 18 * pull;
  }
  return { x, y };
}

function drawFisherman(ctx, S, t) {
  const tension = S.hooked ? clamp(S.hooked.tension || 0, 0, 1) : 0;
  const sway = Math.sin(t * 0.045) * 2;
  ctx.save();
  ctx.translate(sway, 0);

  ctx.fillStyle = 'rgba(16,25,28,0.22)';
  ctx.beginPath();
  ctx.ellipse(239, 365, 24, 7, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#27343b';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(233, 330);
  ctx.lineTo(229, 359);
  ctx.moveTo(251, 330);
  ctx.lineTo(259, 359);
  ctx.stroke();

  ctx.strokeStyle = '#e2b77c';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(222, 358);
  ctx.lineTo(238, 358);
  ctx.moveTo(254, 358);
  ctx.lineTo(270, 358);
  ctx.stroke();

  ctx.fillStyle = '#4b7780';
  roundedRect(ctx, 221, 289, 42, 48, 13);
  ctx.fill();
  ctx.fillStyle = '#d49b68';
  ctx.beginPath();
  ctx.arc(243, 278, 16, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#263b50';
  ctx.beginPath();
  ctx.arc(243, 273, 16, Math.PI, TAU);
  ctx.lineTo(259, 277);
  ctx.quadraticCurveTo(244, 269, 228, 278);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c98556';
  ctx.fillRect(228, 274, 31, 4);

  ctx.strokeStyle = '#d49b68';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(225, 299);
  ctx.lineTo(237, 319);
  ctx.lineTo(274, 326);
  ctx.moveTo(257, 299);
  ctx.lineTo(274, 326);
  ctx.stroke();

  ctx.fillStyle = '#b47b52';
  ctx.beginPath();
  ctx.arc(275, 326, 5, 0, TAU);
  ctx.fill();

  const rodBase = { x: 274, y: 326 };
  const rodEnd = rodTip(S);
  const rodTension = clamp(S.hooked ? S.hooked.tension : 0, 0, 1);
  const rodCtrl = {
    x: (rodBase.x + rodEnd.x) / 2 + 8 * rodTension,
    y: (rodBase.y + rodEnd.y) / 2 + 28 * rodTension
  };
  const rodMid = {
    x: (rodBase.x + rodEnd.x) / 2 + (rodCtrl.x - (rodBase.x + rodEnd.x) / 2) / 2,
    y: (rodBase.y + rodEnd.y) / 2 + (rodCtrl.y - (rodBase.y + rodEnd.y) / 2) / 2
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(rodBase.x, rodBase.y);
  ctx.quadraticCurveTo(rodCtrl.x, rodCtrl.y, rodEnd.x, rodEnd.y);
  ctx.strokeStyle = '#241b16';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rodBase.x, rodBase.y);
  ctx.lineTo(rodMid.x, rodMid.y);
  ctx.strokeStyle = '#4a3020';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rodMid.x, rodMid.y);
  ctx.quadraticCurveTo(rodCtrl.x, rodCtrl.y, rodEnd.x, rodEnd.y);
  ctx.strokeStyle = '#4a3020';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rodBase.x, rodBase.y - 1);
  ctx.quadraticCurveTo(rodCtrl.x - 1, rodCtrl.y - 2, rodEnd.x, rodEnd.y);
  ctx.strokeStyle = '#c99a60';
  ctx.lineWidth = 2;
  ctx.stroke();

  for (const t of [0.28, 0.48, 0.68, 0.84]) {
    const u = 1 - t;
    const gx = u * u * rodBase.x + 2 * u * t * rodCtrl.x + t * t * rodEnd.x;
    const gy = u * u * rodBase.y + 2 * u * t * rodCtrl.y + t * t * rodEnd.y;
    const angle = Math.atan2(rodEnd.y - rodBase.y, rodEnd.x - rodBase.x);
    ctx.beginPath();
    ctx.ellipse(gx, gy, 4, 2, angle, 0, Math.PI * 2);
    ctx.strokeStyle = '#241b16';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(282, 331, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2920';
  ctx.fill();
  ctx.strokeStyle = '#c99a60';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

function getBobber(S, t) {
  const b = S.bobber || {};
  if (Number.isFinite(b.x) && Number.isFinite(b.y)) {
    return { x: b.x, y: b.y };
  }
  return { x: 490 + Math.sin(t * 0.5) * 12, y: SURFACE - 6 };
}

function drawUnderwaterFish(ctx, S, t) {
  const fish = Array.isArray(S.fish) ? S.fish : [];
  for (const f of fish) {
    if (!f || !f.sp) continue;
    const x = Number(f.x) || 0;
    const y = Number(f.y) || SURFACE + 90;
    if (y < SURFACE - 7 || y > H + 25) continue;
    let alpha = 0.42;
    if (S.spot === 2) alpha = 0.34;
    if (f.state === 'approach') alpha = 0.7;
    ctx.save();
    ctx.globalAlpha = alpha;
    drawFishShape(ctx, f.sp, x, y, (f.size || 1) * 0.72, f.dir || 1, (f.phase || 0) + t * 0.07);
    ctx.restore();
  }

  const hooked = S.hooked;
  if (hooked && hooked.sp && (S.mode === 'reel' || S.mode === 'caught')) {
    const pos = Number.isFinite(hooked.x) ? { x: hooked.x, y: hooked.y || SURFACE + 65 } : getBobber(S, t);
    const kick = Math.sin(t * 0.35) * (hooked.tension > 0.65 ? 5 : 2);
    ctx.save();
    ctx.globalAlpha = 0.95;
    drawFishShape(ctx, hooked.sp, pos.x, pos.y + kick, 1.2, hooked.dir || -1, t * 0.15);
    ctx.restore();
  }
}

function drawDockPlants(ctx, S, t) {
  if (S.spot !== 1) return;
  for (let i = 0; i < 8; i++) {
    const x = 316 + i * 20;
    ctx.strokeStyle = 'rgba(107,145,95,0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE + 14);
    ctx.quadraticCurveTo(x + Math.sin(t * 0.03 + i) * 5, SURFACE - 8, x + Math.sin(t * 0.03 + i) * 7, SURFACE - 45 - (i % 3) * 10);
    ctx.stroke();
  }
}

function drawFishingLine(ctx, S, t) {
  if (!['cast', 'wait', 'bite', 'reel', 'caught'].includes(S.mode)) return;
  const tip = rodTip(S);
  const bobber = getBobber(S, t);
  let end = bobber;
  if ((S.mode === 'reel' || S.mode === 'caught') && S.hooked && Number.isFinite(S.hooked.x)) {
    end = { x: S.hooked.x, y: S.hooked.y || SURFACE + 70 };
  }
  const tension = S.hooked ? clamp(S.hooked.tension || 0, 0, 1) : 0;
  const sag = S.mode === 'reel' ? mix(49, 8, tension) : 35;
  ctx.save();
  ctx.strokeStyle = 'rgba(22,30,35,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + end.x) * 0.5, (tip.y + end.y) * 0.5 + sag, end.x, end.y);
  ctx.stroke();

  ctx.strokeStyle = S.mode === 'reel' ? 'rgba(255,237,189,0.92)' : 'rgba(242,235,211,0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + end.x) * 0.5, (tip.y + end.y) * 0.5 + sag, end.x, end.y);
  ctx.stroke();
  ctx.restore();
}

function drawBobber(ctx, S, t) {
  if (!S.bobber || !S.bobber.active) return;
  const b = getBobber(S, t);
  const nibble = S.mode === 'wait' ? Math.sin(t * 0.12) * 1.7 : 0;
  const dip = S.mode === 'bite' ? 5 + Math.sin(t * 0.45) * 3 : 0;
  const y = b.y + nibble + dip;
  ctx.save();
  ctx.shadowColor = 'rgba(255,241,187,0.7)';
  ctx.shadowBlur = 9;
  ctx.fillStyle = '#f8f1da';
  ctx.beginPath();
  ctx.ellipse(b.x, y + 3, 6, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e75d51';
  ctx.beginPath();
  ctx.ellipse(b.x, y - 3, 6, 6, 0, Math.PI, TAU);
  ctx.fill();
  ctx.restore();

  if (S.mode === 'bite') {
    const pulse = 1 + Math.sin(t * 0.35) * 0.09;
    ctx.save();
    ctx.translate(b.x, y - 44);
    ctx.scale(pulse, pulse);
    glowCircle(ctx, 0, 0, 32, 'rgba(255,83,66,0.45)', 0.9);
    text(ctx, '!', 0, 0, 40, '#ff675a', 'center', 900, true);
    ctx.restore();
  }
}

function drawEffects(ctx, S, t) {
  if (Array.isArray(S.ripples)) {
    for (const r of S.ripples) {
      const alpha = clamp(r.alpha ?? 0.4, 0, 1);
      const radius = Math.max(1, r.r || 12);
      ctx.strokeStyle = `rgba(222,242,216,${alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(r.x || 0, r.y || SURFACE, radius, radius * 0.24, 0, 0, TAU);
      ctx.stroke();
    }
  }
  if (Array.isArray(S.particles)) {
    for (const p of S.particles) {
      const life = p.maxLife ? clamp((p.life || 0) / p.maxLife, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = life;
      if (p.color && String(p.color).includes('rgba')) ctx.fillStyle = p.color;
      else ctx.fillStyle = p.color || '#f6dfa0';
      ctx.beginPath();
      ctx.arc(p.x || 0, p.y || 0, Math.max(0.6, p.size || 2) * (0.55 + life * 0.45), 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawHUD(ctx, S, t) {
  panel(ctx, 24, 18, 1232, 56, 15, 'rgba(10,24,39,0.78)', 'rgba(255,255,255,0.12)');

  ctx.save();
  const barX = 392;
  const barY = 43;
  const barW = 360;
  const barH = 8;
  roundedRect(ctx, barX, barY, barW, barH, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fill();
  roundedRect(ctx, barX, barY, barW * clamp(1 - (S.dayT || 0), 0, 1), barH, 5);
  const timerGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  timerGrad.addColorStop(0, '#ffd480');
  timerGrad.addColorStop(1, '#ee916a');
  ctx.fillStyle = timerGrad;
  ctx.fill();
  ctx.restore();

  const secLeft = Math.max(0, Math.ceil((1 - (S.dayT || 0)) * 180));
  const mins = Math.floor(secLeft / 60);
  const secs = String(secLeft % 60).padStart(2, '0');
  text(ctx, 'LANTERN COVE', 48, 45, 17, '#f4dfb7', 'left', 800);
  text(ctx, 'DAY', 350, 45, 11, '#aabdc1', 'right', 700);
  text(ctx, `${mins}:${secs}`, 770, 45, 14, '#f6e9c9', 'left', 700);

  glowCircle(ctx, 1024, 46, 22, 'rgba(255,191,91,0.25)', 1);
  text(ctx, '◉', 1024, 45, 19, '#f4c76e', 'center', 700);
  text(ctx, Number(S.coins || 0).toLocaleString(), 1044, 45, 17, '#f6e4bb', 'left', 700);

  const caughtCount = Array.isArray(S.caught) ? S.caught.length : 0;
  text(ctx, '✦', 1148, 45, 17, '#d9c884', 'center', 700);
  text(ctx, String(caughtCount), 1167, 45, 16, '#e6e1ce', 'left', 700);

  const tabs = SPOTS || [];
  tabs.forEach((spot, i) => {
    const x = 25 + i * 150;
    const selected = S.spot === i;
    roundedRect(ctx, x, 84, 140, 31, 9);
    ctx.fillStyle = selected ? 'rgba(244,197,121,0.94)' : 'rgba(12,31,47,0.68)';
    ctx.fill();
    ctx.strokeStyle = selected ? 'rgba(255,246,215,0.55)' : 'rgba(255,255,255,0.11)';
    ctx.stroke();
    text(ctx, spot.name, x + 70, 99, 12, selected ? '#293b40' : '#dae1d6', 'center', 700);
  });

  const spotLabel = tabs[S.spot]?.name || 'Lantern Cove';
  text(ctx, spotLabel, 1252, 99, 12, '#d4dcd2', 'right', 600);
}

function drawAim(ctx, S, t) {
  if (S.mode !== 'aim') return;
  const x = clamp(Number.isFinite(S.aimX) ? S.aimX : 580, 320, 1225);
  const y = clamp(Number.isFinite(S.aimY) ? S.aimY : SURFACE + 25, SURFACE + 10, 660);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,239,190,0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, TAU);
  ctx.moveTo(x - 27, y);
  ctx.lineTo(x - 9, y);
  ctx.moveTo(x + 9, y);
  ctx.lineTo(x + 27, y);
  ctx.moveTo(x, y - 27);
  ctx.lineTo(x, y - 9);
  ctx.moveTo(x, y + 9);
  ctx.lineTo(x, y + 27);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff0be';
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, TAU);
  ctx.fill();

  if (S.charging) {
    const power = clamp(S.power || 0, 0, 1);
    const meterX = 326;
    const meterY = 255;
    panel(ctx, meterX, meterY, 38, 150, 12, 'rgba(14,27,38,0.74)', 'rgba(255,255,255,0.2)');
    text(ctx, 'CAST', meterX + 19, meterY - 15, 11, '#f1dfba', 'center', 700);
    roundedRect(ctx, meterX + 11, meterY + 12, 16, 124, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    const h = 118 * power;
    roundedRect(ctx, meterX + 13, meterY + 134 - h, 12, h, 6);
    const g = ctx.createLinearGradient(0, meterY + 134, 0, meterY + 16);
    g.addColorStop(0, '#8fcb8b');
    g.addColorStop(0.7, '#efce75');
    g.addColorStop(1, '#ec8666');
    ctx.fillStyle = g;
    ctx.fill();
    text(ctx, `${Math.round(power * 100)}%`, meterX + 19, meterY + 162, 12, '#f3e5c5', 'center', 700);
  }
  ctx.restore();
}

function drawTensionMeter(ctx, S) {
  if (S.mode !== 'reel' || !S.hooked) return;
  const x = 429;
  const y = 650;
  const w = 422;
  const tension = clamp(S.hooked.tension || 0, 0, 1);
  const dist = clamp(S.hooked.dist ?? 0.5, 0, 1);
  text(ctx, 'LINE TENSION', x, y - 27, 12, '#e5e2d3', 'left', 800);
  text(ctx, 'DISTANCE', x + w, y - 27, 12, '#e5e2d3', 'right', 800);

  roundedRect(ctx, x, y - 12, w, 18, 9);
  ctx.fillStyle = 'rgba(14,29,41,0.9)';
  ctx.fill();
  roundedRect(ctx, x + 3, y - 9, w * 0.42, 12, 6);
  ctx.fillStyle = '#66ad75';
  ctx.fill();
  roundedRect(ctx, x + w * 0.42, y - 9, w * 0.3, 12, 6);
  ctx.fillStyle = '#e3bc5f';
  ctx.fill();
  roundedRect(ctx, x + w * 0.72, y - 9, w * 0.27, 12, 6);
  ctx.fillStyle = '#da675c';
  ctx.fill();
  ctx.strokeStyle = '#fff6da';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 4 + (w - 8) * tension, y - 16);
  ctx.lineTo(x + 4 + (w - 8) * tension, y + 10);
  ctx.stroke();

  const dx = x + w * (1 - dist);
  roundedRect(ctx, x, y + 15, w, 8, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fill();
  roundedRect(ctx, x, y + 15, Math.max(4, w - (w * dist)), 8, 4);
  ctx.fillStyle = '#77c0b2';
  ctx.fill();

  text(ctx, 'REEL', x, y + 38, 11, '#9ed5a3', 'left', 700);
  text(ctx, 'LET IT RUN', x + w / 2, y + 38, 11, '#edd487', 'center', 700);
  text(ctx, 'SNAP!', x + w, y + 38, 11, '#f08d79', 'right', 700);
}

function rarityLabel(rarity) {
  const n = clamp(Number(rarity) || 1, 1, 5);
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

function drawCatchCard(ctx, S, t) {
  const card = S.catchCard;
  if (!card) return;
  const sp = getSpecies(card.sp) || { name: card.name || 'A fine catch', color: '#d3a94f', belly: '#f5e9c6', pattern: 'glow', rarity: card.rarity || 1, desc: '' };
  const progress = clamp(card.t == null ? 1 : card.t, 0, 1);
  const y = mix(770, 130, Math.min(1, progress * 1.8));
  panel(ctx, 410, y, 460, 464, 22, 'rgba(14,28,43,0.95)', 'rgba(255,235,191,0.38)');
  ctx.save();
  ctx.shadowColor = 'rgba(245,193,100,0.45)';
  ctx.shadowBlur = 28;
  roundedRect(ctx, 420, y + 10, 440, 444, 17);
  ctx.strokeStyle = 'rgba(255,220,145,0.15)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  text(ctx, 'A CATCH FROM THE COVE', 640, y + 36, 12, '#c4d0c7', 'center', 800);
  glowCircle(ctx, 640, y + 147, 100, 'rgba(248,202,119,0.22)', 1);
  drawFishShape(ctx, sp, 640, y + 145, 2.15, 1, t * 0.12);
  text(ctx, sp.name || card.name || 'Mystery fish', 640, y + 250, 28, '#fff1d1', 'center', 800);
  text(ctx, rarityLabel(card.rarity || sp.rarity), 640, y + 286, 22, '#f1c86f', 'center', 700);
  text(ctx, `${Number(card.kg || 0).toFixed(2)} kg`, 640, y + 330, 18, '#dbe4d9', 'center', 600);
  text(ctx, `+${Number(card.price || 0)} coins`, 640, y + 365, 20, '#f3d07d', 'center', 800);
  text(ctx, 'Click or press Space to continue', 640, y + 422, 13, '#aebfbd', 'center', 500);
}

function drawTitle(ctx, S, t) {
  ctx.fillStyle = 'rgba(7,17,29,0.34)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 318, 119, 644, 460, 26, 'rgba(9,25,40,0.68)', 'rgba(255,239,197,0.22)');
  glowCircle(ctx, 640, 232, 210, 'rgba(244,182,105,0.22)', 0.9);

  text(ctx, '✦', 640, 173, 23, '#f4cf83', 'center', 700);
  text(ctx, 'LANTERN COVE', 640, 228, 48, '#fff0ca', 'center', 900, true);
  text(ctx, 'A quiet place. A patient line. A story in every catch.', 640, 273, 17, '#d9ded2', 'center', 500);

  const startPulse = 0.5 + Math.sin(t * 0.08) * 0.05;
  roundedRect(ctx, 496, 318, 288, 58, 15);
  ctx.fillStyle = `rgba(233,184,107,${startPulse})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,208,0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'CLICK OR PRESS ENTER TO BEGIN', 640, 347, 15, '#283b43', 'center', 900);

  text(ctx, '1 / 2 / 3  Choose a spot', 640, 419, 15, '#e2e5d8', 'center', 600);
  text(ctx, 'Hold mouse or Space to cast  ·  Click or Space to hook', 640, 449, 14, '#becdc8', 'center', 500);
  text(ctx, 'Hold to reel, release to let the fish run', 640, 476, 14, '#becdc8', 'center', 500);
  text(ctx, 'S  Shop     L  Catch log     H  Help     M  Sound', 640, 519, 14, '#e8cf9d', 'center', 700);
  text(ctx, 'Three minutes until dusk', 640, 552, 12, '#94aaa9', 'center', 500);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,12,22,0.58)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 112, 600, 496, 22, 'rgba(12,29,44,0.96)', 'rgba(244,215,157,0.34)');
  text(ctx, 'HOW TO FISH', 640, 158, 27, '#fff0ce', 'center', 850);
  const lines = [
    ['CAST', 'Move your aim over the water. Hold mouse or Space to charge, then release.'],
    ['WAIT', 'Fish approach the bobber. A small dip means a nibble; the red ! means bite.'],
    ['HOOK', 'Click or press Space while the bite is on. An early hook scares fish away.'],
    ['REEL', 'Hold mouse or Space to reel in. Ease off when tension reaches the red zone.'],
    ['UPGRADES', 'Visit the shop between casts to improve rod distance, bait luck, and line strength.'],
    ['SPOTS', 'Choose the dock, reed bay, or lantern deep to find different fish.']
  ];
  let y = 209;
  for (const [head, body] of lines) {
    text(ctx, head, 390, y, 13, '#efc97a', 'left', 850);
    wrapText(ctx, body, 490, y - 9, 390, 18, 14, '#d4ded7');
    y += 54;
  }
  text(ctx, 'Press H or Escape to close', 640, 566, 13, '#aabbb8', 'center', 600);
}

function drawShop(ctx, S) {
  ctx.fillStyle = 'rgba(3,12,22,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 260, 120, 760, 480, 22, 'rgba(12,29,44,0.97)', 'rgba(244,215,157,0.34)');
  text(ctx, 'COVE OUTFITTERS', 640, 157, 26, '#fff0ce', 'center', 850);
  text(ctx, `Coins  ◉ ${Number(S.coins || 0).toLocaleString()}`, 640, 190, 15, '#f3cf83', 'center', 700);

  for (const row of SHOP_ROWS) {
    const tiers = UPGRADES[row.gear] || [];
    const idx = Number((S.gear && S.gear[row.gear]) || 0);
    const title = row.gear.charAt(0).toUpperCase() + row.gear.slice(1);
    panel(ctx, row.x, row.y - 46, row.w, 44, 10, 'rgba(34,54,64,0.9)', 'rgba(255,255,255,0.13)');
    text(ctx, title, row.x + row.w / 2, row.y - 24, 17, '#f4dfb2', 'center', 800);

    for (let i = 0; i < 4; i++) {
      const tier = tiers[i] || {};
      const y = row.y + i * 61;
      const owned = i <= idx;
      const next = i === idx + 1;
      const afford = Number(S.coins || 0) >= Number(tier.cost || 0);
      const fill = owned ? 'rgba(69,105,84,0.52)' : next && afford ? 'rgba(126,96,53,0.46)' : 'rgba(255,255,255,0.045)';
      panel(ctx, row.x, y, row.w, 53, 9, fill, owned ? 'rgba(145,212,150,0.2)' : 'rgba(255,255,255,0.09)');
      const tierName = tier.name || `${title} ${i}`;
      text(ctx, tierName, row.x + 12, y + 15, 13, owned ? '#d1e6c8' : '#e3e5d8', 'left', 700);
      const stat = row.gear === 'rod'
        ? `Power ${tier.power ?? 1}`
        : row.gear === 'bait'
          ? `Luck ${tier.luck ?? 0}`
          : `Strength ${tier.strength ?? 1}`;
      text(ctx, stat, row.x + 12, y + 37, 11, '#aebfba', 'left', 500);
      let price = i === 0 ? 'STARTER' : `${Number(tier.cost || 0)} ◉`;
      let priceColor = owned ? '#8fc893' : afford ? '#f0cd81' : '#d18b7b';
      if (owned) price = 'OWNED';
      text(ctx, price, row.x + row.w - 11, y + 27, 11, priceColor, 'right', 800);
      if (next) {
        ctx.strokeStyle = 'rgba(255,219,143,0.55)';
        ctx.lineWidth = 1.5;
        roundedRect(ctx, row.x + 1, y + 1, row.w - 2, 51, 8);
        ctx.stroke();
      }
    }
  }

  text(ctx, 'Click a highlighted upgrade to buy  ·  S or Escape to return', 640, 574, 13, '#acbdb7', 'center', 500);
}

function drawLog(ctx, S) {
  ctx.fillStyle = 'rgba(3,12,22,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 310, 94, 660, 532, 22, 'rgba(12,29,44,0.97)', 'rgba(244,215,157,0.34)');
  text(ctx, 'CATCH LOG', 640, 132, 26, '#fff0ce', 'center', 850);
  const entries = Array.isArray(S.caught) ? S.caught : [];
  const total = Number(S.totalEarned || 0);
  text(ctx, `${entries.length} catches  ·  ${total.toLocaleString()} coins earned`, 640, 164, 14, '#d0d9d0', 'center', 600);
  if (!entries.length) {
    text(ctx, 'The water is waiting for your first story.', 640, 352, 16, '#aebfba', 'center', 500);
  } else {
    const start = Math.max(0, entries.length - 9);
    const visible = entries.slice(start).reverse();
    visible.forEach((entry, i) => {
      const y = 203 + i * 39;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.055)';
      roundedRect(ctx, 352, y - 14, 576, 31, 7);
      ctx.fill();
      const sp = getSpecies(entry.sp || entry.name);
      if (sp) {
        glowCircle(ctx, 380, y, 16, `${fishColor(sp)}66`, 0.8);
        drawFishShape(ctx, sp, 381, y, 0.45, 1, 0);
      } else {
        text(ctx, '✦', 380, y, 15, '#eacb7b', 'center', 700);
      }
      const name = entry.name || sp?.name || 'Mystery fish';
      text(ctx, name, 412, y, 14, '#e5e6da', 'left', 700);
      text(ctx, `${Number(entry.kg || 0).toFixed(2)} kg`, 735, y, 13, '#b9c8bf', 'right', 500);
      text(ctx, `${Number(entry.price || 0)} ◉`, 901, y, 13, '#f0cd81', 'right', 700);
    });
  }
  text(ctx, 'Press L or Escape to return', 640, 592, 13, '#acbdb7', 'center', 500);
}

function drawDayEnd(ctx, S) {
  ctx.fillStyle = 'rgba(3,12,22,0.64)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 360, 138, 560, 444, 22, 'rgba(12,29,44,0.97)', 'rgba(244,215,157,0.38)');
  text(ctx, 'THE LAST LIGHT', 640, 182, 13, '#efcc83', 'center', 800);
  text(ctx, 'A day by the water', 640, 221, 31, '#fff0ce', 'center', 850);
  const entries = Array.isArray(S.caught) ? S.caught : [];
  const earned = entries.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  text(ctx, `${entries.length} catches`, 640, 289, 22, '#dce7db', 'center', 700);
  text(ctx, `${earned.toLocaleString()} coins earned today`, 640, 326, 17, '#f0ce82', 'center', 700);

  const best = entries.reduce((a, b) => Number(b.price || 0) > Number(a?.price || 0) ? b : a, null);
  if (best) {
    const sp = getSpecies(best.sp || best.name);
    if (sp) drawFishShape(ctx, sp, 640, 402, 1.2, 1, 0);
    text(ctx, `Best catch  ·  ${best.name || sp?.name || 'Mystery fish'}  ·  ${Number(best.kg || 0).toFixed(2)} kg`, 640, 441, 14, '#e2e3d5', 'center', 600);
    text(ctx, `Worth ${Number(best.price || 0)} coins`, 640, 466, 13, '#f0ce82', 'center', 600);
  } else {
    text(ctx, 'The cove keeps its secrets for another day.', 640, 418, 15, '#d4ded7', 'center', 500);
  }

  roundedRect(ctx, 462, 508, 356, 48, 12);
  ctx.fillStyle = 'rgba(233,184,107,0.9)';
  ctx.fill();
  text(ctx, 'START THE NEXT DAY', 640, 532, 14, '#293b40', 'center', 900);
}

function drawToast(ctx, S, t) {
  if (!S.message || !(S.messageT > 0)) return;
  const alpha = clamp(S.messageT > 0.25 ? 1 : S.messageT / 0.25, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  panel(ctx, 430, 128, 420, 42, 12, 'rgba(13,28,42,0.86)', 'rgba(255,255,255,0.12)');
  text(ctx, S.message, 640, 149, 14, '#f2e4c3', 'center', 600, true);
  ctx.restore();
}

export function drawScene(ctx, S, t) {
  if (!ctx || !S) return;
  const time = Number.isFinite(t) ? t : 0;
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  drawSky(ctx, S, time);
  drawHills(ctx, S, time);
  drawWater(ctx, S, time);
  drawDockPlants(ctx, S, time);
  drawUnderwaterFish(ctx, S, time);
  drawDock(ctx);
  drawFisherman(ctx, S, time);
  drawFishingLine(ctx, S, time);
  drawBobber(ctx, S, time);
  drawEffects(ctx, S, time);

  if (S.mode !== 'title') {
    drawHUD(ctx, S, time);
    drawAim(ctx, S, time);
    drawTensionMeter(ctx, S);
  }

  if (S.mode === 'title') drawTitle(ctx, S, time);
  if (S.mode === 'shop') drawShop(ctx, S);
  if (S.mode === 'log') drawLog(ctx, S);
  if (S.mode === 'help') drawHelp(ctx);
  if (S.mode === 'dayend') drawDayEnd(ctx, S);
  if (S.catchCard || S.mode === 'caught') drawCatchCard(ctx, S, time);
  drawToast(ctx, S, time);

  ctx.restore();
}
