export const SPECIES = [
  {
    id: "sunfish",
    name: "Common Sunfish",
    color: "#f2a64a",
    belly: "#ffe3a2",
    pattern: "stripes",
    rarity: 1,
    minKg: 0.2,
    maxKg: 1.4,
    price: 4,
    strength: 0.22,
    speed: 0.42,
    depth: "shallow",
    desc: "A bright little regular of the cove."
  },
  {
    id: "minnow",
    name: "Silver Minnow",
    color: "#b8d8dc",
    belly: "#f0f4df",
    pattern: "speckles",
    rarity: 1,
    minKg: 0.1,
    maxKg: 0.8,
    price: 3,
    strength: 0.14,
    speed: 0.78,
    depth: "shallow",
    desc: "Quick as a glint beneath the water."
  },
  {
    id: "perch",
    name: "Reed Perch",
    color: "#86a84d",
    belly: "#ead99a",
    pattern: "bars",
    rarity: 2,
    minKg: 0.4,
    maxKg: 2.6,
    price: 9,
    strength: 0.38,
    speed: 0.48,
    depth: "shallow",
    desc: "Striped to disappear among the reeds."
  },
  {
    id: "bluegill",
    name: "Moon Bluegill",
    color: "#598db6",
    belly: "#e7d6a2",
    pattern: "gill",
    rarity: 2,
    minKg: 0.3,
    maxKg: 2.1,
    price: 11,
    strength: 0.34,
    speed: 0.52,
    depth: "shallow",
    desc: "Its blue scales catch the evening light."
  },
  {
    id: "carp",
    name: "Mossback Carp",
    color: "#9a9b57",
    belly: "#d8c58b",
    pattern: "scales",
    rarity: 2,
    minKg: 1.2,
    maxKg: 8.5,
    price: 16,
    strength: 0.68,
    speed: 0.3,
    depth: "mid",
    desc: "A patient heavyweight with a taste for bait."
  },
  {
    id: "trout",
    name: "Copper Trout",
    color: "#d47d55",
    belly: "#f0d5a0",
    pattern: "spots",
    rarity: 3,
    minKg: 0.6,
    maxKg: 4.2,
    price: 23,
    strength: 0.58,
    speed: 0.7,
    depth: "mid",
    desc: "Spots of copper flash as it turns."
  },
  {
    id: "catfish",
    name: "Lantern Catfish",
    color: "#78658b",
    belly: "#b7a7ad",
    pattern: "whiskers",
    rarity: 3,
    minKg: 1.5,
    maxKg: 12,
    price: 29,
    strength: 0.82,
    speed: 0.3,
    depth: "deep",
    desc: "Long whiskers feel their way through the dark."
  },
  {
    id: "pike",
    name: "Glassfin Pike",
    color: "#78a9a0",
    belly: "#d7e1ad",
    pattern: "chevrons",
    rarity: 4,
    minKg: 1.8,
    maxKg: 10,
    price: 42,
    strength: 0.78,
    speed: 0.86,
    depth: "deep",
    desc: "A swift hunter with glassy green fins."
  },
  {
    id: "sturgeon",
    name: "Old River Sturgeon",
    color: "#657b79",
    belly: "#b5b9a0",
    pattern: "plates",
    rarity: 4,
    minKg: 5,
    maxKg: 32,
    price: 58,
    strength: 0.96,
    speed: 0.38,
    depth: "deep",
    desc: "An ancient traveler armored in bony plates."
  },
  {
    id: "koi",
    name: "Golden Koi",
    color: "#f2b839",
    belly: "#fff0b2",
    pattern: "clouds",
    rarity: 5,
    minKg: 1.2,
    maxKg: 9,
    price: 125,
    strength: 0.88,
    speed: 0.72,
    depth: "mid",
    desc: "A legendary cove spirit, bright as a lantern."
  }
];

export const UPGRADES = {
  rod: [
    { name: "Willow Pole", cost: 0, power: 0 },
    { name: "Cane Rod", cost: 45, power: 0.12 },
    { name: "Reedcaster", cost: 110, power: 0.25 },
    { name: "Cove Longbow", cost: 220, power: 0.4 }
  ],
  bait: [
    { name: "Bare Hook", cost: 0, luck: 0 },
    { name: "Worm Jar", cost: 35, luck: 0.12 },
    { name: "Glow Grubs", cost: 95, luck: 0.27 },
    { name: "Moonlit Morsel", cost: 190, luck: 0.45 }
  ],
  line: [
    { name: "Twine Line", cost: 0, strength: 0 },
    { name: "Braided Silk", cost: 50, strength: 0.12 },
    { name: "Silver Thread", cost: 125, strength: 0.27 },
    { name: "Deepwater Cord", cost: 240, strength: 0.45 }
  ]
};

export const SPOTS = [
  {
    id: "dock",
    name: "Dock Shallows",
    desc: "Sun-warmed boards and friendly fish close to shore.",
    deepBias: 0.12
  },
  {
    id: "reeds",
    name: "Reed Bay",
    desc: "A quiet pocket where the reeds hide lively catches.",
    deepBias: 0.5
  },
  {
    id: "lantern",
    name: "Lantern Deep",
    desc: "Dark water beneath the lighthouse, home to rare giants.",
    deepBias: 0.9
  }
];

export const DAY_LENGTH_SEC = 180;
