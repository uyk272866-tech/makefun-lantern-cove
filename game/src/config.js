// Lantern Cove data tables: fish species, gear upgrades, fishing spots.
// Rarity runs 1 (everyday) to 5 (legendary). Price is the base coin value
// before the weight multiplier is applied at catch time.

export const DAY_LENGTH_SEC = 180;

export const SPECIES = [
  { id: 'darter',   name: 'Pebble Darter',    color: '#c98f4e', belly: '#f4ddae', pattern: 'spots',   rarity: 1, minKg: 0.1, maxKg: 0.6,  price: 4,   strength: 0.15, speed: 1.2, depth: 'shallow', desc: 'Darts between the dock posts all morning.' },
  { id: 'minnow',   name: 'Silver Minnow',    color: '#aebfd0', belly: '#eef4f8', pattern: 'plain',   rarity: 1, minKg: 0.05, maxKg: 0.3, price: 3,   strength: 0.1,  speed: 1.6, depth: 'shallow', desc: 'A flash of silver, gone before you blink.' },
  { id: 'perch',    name: 'Reed Perch',       color: '#7fa653', belly: '#e6efc4', pattern: 'stripes', rarity: 2, minKg: 0.3, maxKg: 1.4,  price: 9,   strength: 0.3,  speed: 1.0, depth: 'shallow', desc: 'Lives in the reeds and fights above its weight.' },
  { id: 'bluegill', name: 'Dusk Bluegill',    color: '#4e7fa8', belly: '#cfe3f2', pattern: 'plain',   rarity: 2, minKg: 0.2, maxKg: 1.1,  price: 11,  strength: 0.28, speed: 0.9, depth: 'mid',     desc: 'Comes up to feed when the lanterns light.' },
  { id: 'carp',     name: 'Mossback Carp',    color: '#8a7a45', belly: '#e8dcb4', pattern: 'spots',   rarity: 2, minKg: 0.8, maxKg: 3.5,  price: 16,  strength: 0.45, speed: 0.7, depth: 'mid',     desc: 'Old, slow, and stubborn as a sunken log.' },
  { id: 'trout',    name: 'Copper Trout',     color: '#b56a3c', belly: '#f6d9b8', pattern: 'spots',   rarity: 3, minKg: 0.5, maxKg: 2.4,  price: 24,  strength: 0.55, speed: 1.3, depth: 'mid',     desc: 'Runs hard the moment the hook sets.' },
  { id: 'catfish',  name: 'Lantern Catfish',  color: '#5d5a7a', belly: '#cfcbe0', pattern: 'glow',    rarity: 3, minKg: 1.0, maxKg: 4.5,  price: 30,  strength: 0.6,  speed: 0.8, depth: 'deep',    desc: 'Its whiskers glow faintly in deep water.' },
  { id: 'pike',     name: 'Glassfin Pike',    color: '#6fb3a6', belly: '#dff2ec', pattern: 'stripes', rarity: 4, minKg: 1.2, maxKg: 5.0,  price: 44,  strength: 0.75, speed: 1.5, depth: 'deep',    desc: 'Translucent fins, a torpedo temper.' },
  { id: 'sturgeon', name: 'Old River Sturgeon', color: '#6e6259', belly: '#d8cfc2', pattern: 'plain', rarity: 4, minKg: 3.0, maxKg: 9.0,  price: 60,  strength: 0.85, speed: 0.6, depth: 'deep',    desc: 'Older than the lighthouse, heavier than it looks.' },
  { id: 'koi',      name: 'Golden Koi',       color: '#e8b93c', belly: '#fff0c0', pattern: 'glow',    rarity: 5, minKg: 0.8, maxKg: 2.5,  price: 130, strength: 0.7,  speed: 1.4, depth: 'deep',    desc: 'The cove legend. One glimpse is a story for a year.' },
];

export const UPGRADES = {
  rod: [
    { name: 'Willow Pole',  cost: 0,   power: 0 },
    { name: 'Cane Rod',     cost: 45,  power: 0.12 },
    { name: 'Reedcaster',   cost: 110, power: 0.25 },
    { name: 'Cove Longbow', cost: 220, power: 0.4 },
  ],
  bait: [
    { name: 'Bare Hook',     cost: 0,   luck: 0 },
    { name: 'Worm Jar',      cost: 35,  luck: 0.12 },
    { name: 'Glow Grubs',    cost: 95,  luck: 0.27 },
    { name: 'Moonlit Morsel', cost: 190, luck: 0.45 },
  ],
  line: [
    { name: 'Twine Line',    cost: 0,   strength: 0 },
    { name: 'Braided Silk',  cost: 50,  strength: 0.12 },
    { name: 'Silver Thread', cost: 125, strength: 0.27 },
    { name: 'Deepwater Cord', cost: 240, strength: 0.45 },
  ],
};

export const SPOTS = [
  { id: 'dock',    name: 'Dock Shallows', desc: 'Sun-warmed boards, friendly fish close to shore.', deepBias: 0.12 },
  { id: 'reeds',   name: 'Reed Bay',      desc: 'A quiet pocket where the reeds hide lively catches.', deepBias: 0.5 },
  { id: 'lantern', name: 'Lantern Deep',  desc: 'Dark water under the lighthouse. Rare giants live here.', deepBias: 0.9 },
];
