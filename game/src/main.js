import { SPECIES, UPGRADES, SPOTS, DAY_LENGTH_SEC } from './config.js';
import { sfx } from './audio.js';
import { drawScene, SHOP_ROWS } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const VW = 1280;
const VH = 720;
const WATER_Y = 430;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, n) => a + (b - a) * n;

const S = {
  mode: 'title',
  prevMode: 'title',
  w: VW,
  h: VH,
  mouse: { x: 640, y: 520, down: false },
  power: 0,
  powerDir: 1,
  castT: 0,
  bobber: { x: 0, y: 0, active: false },
  fish: [],
  hooked: null,
  biteTimer: 0,
  coins: 0,
  caught: [],
  totalEarned: 0,
  dayT: 0,
  spot: 0,
  gear: { rod: 0, bait: 0, line: 0 },
  particles: [],
  ripples: [],
  message: '',
  messageT: 0,
  catchCard: null,
  keys: {},
  seedRand: 1,
  charging: false,
  aimX: 900,
  aimY: 520,
  muted: false,
  day: 1,
  bestCatch: null
};

window.__game = S;

let pixelRatio = 1;
let scale = 1;
let offsetX = 0;
let offsetY = 0;
let frameTime = 0;
let shotMode = null;
let shotSeed = 1;
let shotClock = 0;
let waitTimer = 0;
let nibbleCount = 0;
let nibbleTimer = 0;
let biteWindow = 0;
let fishApproach = -1;
let surgeTimer = 0;
let surgeLeft = 0;
let fightPulse = 0;
let spaceHeld = false;
let justStarted = false;
let ambienceStarted = false;

function resize() {
  const rect = canvas.getBoundingClientRect();
  pixelRatio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  canvas.width = Math.max(1, Math.round(rect.width * pixelRatio));
  canvas.height = Math.max(1, Math.round(rect.height * pixelRatio));
  scale = Math.min(canvas.width / VW, canvas.height / VH);
  offsetX = (canvas.width - VW * scale) / 2;
  offsetY = (canvas.height - VH * scale) / 2;
}

window.addEventListener('resize', resize);
resize();

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * pixelRatio;
  const py = (event.clientY - rect.top) * pixelRatio;
  return {
    x: clamp((px - offsetX) / scale, 0, VW),
    y: clamp((py - offsetY) / scale, 0, VH)
  };
}

function rand() {
  let x = S.seedRand >>> 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  S.seedRand = x >>> 0 || 1;
  return S.seedRand / 4294967296;
}

function randomRange(min, max) {
  return min + rand() * (max - min);
}

function setSeed(seed) {
  S.seedRand = (Number(seed) >>> 0) || 1;
}

function safeSound(name, ...args) {
  if (S.muted || !sfx || typeof sfx[name] !== 'function') return;
  try {
    sfx[name](...args);
  } catch (_) {
    // Audio is optional and browser audio permissions vary.
  }
}

function unlockAudio() {
  if (S.muted) return;
  try {
    if (sfx && typeof sfx.unlock === 'function') sfx.unlock();
    if (!ambienceStarted && sfx && typeof sfx.startAmbience === 'function') {
      sfx.startAmbience();
      ambienceStarted = true;
    }
  } catch (_) {
    // The game remains playable when audio is unavailable.
  }
}

function currentSpot() {
  return SPOTS[S.spot] || SPOTS[0] || { deepBias: 0.5 };
}

function setMessage(text, duration = 1.8) {
  S.message = text;
  S.messageT = duration;
}

function makeParticle(x, y, color, type = 'splash', count = 1) {
  for (let i = 0; i < count; i++) {
    S.particles.push({
      x,
      y,
      vx: randomRange(-95, 95),
      vy: randomRange(-145, -25),
      life: randomRange(0.35, 0.85),
      maxLife: 0.85,
      size: randomRange(2, type === 'sparkle' ? 6 : 4),
      color,
      type
    });
  }
}

function addRipple(x, y, strength = 1) {
  S.ripples.push({ x, y, r: 3, life: 0.8, strength });
}

function makeFish(sp, x, y, options = {}) {
  const size = options.size || randomRange(0.72, 1.22);
  return {
    sp,
    x,
    y,
    vx: options.vx ?? randomRange(16, 43),
    dir: options.dir ?? (rand() < 0.5 ? -1 : 1),
    size,
    phase: options.phase ?? randomRange(0, Math.PI * 2),
    state: options.state || 'swim'
  };
}

function fillAmbientFish(count = 7) {
  S.fish = [];
  for (let i = 0; i < count; i++) {
    const sp = SPECIES[Math.floor(rand() * SPECIES.length)];
    S.fish.push(makeFish(
      sp,
      randomRange(390, 1210),
      randomRange(476, 664),
      { state: 'swim' }
    ));
  }
}

function beginDay() {
  S.mode = 'aim';
  S.prevMode = 'aim';
  S.dayT = 0;
  S.bobber.active = false;
  S.hooked = null;
  S.catchCard = null;
  S.power = 0;
  S.charging = false;
  S.caught = [];
  S.fish = [];
  fillAmbientFish();
  waitTimer = randomRange(2.4, 5.2);
  nibbleCount = 0;
  S.message = `Day ${S.day} · ${currentSpot().name || 'Lantern Cove'}`;
  S.messageT = 2.4;
}

function startGame() {
  unlockAudio();
  beginDay();
}

function openOverlay(mode) {
  if (['shop', 'log', 'help'].includes(S.mode)) return;
  S.prevMode = S.mode;
  S.mode = mode;
  S.charging = false;
  S.mouse.down = false;
  spaceHeld = false;
  safeSound('ui');
}

function closeOverlay() {
  S.mode = S.prevMode || 'aim';
  S.prevMode = 'aim';
  safeSound('ui');
}

function weightedSpecies(depth) {
  const baitLuck = (UPGRADES.bait[S.gear.bait] || {}).luck || 0;
  const deepBias = currentSpot().deepBias ?? 0.5;
  const candidates = SPECIES.map((sp) => {
    const rarity = Math.max(1, Number(sp.rarity) || 1);
    const speciesDepth = sp.depth || 'mid';
    const desired = depth + deepBias * 0.32;
    const depthValue = speciesDepth === 'shallow' ? 0.15 : speciesDepth === 'mid' ? 0.5 : 0.9;
    const match = Math.max(0.13, 1 - Math.abs(desired - depthValue) * 1.2);
    const base = 1 / Math.pow(rarity, 2.3);
    const rarityBoost = 1 + baitLuck * Math.max(0, rarity - 1) * 0.065;
    return { sp, weight: base * match * rarityBoost };
  });
  let total = candidates.reduce((sum, item) => sum + item.weight, 0);
  let roll = rand() * total;
  for (const item of candidates) {
    roll -= item.weight;
    if (roll <= 0) return item.sp;
  }
  return candidates[candidates.length - 1].sp;
}

function castLine() {
  if (S.mode !== 'aim') return;
  unlockAudio();
  safeSound('cast');
  const power = clamp(S.power, 0, 1);
  const reach = (UPGRADES.rod[S.gear.rod] || {}).power || 0;
  const reachBonus = clamp(Number(reach) * 0.12, 0, 0.24);
  const fraction = clamp((0.35 + 0.65 * power) * (1 + reachBonus), 0.35, 1);
  const x = lerp(320, S.aimX, fraction);
  const y = lerp(WATER_Y + 12, S.aimY, fraction);
  S.bobber = { x: 320, y: WATER_Y - 18, active: true };
  S.castT = 0;
  S.aimX = x;
  S.aimY = y;
  S.mode = 'cast';
  S.charging = false;
  S.mouse.down = false;
  spaceHeld = false;
}

function landCast() {
  S.bobber.x = S.aimX;
  S.bobber.y = S.aimY;
  addRipple(S.bobber.x, S.bobber.y, 1.5);
  makeParticle(S.bobber.x, S.bobber.y, '#c9f5f0', 'splash', 9);
  safeSound('splash');
  S.mode = 'wait';
  waitTimer = randomRange(3.2, 7.2) * (1 - clamp(((UPGRADES.bait[S.gear.bait] || {}).luck || 0) * 0.025, 0, 0.25));
  nibbleCount = 0;
  nibbleTimer = 0;
  fishApproach = -1;
  S.bobber.active = true;
}

function startNibble() {
  if (S.mode !== 'wait') return;
  nibbleCount++;
  nibbleTimer = 0.35;
  S.bobber.y += 3;
  addRipple(S.bobber.x, S.bobber.y, 0.45);
  if (nibbleCount >= 2) {
    S.mode = 'bite';
    biteWindow = 0.92;
    S.biteTimer = biteWindow;
    S.bobber.y += 8;
    makeParticle(S.bobber.x, WATER_Y - 2, '#fff1a3', 'splash', 8);
    safeSound('bite');
  }
}

function hookFish() {
  if (S.mode !== 'bite') return;
  const depth = clamp((S.bobber.y - WATER_Y) / 250 + 0.4, 0, 1);
  const sp = weightedSpecies(depth);
  const kg = Math.round(randomRange(sp.minKg, sp.maxKg) * 100) / 100;
  const strength = Number(sp.strength) || 1;
  S.hooked = {
    sp,
    kg,
    dist: 0.88,
    tension: 0.22,
    stamina: clamp(0.55 + strength * 0.08, 0.35, 1),
    surge: false
  };
  fishApproach = -1;
  S.mode = 'reel';
  S.bobber.y = WATER_Y - 1;
  surgeTimer = randomRange(1.4, 2.8);
  surgeLeft = 0;
  fightPulse = 0;
  safeSound('hook');
  setMessage(`${sp.name} is on the line!`, 1.8);
}

function loseBite() {
  S.mode = 'wait';
  S.bobber.y = S.aimY;
  waitTimer = randomRange(2.2, 4.6);
  nibbleCount = 0;
  fishApproach = -1;
  makeParticle(S.bobber.x, WATER_Y - 3, '#d2f3ec', 'splash', 5);
  setMessage('It slipped away…', 1.4);
}

function snapLine() {
  if (!S.hooked) return;
  makeParticle(S.bobber.x, WATER_Y - 2, '#efffff', 'splash', 14);
  addRipple(S.bobber.x, WATER_Y, 1.2);
  safeSound('snap');
  S.hooked = null;
  S.bobber.y = S.aimY;
  S.mode = 'wait';
  waitTimer = randomRange(3, 5);
  nibbleCount = 0;
  setMessage('The line snapped!', 2);
}

function landFish() {
  const caught = S.hooked;
  if (!caught) return;
  const price = Math.max(1, Math.round((Number(caught.sp.price) || 0) * caught.kg));
  const entry = {
    name: caught.sp.name,
    kg: caught.kg,
    price,
    rarity: caught.sp.rarity,
    sp: caught.sp
  };
  S.caught.push(entry);
  S.coins += price;
  S.totalEarned += price;
  if (!S.bestCatch || entry.price > S.bestCatch.price) S.bestCatch = entry;
  S.catchCard = { sp: caught.sp, kg: caught.kg, price, rarity: caught.sp.rarity, t: 0 };
  S.mode = 'caught';
  S.bobber.y = WATER_Y - 18;
  makeParticle(S.bobber.x, WATER_Y - 10, caught.sp.color || '#ffd879', 'sparkle', 22);
  makeParticle(320, 270, '#ffd66e', 'coin', 9);
  safeSound('catchJingle', caught.sp.rarity);
}

function advanceAfterCatch() {
  S.catchCard = null;
  S.hooked = null;
  S.bobber.active = false;
  S.mode = 'aim';
  S.power = 0;
  S.charging = false;
  S.mouse.down = false;
  spaceHeld = false;
  waitTimer = randomRange(3, 5);
  fillAmbientFish();
}

function endDay() {
  S.mode = 'dayend';
  S.prevMode = 'dayend';
  S.dayT = 1;
  S.charging = false;
  S.mouse.down = false;
  spaceHeld = false;
  safeSound('ui');
}

function nextDay() {
  S.day++;
  beginDay();
}

function updateFish(dt) {
  const hookedIndex = fishApproach;
  S.fish.forEach((fish, index) => {
    fish.phase += dt * (1.2 + fish.vx * 0.012);
    if (fish.state === 'approach' && index === hookedIndex) {
      fish.x = lerp(fish.x, S.bobber.x - 18, Math.min(1, dt * 1.6));
      fish.y = lerp(fish.y, S.bobber.y + 44, Math.min(1, dt * 1.3));
      return;
    }
    fish.x += fish.vx * fish.dir * dt;
    fish.y += Math.sin(fish.phase) * 8 * dt;
    if (fish.x < 360) {
      fish.x = 360;
      fish.dir = 1;
    } else if (fish.x > 1240) {
      fish.x = 1240;
      fish.dir = -1;
    }
    fish.y = clamp(fish.y, 466, 681);
  });
}

function updateEffects(dt) {
  S.particles = S.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.type === 'coin' ? -4 : 190) * dt;
    return p.life > 0;
  });
  S.ripples = S.ripples.filter((r) => {
    r.life -= dt;
    r.r += dt * (26 + r.strength * 16);
    return r.life > 0;
  });
  if (S.messageT > 0) S.messageT = Math.max(0, S.messageT - dt);
  if (S.catchCard) S.catchCard.t += dt;
}

function chooseApproachingFish() {
  if (!S.fish.length) return;
  const bestIndex = Math.floor(rand() * S.fish.length);
  fishApproach = bestIndex;
  const fish = S.fish[bestIndex];
  fish.state = 'approach';
  fish.dir = S.bobber.x >= fish.x ? 1 : -1;
}

function updateWait(dt) {
  if (nibbleTimer > 0) {
    nibbleTimer -= dt;
    if (nibbleTimer <= 0 && S.mode === 'wait') {
      S.bobber.y = S.aimY;
      waitTimer = randomRange(0.55, 1.05);
    }
  } else {
    waitTimer -= dt;
    if (waitTimer <= 0) {
      if (fishApproach < 0) {
        chooseApproachingFish();
        waitTimer = randomRange(1.0, 2.0);
      } else {
        startNibble();
      }
    }
  }
}

function updateReel(dt) {
  const fish = S.hooked;
  if (!fish) {
    S.mode = 'wait';
    return;
  }
  fightPulse += dt * 8;
  surgeTimer -= dt;
  if (surgeLeft <= 0 && surgeTimer <= 0) {
    surgeLeft = randomRange(0.45, 1.05);
    surgeTimer = randomRange(1.8, 3.4);
    fish.surge = true;
    makeParticle(S.bobber.x + randomRange(-20, 20), WATER_Y - 5, '#d9ffff', 'splash', 5);
    addRipple(S.bobber.x, WATER_Y, 0.85);
  }
  if (surgeLeft > 0) {
    surgeLeft -= dt;
    if (surgeLeft <= 0) fish.surge = false;
  }

  const reeling = S.mouse.down || spaceHeld || S.keys.Space;
  const rod = UPGRADES.rod[S.gear.rod] || {};
  const line = UPGRADES.line[S.gear.line] || {};
  const rodPower = Number(rod.power) || 0;
  const lineStrength = Number(line.strength) || 0;
  const surgeFactor = fish.surge ? 1 : 0;

  if (reeling) {
    const reelRate = 0.20 + rodPower * 0.009;
    fish.dist -= reelRate * dt * (0.68 + fish.stamina * 0.4);
    fish.tension += dt * (0.27 + (Number(fish.sp.strength) || 1) * 0.055 + surgeFactor * 0.30);
    fish.stamina = Math.max(0, fish.stamina - dt * (0.045 + (1 - surgeFactor) * 0.045));
    safeSound('reelTick');
  } else {
    fish.dist += dt * (fish.surge ? 0.12 : 0.035 + (Number(fish.sp.strength) || 1) * 0.008);
    fish.tension -= dt * (0.34 + lineStrength * 0.01);
    fish.stamina = Math.min(1, fish.stamina + dt * (fish.surge ? 0.01 : 0.075));
  }

  if (fish.surge) {
    fish.dist += dt * (0.045 + (Number(fish.sp.strength) || 1) * 0.012);
    if (reeling) fish.tension += dt * 0.17;
  }

  fish.dist = clamp(fish.dist, 0, 1);
  fish.tension = clamp(fish.tension, 0, 1.25);
  const tensionLimit = clamp(0.91 + lineStrength * 0.012, 0.91, 1);
  if (fish.tension >= tensionLimit) {
    snapLine();
    return;
  }
  if (fish.dist <= 0) landFish();
}

function gameUpdate(dt) {
  updateEffects(dt);
  updateFish(dt);

  if (shotMode) {
    shotClock += dt;
    return;
  }

  if (['aim', 'cast', 'wait', 'bite', 'reel', 'caught'].includes(S.mode)) {
    S.dayT = clamp(S.dayT + dt / DAY_LENGTH_SEC, 0, 1);
    if (S.dayT >= 1 && S.mode !== 'caught') {
      endDay();
      return;
    }
  }

  if (S.mode === 'aim') {
    if (S.charging || spaceHeld || S.mouse.down) {
      S.charging = true;
      S.power += S.powerDir * dt * 0.9;
      if (S.power >= 1) {
        S.power = 1;
        S.powerDir = -1;
      } else if (S.power <= 0) {
        S.power = 0;
        S.powerDir = 1;
      }
    }
  } else if (S.mode === 'cast') {
    S.castT += dt;
    const duration = 0.62;
    const f = clamp(S.castT / duration, 0, 1);
    const startX = 320;
    const startY = WATER_Y - 18;
    const endX = S.aimX;
    const endY = S.aimY;
    S.bobber.x = lerp(startX, endX, f);
    S.bobber.y = lerp(startY, endY, f) - Math.sin(f * Math.PI) * 100;
    if (f >= 1) landCast();
  } else if (S.mode === 'wait') {
    updateWait(dt);
  } else if (S.mode === 'bite') {
    S.biteTimer -= dt;
    if (S.biteTimer <= 0) loseBite();
  } else if (S.mode === 'reel') {
    updateReel(dt);
  } else if (S.mode === 'caught') {
    if (S.catchCard) S.catchCard.t += 0;
  }
}

function virtualEvent(event) {
  const pos = pointerPosition(event);
  S.mouse.x = pos.x;
  S.mouse.y = pos.y;
}

function spotAt(x, y) {
  if (y < 50 || y > 108) return -1;
  const index = Math.floor((x - 24) / 150);
  return index >= 0 && index < 3 && x >= 24 + index * 150 && x <= 164 + index * 150 ? index : -1;
}

function shopRowAt(x, y) {
  if (!Array.isArray(SHOP_ROWS)) return -1;
  return SHOP_ROWS.findIndex((row, index) => {
    const ry = Number(row.y ?? (220 + index * 92));
    const rx = Number(row.x ?? 280);
    const rw = Number(row.w ?? row.width ?? 720);
    const rh = Number(row.h ?? row.height ?? 76);
    return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
  });
}

function gearKeyFromRow(row, index) {
  const value = String(row?.gear ?? row?.key ?? row?.id ?? row?.type ?? '').toLowerCase();
  if (value.includes('rod')) return 'rod';
  if (value.includes('bait')) return 'bait';
  if (value.includes('line')) return 'line';
  return ['rod', 'bait', 'line'][index] || null;
}

function buyGear(key) {
  if (!key || !UPGRADES[key]) return;
  const nextTier = S.gear[key] + 1;
  const tiers = UPGRADES[key];
  if (nextTier >= tiers.length) {
    setMessage('That gear is fully upgraded.', 1.5);
    safeSound('ui');
    return;
  }
  const upgrade = tiers[nextTier];
  const cost = Number(upgrade.cost) || 0;
  if (S.coins < cost) {
    setMessage('Not enough coins yet.', 1.5);
    safeSound('ui');
    return;
  }
  S.coins -= cost;
  S.gear[key] = nextTier;
  setMessage(`${upgrade.name} purchased!`, 1.7);
  safeSound('coin');
}

function handleClick(x, y) {
  unlockAudio();
  if (S.mode === 'title') {
    const index = spotAt(x, y);
    if (index >= 0) S.spot = index;
    startGame();
    return;
  }

  if (S.mode === 'dayend') {
    nextDay();
    return;
  }

  if (S.mode === 'caught') {
    advanceAfterCatch();
    return;
  }

  if (S.mode === 'shop') {
    if (y < 115 && x > 1110) {
      closeOverlay();
      return;
    }
    const rowIndex = shopRowAt(x, y);
    if (rowIndex >= 0) {
      buyGear(gearKeyFromRow(SHOP_ROWS[rowIndex], rowIndex));
      return;
    }
    return;
  }

  if (S.mode === 'log' || S.mode === 'help') {
    if (y < 120 && x > 1110) closeOverlay();
    return;
  }

  const index = spotAt(x, y);
  if (index >= 0 && (S.mode === 'aim' || S.mode === 'wait')) {
    S.spot = index;
    setMessage(SPOTS[index].name, 1.3);
    safeSound('ui');
    return;
  }

  if (S.mode === 'bite') {
    hookFish();
  } else if (S.mode === 'aim') {
    S.charging = true;
    S.mouse.down = true;
    S.powerDir = 1;
  } else if (S.mode === 'reel') {
    S.mouse.down = true;
  }
}

function onPointerDown(event) {
  event.preventDefault();
  virtualEvent(event);
  canvas.setPointerCapture?.(event.pointerId);
  handleClick(S.mouse.x, S.mouse.y);
}

function onPointerUp(event) {
  virtualEvent(event);
  if (S.mode === 'aim' && S.charging) {
    S.mouse.down = false;
    castLine();
  } else {
    S.mouse.down = false;
  }
}

canvas.addEventListener('pointermove', virtualEvent);
canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointerup', onPointerUp);
canvas.addEventListener('pointercancel', onPointerUp);

function onKeyDown(event) {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
  S.keys[event.key] = true;
  if (event.repeat) return;
  unlockAudio();

  if (event.key === 'Escape') {
    if (['shop', 'log', 'help'].includes(S.mode)) closeOverlay();
    else if (S.mode === 'aim') openOverlay('help');
    return;
  }

  if (key === 'm') {
    S.muted = !S.muted;
    if (!S.muted) unlockAudio();
    return;
  }

  if (S.mode === 'title') {
    if (key === '1' || key === '2' || key === '3') S.spot = Number(key) - 1;
    else if (key === 'Enter' || event.key === ' ') startGame();
    else if (key === 's') openOverlay('shop');
    else if (key === 'l') openOverlay('log');
    else if (key === 'h') openOverlay('help');
    return;
  }

  if (S.mode === 'dayend') {
    if (event.key === 'Enter' || event.key === ' ') nextDay();
    return;
  }

  if (S.mode === 'caught') {
    if (event.key === 'Enter' || event.key === ' ') advanceAfterCatch();
    return;
  }

  if (S.mode === 'shop') {
    if (key === 'r') buyGear('rod');
    else if (key === 'b') buyGear('bait');
    else if (key === 'n') buyGear('line');
    else if (event.key === 'Enter') closeOverlay();
    return;
  }

  if (S.mode === 'log' || S.mode === 'help') {
    if (event.key === 'Enter') closeOverlay();
    return;
  }

  if (key === '1' || key === '2' || key === '3') {
    S.spot = Number(key) - 1;
    setMessage(SPOTS[S.spot].name, 1.3);
    safeSound('ui');
    return;
  }
  if (key === 's') {
    openOverlay('shop');
    return;
  }
  if (key === 'l') {
    openOverlay('log');
    return;
  }
  if (key === 'h') {
    openOverlay('help');
    return;
  }

  if (event.key === ' ' || event.key === 'Enter') {
    if (S.mode === 'aim') {
      spaceHeld = true;
      S.charging = true;
      S.powerDir = 1;
    } else if (S.mode === 'bite') {
      hookFish();
    } else if (S.mode === 'reel') {
      spaceHeld = true;
    }
  }
}

function onKeyUp(event) {
  S.keys[event.key] = false;
  if (event.key === ' ' || event.key === 'Enter') {
    if (S.mode === 'aim' && S.charging) castLine();
    spaceHeld = false;
  }
}

window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);

function configureShot() {
  const params = new URLSearchParams(window.location.search);
  shotMode = params.get('shot');
  if (!shotMode) return;
  shotSeed = Number(params.get('seed')) || 1;
  setSeed(shotSeed);
  S.spot = 2;
  S.day = 1;
  S.coins = 86;
  S.gear = { rod: 0, bait: 0, line: 0 };
  S.dayT = 0.72;
  fillAmbientFish(7);

  if (shotMode === 'title') {
    S.mode = 'title';
    S.dayT = 0.72;
  } else if (shotMode === 'play') {
    S.mode = 'wait';
    S.dayT = 0.35;
    S.bobber = { x: 900, y: 520, active: true };
    S.aimX = 900;
    S.aimY = 520;
    S.fish = SPECIES.slice(0, 5).map((sp, i) =>
      makeFish(sp, 700 + i * 88, 520 + (i % 3) * 48, { size: 1, dir: i % 2 ? -1 : 1 })
    );
    waitTimer = 4;
  } else if (shotMode === 'reel') {
    S.mode = 'reel';
    S.dayT = 0.8;
    const sp = SPECIES.find((item) => item.rarity >= 3) || SPECIES[0];
    S.hooked = { sp, kg: (sp.minKg + sp.maxKg) / 2, dist: 0.54, tension: 0.55, stamina: 0.66, surge: true };
    S.bobber = { x: 805, y: WATER_Y - 4, active: true };
    S.fish = [makeFish(sp, 810, 527, { state: 'swim', size: 1.3 })];
    S.ripples.push({ x: 805, y: WATER_Y, r: 22, life: 0.6, strength: 1 });
    makeParticle(810, WATER_Y - 3, '#d7ffff', 'splash', 8);
  } else if (shotMode === 'catch') {
    S.mode = 'caught';
    S.dayT = 0.65;
    const sp = SPECIES.find((item) => item.rarity === 4) || SPECIES[SPECIES.length - 1];
    const kg = Math.round((sp.minKg + sp.maxKg) * 50) / 100;
    const price = Math.round((Number(sp.price) || 0) * kg);
    S.catchCard = { sp, kg, price, rarity: sp.rarity, t: 1 };
    S.caught = [{ name: sp.name, kg, price, rarity: sp.rarity, sp }];
    S.coins += price;
    S.bobber = { x: 490, y: WATER_Y - 22, active: true };
    makeParticle(490, 285, '#ffe9a0', 'sparkle', 22);
  } else if (shotMode === 'shop') {
    S.mode = 'shop';
    S.prevMode = 'title';
    S.dayT = 0.42;
    S.coins = 420;
    S.gear = { rod: 1, bait: 1, line: 0 };
  }
}

configureShot();

function updateAimTarget() {
  if (S.mode !== 'aim' || !S.mouse.down) {
    if (S.mode === 'aim') {
      S.aimX = clamp(S.mouse.x, 380, 1240);
      S.aimY = clamp(S.mouse.y, 445, 690);
    }
    return;
  }
  S.aimX = clamp(S.mouse.x, 380, 1240);
  S.aimY = clamp(S.mouse.y, 445, 690);
}

function render(time) {
  const rect = canvas.getBoundingClientRect();
  const cssW = rect.width;
  const cssH = rect.height;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  const cssScale = Math.min(cssW / VW, cssH / VH);
  const ox = (cssW - VW * cssScale) / 2;
  const oy = (cssH - VH * cssScale) / 2;
  ctx.fillStyle = '#081a27';
  ctx.fillRect(0, 0, cssW, cssH);
  ctx.setTransform(pixelRatio * cssScale, 0, 0, pixelRatio * cssScale, pixelRatio * ox, pixelRatio * oy);
  drawScene(ctx, S, time);
}

let lastStamp = 0;
function loop(stamp) {
  const dt = lastStamp ? clamp((stamp - lastStamp) / 1000, 0, 0.05) : 0;
  lastStamp = stamp;
  frameTime += dt;
  updateAimTarget();

  if (shotMode) {
    shotClock += dt;
    updateEffects(dt);
    updateFish(dt * 0.35);
  } else {
    gameUpdate(dt);
  }

  render(frameTime);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
