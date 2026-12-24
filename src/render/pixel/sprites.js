import { FISH_SHAPES } from './fishShapes.js';
import { MAT } from './PixelBuffer.js';
import { Sprite } from './Sprite.js';

// Where things sit on the boat sprite, in pixels from the boat's origin (its centre
// on the waterline). The sprite is drawn for config.view.pixelWidth = 144, scale = 1.45.
export const BOAT_ORIGIN = { x: 36, y: 43 };
export const LAMP = { x: -33, y: -29 };

const FISHERMAN = [
  '........HHHH............',
  '......HHHHHHHH..........',
  '.....HHHHHHHHHH.........',
  '.....HHHHHHHHHH.........',
  '.....BBBBBBBBBB.........',
  '..HHHHHHHHHHHHHHHHH.....',
  '.hhhhhhhhhhhhhhhhhhh....',
  '....SSSSSSSSSS..........',
  '....SSSSSSSSSSS.........',
  '....SSSSSSSSESS.........',
  '....SSSSSSSSSSS.........',
  '....SSSSSSSSSS..........',
  '.....SSSSSSSS...........',
  '......SSSSSS............',
  '....WWWWWWWWW...........',
  '...CWWWWWWWWWC..........',
  '..CCCCCCCCCCCCC.........',
  '..CCCCCCCCCCCCC.........',
  '..CCCCCCCccCCCC.........',
  '..CCCCCCCcccCCC.........',
  '..CCCCCCCCcccCC.........',
  '..CCCCCCCCcccCC.........',
  '..CCCCCCCCCcccC.........',
  '..CCCCCCCCCcccC.........',
  '..CCCCCCCCCCcccc........',
  '..CCCCCCCCCCCcccccccSS..',
  '..CCCCCCCCCCCCccccccSSS.',
  '..CCCCCCCCCCCCC.........',
  '..CCCCCCCCCCCCC.........',
  '.CCCCCCCCCCCCCC.........',
  '.CCCCCCCCCCPPPPPPPPPP...',
  '.CCCCCCCCCCPPPPPPPPPPP..',
  '.CCCCCCCCCCPPPPPPPPPPP..',
  '.CCCCCCCCCCPPPPPPPPPPP..',
  '.CCCCCCCCCCPPPPPPPPPP...',
];

const BUCKET = [
  '..bbbb..',
  '.b....b.',
  'LBBBBBBB',
  'LBBBBBBB',
  '.LBBBBB.',
  '.LBBBBB.',
  '.LBBBBB.',
  '.LBBBBB.',
];

const LANTERN = [
  '..k..',
  '.kkk.',
  'gFFFg',
  'gFfFg',
  'gFFFg',
  '.kkk.',
];

const BOBBER = [
  '..K..',
  '..K..',
  '.RRR.',
  'RRRRR',
  'RRRRR',
  'WWWWW',
  '.WWW.',
];

const CUE = [
  '..WWWWW..',
  '.WWWWWWW.',
  'WWWWRWWWW',
  'WWWWRWWWW',
  'WWWWRWWWW',
  'WWWWRWWWW',
  'WWWWWWWWW',
  'WWWWRWWWW',
  '.WWWWWWW.',
  '..WWWWW..',
  '...WWW...',
  '....W....',
];

function buildHull(c) {
  const w = 74;
  const h = 17;
  const hull = new Sprite(w, h, c.wetTint);
  for (let x = 0; x < w; x++) {
    let depth = h;
    if (x < 10) depth = 4 + 13 * Math.sqrt(1 - ((10 - x) / 10) ** 2); // rounded stern
    else if (x > 50) depth = 3 + 14 * Math.sqrt(Math.max(0, 1 - ((x - 50) / 23) ** 2)); // tapering bow
    depth = Math.round(depth);
    for (let y = 0; y < depth; y++) {
      let rgb = c.boat;
      if (y < 2) rgb = c.boatLight; // gunwale
      else if (y === 6 || y === depth - 1) rgb = c.boatDark; // plank seam and keel
      hull.set(x, y, rgb);
    }
  }
  return hull;
}

// Fisherman, bucket, lantern and hull as one sprite, so the whole boat rocks together.
function buildBoat(c) {
  const tint = c.wetTint;
  const boat = new Sprite(74, 51, tint);
  const at = (sprite, x, y) => boat.stamp(sprite, x + BOAT_ORIGIN.x, y + BOAT_ORIGIN.y);

  for (let y = -26; y <= -10; y++) boat.set(LAMP.x + BOAT_ORIGIN.x, y + BOAT_ORIGIN.y, c.iron); // lantern post
  at(Sprite.fromRows(LANTERN, {
    k: { rgb: c.iron, mat: MAT.THIN },
    g: { rgb: c.glass, mat: MAT.GLOW },
    F: { rgb: c.flame, mat: MAT.GLOW },
    f: { rgb: c.flameCore, mat: MAT.GLOW },
  }, tint), LAMP.x - 2, LAMP.y - 3);

  at(Sprite.fromRows(BUCKET, {
    b: { rgb: c.bucketLight, mat: MAT.THIN },
    B: { rgb: c.bucket },
    L: { rgb: c.bucketLight },
  }, tint), -29, -17);

  at(Sprite.fromRows(FISHERMAN, {
    H: { rgb: c.hat },
    h: { rgb: c.hatShade },
    B: { rgb: c.hatBand },
    S: { rgb: c.skin },
    E: { rgb: c.eye },
    W: { rgb: c.scarf },
    C: { rgb: c.coat },
    c: { rgb: c.coatDark },
    P: { rgb: c.pants },
  }, tint), -16, -43);

  at(buildHull(c), -36, -9);
  return boat;
}

// Fish colours come from the fish table as "#rrggbb".
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function buildFish(spec, c, tailDrop) {
  const shape = FISH_SHAPES[spec.shape] ?? FISH_SHAPES.round;
  const colors = spec.colors;
  const rows = shape.rows.map((row) => row.split(''));
  if (tailDrop) {
    // Second animation frame: the tail drops by one pixel.
    for (let x = shape.tailFrom; x < rows[0].length; x++) {
      for (let y = rows.length - 1; y > 0; y--) rows[y][x] = rows[y - 1][x];
      rows[0][x] = '.';
    }
  }
  const fin = hexToRgb(colors.fin);
  const pattern = colors.pattern ? hexToRgb(colors.pattern) : fin;
  const sprite = Sprite.fromRows(rows.map((row) => row.join('')), {
    O: { rgb: hexToRgb(colors.body) },
    o: { rgb: hexToRgb(colors.belly) },
    d: { rgb: fin },
    t: { rgb: fin },
    p: { rgb: pattern },
    w: { rgb: pattern, mat: MAT.THIN },
    g: { rgb: colors.glow ? hexToRgb(colors.glow) : pattern, mat: colors.glow ? MAT.GLOW : MAT.SOLID },
    E: { rgb: c.eye },
  }, c.wetTint);
  sprite.mouthY = shape.mouthY;
  return sprite;
}

// A puffy cloud: a few overlapping circles with a flat base, lit along the edges that
// face the low sun.
function buildCloud(c, scale) {
  const circles = [[5, 8, 4.5], [12.5, 6.5, 6.2], [20.5, 7.5, 5]].map((v) => v.map((n) => n * scale));
  const w = Math.ceil(26 * scale);
  const h = Math.ceil(11 * scale);
  const inside = (x, y) => y < h && circles.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);
  const cloud = new Sprite(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const lit = !inside(x + 1, y + 1) || !inside(x, y + 1);
      cloud.set(x, y, lit ? c.cloudLit : c.cloud, MAT.AIR);
    }
  }
  return cloud;
}

export function buildSprites(scene) {
  const c = scene.colors;
  const fishCache = new Map();
  return {
    boat: buildBoat(c),
    bobber: Sprite.fromRows(BOBBER, {
      K: { rgb: c.eye, mat: MAT.THIN },
      // THIN: lit like everything else, but too small to cast a shadow into the water.
      R: { rgb: c.bobberRed, mat: MAT.THIN },
      W: { rgb: c.bobberWhite, mat: MAT.THIN },
    }, c.wetTint),
    cue: Sprite.fromRows(CUE, {
      W: { rgb: c.cueBubble, mat: MAT.GLOW },
      R: { rgb: c.cueMark, mat: MAT.GLOW },
    }),
    clouds: [1, 0.7, 0.85].map((scale) => buildCloud(c, scale)),
    // Two animation frames per species, built the first time that species is seen.
    fish(spec) {
      let frames = fishCache.get(spec.id);
      if (!frames) {
        frames = [buildFish(spec, c, false), buildFish(spec, c, true)];
        fishCache.set(spec.id, frames);
      }
      return frames;
    },
  };
}
