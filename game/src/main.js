// Lantern Cove game logic: input, state machine, fish behaviour, the reel
// fight, economy and shot staging. Rendering lives in render.js, data in
// config.js, synthesized sound in audio.js.

import { SPECIES, UPGRADES, SPOTS, DAY_LENGTH_SEC } from './config.js';
import { sfx } from './audio.js';
import { drawScene, SHOP_ROWS } from './render.js';

const VW = 1280;
const VH = 720;
const SURFACE = 430;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const mix = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);

const S = {
  mode: 'title',
  prevMode: 'aim',
  day: 1,
  dayT: 0.04,
  dayClock: 0,
  spot: 0,
  coins: 25,
  caught: [],
  totalEarned: 0,
  gear: { rod: 0, bait: 0, line: 0 },
  mouse: { x: 800, y: 520, down: false },
  aimX: 820,
  aimY: 540,
  charging: false,
  power: 0,
  powerDir: 1,
  castAnim: null,
  bobber: { x: 0, y: 0, active: false },
  fish: [],
  hooked: null,
  wait: null,
  catchCard: null,
  particles: [],
  ripples: [],
  message: '',
  messageT: 0,
  muted: false,
  shot: null,
};

function say(msg, seconds = 2.4) {
  S.message = msg;
  S.messageT = seconds;
  if (statusEl) statusEl.textContent = msg;
}

function splash(x, y, count = 16, color = '#dff2f8') {
  for (let i = 0; i < count; i++) {
    S.particles.push({
      x, y,
      vx: rand(-70, 70),
      vy: rand(-190, -40),
      life: rand(0.35, 0.8),
      maxLife: 0.8,
      color,
      size: rand(1.6, 3.6),
    });
  }
  S.ripples.push({ x, y: SURFACE + 4, r: 8, alpha: 0.55 });
}

function sparkle(x, y, count = 26) {
  for (let i = 0; i < count; i++) {
    S.particles.push({
      x: x + rand(-70, 70),
      y: y + rand(-40, 40),
      vx: rand(-24, 24),
      vy: rand(-70, -18),
      life: rand(0.6, 1.4),
      maxLife: 1.4,
      color: ['#ffe9a8', '#f7c873', '#fff6d8'][i % 3],
      size: rand(1.8, 3.4),
    });
  }
}

function pickSpecies(landY) {
  const depthHere = landY < 520 ? 'shallow' : landY < 615 ? 'mid' : 'deep';
  const spotBias = SPOTS[S.spot].deepBias;
  const luck = UPGRADES.bait[S.gear.bait].luck;
  const weights = SPECIES.map((sp) => {
    let w = Math.pow(0.42, sp.rarity - 1);
    if (sp.depth === depthHere) w *= 2.6;
    else if (sp.depth === 'deep') w *= 0.25 + spotBias * 1.5;
    else if (sp.depth === 'shallow' && depthHere === 'deep') w *= 0.35;
    w *= 1 + luck * (sp.rarity - 1) * 1.6;
    return w;
  });
  let total = weights.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

function spawnAmbient() {
  S.fish = [];
  for (let i = 0; i < 8; i++) {
    const sp = SPECIES[Math.floor(Math.random() * 7)];
    S.fish.push({
      sp,
      x: rand(380, 1240),
      y: rand(SURFACE + 50, VH - 60),
      dir: Math.random() < 0.5 ? 1 : -1,
      size: rand(0.7, 1.15),
      phase: rand(0, 9),
      state: 'swim',
    });
  }
}

function startCast() {
  const rodPower = UPGRADES.rod[S.gear.rod].power;
  const reach = clamp(0.35 + 0.65 * S.power + rodPower * 0.35, 0.2, 1.12);
  const landX = clamp(mix(330, S.aimX, reach), 360, 1252);
  const landY = clamp(mix(SURFACE + 26, S.aimY, reach), SURFACE + 24, VH - 26);
  S.castAnim = {
    t: 0,
    dur: 0.62,
    fromX: 415,
    fromY: 212,
    toX: landX,
    toY: landY,
  };
  S.mode = 'cast';
  S.charging = false;
  sfx.cast();
}

function beginWait() {
  const sp = pickSpecies(S.bobber.y);
  const luck = UPGRADES.bait[S.gear.bait].luck;
  S.wait = {
    sp,
    timer: rand(2.2, 6.5) * (1 - luck * 0.45),
    nibbles: 0,
    phase: 'approach',
    biteWindow: 0,
  };
  // Send one ambient fish toward the bobber as the interested party.
  const f = S.fish[0];
  if (f) {
    f.sp = sp;
    f.state = 'approach';
  }
  S.mode = 'wait';
}

function hookFish() {
  const sp = S.wait.sp;
  const kg = rand(sp.minKg, sp.maxKg);
  const price = Math.max(1, Math.round(sp.price * (0.55 + (kg / sp.maxKg) * 0.95)));
  S.hooked = {
    sp,
    kg,
    price,
    dist: clamp((S.bobber.x - 330) / 920, 0.18, 1),
    tension: 0.3,
    stamina: 0.55 + sp.strength * 0.75,
    x: S.bobber.x,
    y: Math.min(S.bobber.y + 26, VH - 70),
    surgeT: rand(0.8, 1.6),
    surging: 0,
    reelTickT: 0,
  };
  S.mode = 'reel';
  S.bobber.active = false;
  splash(S.hooked.x, SURFACE + 2, 22);
  sfx.hook();
  sfx.splash();
  say(`${sp.name} on the line!`, 1.6);
}

function landFish() {
  const h = S.hooked;
  const entry = {
    sp: h.sp,
    name: h.sp.name,
    kg: h.kg,
    price: h.price,
    rarity: h.sp.rarity,
    day: S.day,
  };
  S.caught.push(entry);
  S.coins += h.price;
  S.totalEarned += h.price;
  S.catchCard = { sp: h.sp, kg: h.kg, price: h.price };
  S.mode = 'caught';
  sparkle(640, 262, h.sp.rarity >= 4 ? 46 : 24);
  sfx.catchJingle(h.sp.rarity);
  setTimeout(() => sfx.coin(), 420);
  say(`Caught a ${h.sp.name}!`, 2.6);
  S.hooked = null;
}

function loseFish(reason) {
  splash(S.hooked ? S.hooked.x : S.bobber.x, SURFACE + 2, 18);
  S.hooked = null;
  S.bobber.active = false;
  S.mode = 'aim';
  say(reason, 2.6);
}

function openOverlay(mode) {
  if (['shop', 'log', 'help'].includes(S.mode)) {
    S.mode = S.prevMode;
    return;
  }
  S.prevMode = S.mode === 'title' ? 'aim' : S.mode;
  S.mode = mode;
  sfx.ui();
}

function buyGear(gear) {
  const tiers = UPGRADES[gear];
  const next = tiers[S.gear[gear] + 1];
  if (!next) { say('Already the best in the cove.'); return; }
  if (S.coins < next.cost) {
    say(`Need ${next.cost} coins for the ${next.name}.`);
    return;
  }
  S.coins -= next.cost;
  S.gear[gear] += 1;
  sfx.coin();
  say(`${next.name} is yours!`);
}

function update(dt, t) {
  // Ambient fish always swim, even behind panels.
  for (const f of S.fish) {
    if (f.state === 'approach' && S.wait && (S.mode === 'wait' || S.mode === 'bite')) {
      const tx = S.bobber.x + Math.sin(t * 0.05) * 26;
      const ty = S.bobber.y + 30;
      f.x += clamp(tx - f.x, -1, 1) * 46 * dt * f.sp.speed;
      f.y += clamp(ty - f.y, -1, 1) * 30 * dt;
      f.dir = tx >= f.x ? 1 : -1;
    } else {
      f.state = 'swim';
      f.x += f.dir * 26 * f.sp.speed * dt;
      f.y += Math.sin(t * 0.03 + f.phase) * 7 * dt;
      if (f.x > 1260) f.dir = -1;
      if (f.x < 350) f.dir = 1;
      f.y = clamp(f.y, SURFACE + 36, VH - 44);
    }
  }
  // Particles and ripples
  for (const p of S.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.life -= dt;
  }
  S.particles = S.particles.filter((p) => p.life > 0);
  for (const r of S.ripples) {
    r.r += 42 * dt;
    r.alpha -= 0.5 * dt;
  }
  S.ripples = S.ripples.filter((r) => r.alpha > 0);
  if (S.messageT > 0) S.messageT -= dt;
  if (S.shot) return;

  // Day clock runs while fishing, pauses in panels and on the title.
  if (['aim', 'cast', 'wait', 'bite', 'reel', 'caught'].includes(S.mode)) {
    S.dayClock += dt;
    S.dayT = clamp(S.dayClock / DAY_LENGTH_SEC, 0, 1);
    if (S.dayT >= 1 && S.mode !== 'caught') {
      S.mode = 'dayend';
      S.bobber.active = false;
      S.hooked = null;
      say('Dusk settles over the cove.');
      return;
    }
  }

  if (S.mode === 'aim' && S.charging) {
    S.power += S.powerDir * dt * 1.15;
    if (S.power >= 1) { S.power = 1; S.powerDir = -1; }
    if (S.power <= 0) { S.power = 0; S.powerDir = 1; }
  }

  if (S.mode === 'cast' && S.castAnim) {
    const a = S.castAnim;
    a.t += dt;
    const k = clamp(a.t / a.dur, 0, 1);
    S.bobber.x = mix(a.fromX, a.toX, k);
    S.bobber.y = mix(a.fromY, a.toY, k) - Math.sin(k * Math.PI) * 130;
    S.bobber.active = true;
    if (k >= 1) {
      S.bobber.y = a.toY;
      splash(S.bobber.x, SURFACE + 2, 14);
      sfx.splash();
      S.castAnim = null;
      beginWait();
    }
  }

  if (S.mode === 'wait' && S.wait) {
    S.wait.timer -= dt;
    if (S.wait.timer <= 0) {
      if (S.wait.nibbles < 2 && Math.random() < 0.75) {
        S.wait.nibbles += 1;
        S.wait.timer = rand(0.7, 1.6);
        S.ripples.push({ x: S.bobber.x, y: SURFACE + 4, r: 6, alpha: 0.5 });
        say('A nibble… wait for it.', 1.1);
      } else {
        S.mode = 'bite';
        S.wait.biteWindow = 0.95;
        splash(S.bobber.x, SURFACE + 2, 20);
        sfx.bite();
      }
    }
  }

  if (S.mode === 'bite' && S.wait) {
    S.wait.biteWindow -= dt;
    if (S.wait.biteWindow <= 0) {
      S.bobber.active = false;
      S.wait = null;
      S.mode = 'aim';
      say('Too slow — it slipped away.');
    }
  }

  if (S.mode === 'reel' && S.hooked) {
    const h = S.hooked;
    const lineBonus = UPGRADES.line[S.gear.line].strength;
    h.surgeT -= dt;
    if (h.surgeT <= 0) {
      h.surging = rand(0.5, 1.1);
      h.surgeT = rand(1.1, 2.4) / (0.6 + h.sp.strength);
      splash(h.x, SURFACE + 2, 12);
    }
    const surging = h.surging > 0;
    if (surging) h.surging -= dt;
    const holding = S.mouse.down || S.keys[' '];
    if (holding) {
      h.dist -= dt * (0.16 + (1 - h.sp.strength) * 0.1);
      h.tension += dt * (surging ? 0.85 : 0.34) * (0.7 + h.sp.strength);
      h.stamina -= dt * (surging ? 0.05 : 0.22);
      h.reelTickT -= dt;
      if (h.reelTickT <= 0) { sfx.reelTick(); h.reelTickT = 0.09; }
    } else {
      h.tension -= dt * 0.85;
      h.dist += dt * (surging ? 0.14 * h.sp.strength + 0.05 : 0.015);
      h.stamina += dt * 0.03;
    }
    h.tension = clamp(h.tension, 0, 1.15);
    h.dist = clamp(h.dist, 0, 1.05);
    h.x = mix(392, 1180, h.dist);
    h.y = clamp(h.y + Math.sin(t * 0.11) * 22 * dt + (surging ? -14 * dt : 8 * dt), SURFACE + 16, VH - 80);
    if (h.tension >= 1 + lineBonus * 0.55) {
      sfx.snap();
      loseFish('The line snapped! Ease off during surges.');
      return;
    }
    if (h.dist >= 1.04) {
      loseFish('It ran to deep water and shook the hook.');
      return;
    }
    if (h.dist <= 0.02 || h.stamina <= 0) {
      if (h.dist > 0.35 && h.stamina <= 0) h.dist = Math.max(0.02, h.dist - dt * 0.5);
      else landFish();
    }
  }
}

// ---------- input ----------
function toVirtual(e) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VW, rect.height / VH);
  const ox = (rect.width - VW * scale) / 2;
  const oy = (rect.height - VH * scale) / 2;
  return {
    x: (e.clientX - rect.left - ox) / scale,
    y: (e.clientY - rect.top - oy) / scale,
  };
}

function press(x, y) {
  sfx.unlock();
  sfx.startAmbience();
  if (S.shot) return;
  if (S.mode === 'title') {
    S.mode = 'aim';
    say('Aim over the water, hold to charge.');
    return;
  }
  if (S.mode === 'dayend') {
    S.day += 1;
    S.dayClock = 0;
    S.dayT = 0.04;
    S.mode = 'aim';
    say(`Day ${S.day}. The cove wakes up.`);
    return;
  }
  if (S.mode === 'caught') {
    S.catchCard = null;
    S.mode = S.dayT >= 1 ? 'dayend' : 'aim';
    return;
  }
  if (S.mode === 'shop') {
    for (const row of SHOP_ROWS) {
      if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) {
        buyGear(row.gear);
        return;
      }
    }
    return;
  }
  if (S.mode === 'log' || S.mode === 'help') return;
  // Spot tabs
  if (y >= 82 && y <= 118) {
    for (let i = 0; i < 3; i++) {
      const tx = 24 + i * 154;
      if (x >= tx && x <= tx + 142 && S.mode === 'aim') {
        S.spot = i;
        sfx.ui();
        say(`${SPOTS[i].name} — ${SPOTS[i].desc}`);
        return;
      }
    }
  }
  if (S.mode === 'aim') {
    S.charging = true;
    S.power = 0;
    S.powerDir = 1;
  } else if (S.mode === 'bite') {
    hookFish();
  } else if (S.mode === 'wait') {
    S.bobber.active = false;
    S.wait = null;
    S.mode = 'aim';
    say('You spooked it. Patience…');
  }
}

function release() {
  if (S.shot) return;
  if (S.mode === 'aim' && S.charging) startCast();
}

canvas.addEventListener('pointermove', (e) => {
  const p = toVirtual(e);
  S.mouse.x = p.x;
  S.mouse.y = p.y;
  S.aimX = clamp(p.x, 380, 1240);
  S.aimY = clamp(p.y, SURFACE + 18, VH - 24);
});
canvas.addEventListener('pointerdown', (e) => {
  const p = toVirtual(e);
  S.mouse.down = true;
  S.aimX = clamp(p.x, 380, 1240);
  S.aimY = clamp(p.y, SURFACE + 18, VH - 24);
  press(p.x, p.y);
});
window.addEventListener('pointerup', () => {
  S.mouse.down = false;
  release();
});

S.keys = {};
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (e.repeat) return;
  S.keys[key] = true;
  sfx.unlock();
  sfx.startAmbience();
  if (S.shot) return;
  if (key === 'enter' && S.mode === 'title') press(640, 360);
  else if (key === ' ') {
    e.preventDefault();
    press(S.aimX, S.aimY);
  } else if (key === '1' || key === '2' || key === '3') {
    if (S.mode === 'aim') {
      S.spot = Number(key) - 1;
      say(`${SPOTS[S.spot].name} — ${SPOTS[S.spot].desc}`);
    }
  } else if (key === 's') openOverlay('shop');
  else if (key === 'l') openOverlay('log');
  else if (key === 'h') openOverlay('help');
  else if (key === 'm') {
    S.muted = !S.muted;
    sfx.setMuted(S.muted);
    say(S.muted ? 'Sound off.' : 'Sound on.');
  } else if (key === 'escape') {
    if (['shop', 'log', 'help'].includes(S.mode)) S.mode = S.prevMode;
  }
});
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  S.keys[key] = false;
  if (key === ' ') release();
});

// ---------- shot staging (maker screenshots) ----------
function stageShot(name) {
  S.shot = name;
  spawnAmbient();
  if (name === 'title') {
    S.mode = 'title';
    S.dayT = 0.72;
    S.spot = 2;
  } else if (name === 'play') {
    S.mode = 'wait';
    S.dayT = 0.35;
    S.spot = 2;
    S.coins = 86;
    S.bobber = { x: 902, y: 528, active: true };
    S.wait = { sp: SPECIES[5], timer: 99, nibbles: 0, phase: 'approach', biteWindow: 0 };
    S.fish[0].sp = SPECIES[5];
    S.fish[0].state = 'approach';
    S.fish[0].x = 830;
    S.fish[0].y = 566;
  } else if (name === 'reel') {
    S.mode = 'reel';
    S.dayT = 0.8;
    S.spot = 2;
    S.coins = 86;
    S.hooked = {
      sp: SPECIES[7], kg: 3.4, price: 96, dist: 0.52, tension: 0.55,
      stamina: 0.6, x: 800, y: SURFACE + 14, surgeT: 9, surging: 0, reelTickT: 0,
    };
    splash(800, SURFACE + 2, 18);
  } else if (name === 'catch') {
    S.mode = 'caught';
    S.dayT = 0.65;
    S.spot = 2;
    S.coins = 334;
    S.caught = [{ sp: SPECIES[7], name: SPECIES[7].name, kg: 5.9, price: 248, rarity: 4, day: 1 }];
    S.catchCard = { sp: SPECIES[7], kg: 5.9, price: 248 };
    sparkle(640, 262, 30);
  } else if (name === 'shop') {
    S.mode = 'shop';
    S.prevMode = 'aim';
    S.dayT = 0.5;
    S.coins = 420;
    S.gear = { rod: 1, bait: 1, line: 0 };
  }
}

// ---------- boot and loop ----------
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();
spawnAmbient();

const params = new URLSearchParams(window.location.search);
if (params.get('shot')) stageShot(params.get('shot'));
window.__game = S;

let last = performance.now();
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt, now / 16.7);
  const scale = Math.min(canvas.width / VW, canvas.height / VH);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1626';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - VW * scale) / 2, (canvas.height - VH * scale) / 2);
  drawScene(ctx, S, now / 16.7);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
