// Fish table. To add a species, add an entry here.
//   weight  relative chance of being the fish that bites (higher = more common)
//   rarity  'common' | 'uncommon' | 'rare' | 'legendary'; only changes the catch message
//   shape   which pixel shape to draw it with; shapes live in src/render/pixel/fishShapes.js
//   colors  body, belly and fin; pattern (stripes, spots, whiskers) and glow where the shape has them
export const FISH = [
  {
    id: 'minnow',
    name: 'Minnow',
    weight: 28,
    rarity: 'common',
    shape: 'small',
    colors: { body: '#b4c4d6', belly: '#eef3f7', fin: '#8ba0b8' },
  },
  {
    id: 'sunfish',
    name: 'Sunfish',
    weight: 26,
    rarity: 'common',
    shape: 'round',
    colors: { body: '#f4a259', belly: '#fde2b3', fin: '#e07a3f' },
  },
  {
    id: 'perch',
    name: 'Perch',
    weight: 20,
    rarity: 'common',
    shape: 'striped',
    colors: { body: '#a3b84e', belly: '#f2e8ac', fin: '#e2713a', pattern: '#5f7c30' },
  },
  {
    id: 'trout',
    name: 'Trout',
    weight: 12,
    rarity: 'uncommon',
    shape: 'long',
    colors: { body: '#8ea88c', belly: '#f4dcd2', fin: '#c8707c', pattern: '#dc7c90' },
  },
  {
    id: 'catfish',
    name: 'Catfish',
    weight: 8,
    rarity: 'uncommon',
    shape: 'whiskered',
    colors: { body: '#84705f', belly: '#dccdb8', fin: '#5e4e42', pattern: '#4a3d36' },
  },
  {
    id: 'pike',
    name: 'Pike',
    weight: 5,
    rarity: 'rare',
    shape: 'long',
    colors: { body: '#5f9160', belly: '#e8eac2', fin: '#a8663e', pattern: '#d6e08c' },
  },
  {
    id: 'koi',
    name: 'Koi',
    weight: 3,
    rarity: 'rare',
    shape: 'patched',
    colors: { body: '#f7f2e8', belly: '#ffffff', fin: '#f08c3e', pattern: '#ec6a2e' },
  },
  {
    id: 'moonfish',
    name: 'Moonfish',
    weight: 1,
    rarity: 'legendary',
    shape: 'glowing',
    colors: { body: '#7ed4e6', belly: '#d8f6fb', fin: '#4eaed0', glow: '#f6fff0' },
  },
];

export function pickFish(rng = Math.random, table = FISH) {
  let total = 0;
  for (const fish of table) total += fish.weight;
  let roll = rng() * total;
  for (const fish of table) {
    roll -= fish.weight;
    if (roll < 0) return fish;
  }
  return table[table.length - 1];
}
