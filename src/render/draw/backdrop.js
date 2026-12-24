import { MAT, bayer, mixRgb, pack } from '../pixel/PixelBuffer.js';

const CLOUDS = [
  // x across the sky and y down it as fractions, drift speed in pixels per second
  { x: 0.1, y: 0.36, speed: 1.2 },
  { x: 0.55, y: 0.55, speed: 0.8 },
  { x: 0.95, y: 0.22, speed: 1.0 },
];

function gradient(stops, t) {
  const f = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const i = Math.min(Math.floor(f), stops.length - 2);
  return mixRgb(stops[i], stops[i + 1], f - i);
}

// Paints everything that never moves into `buffer`: banded sky, stars, sun, hills and
// the still body of the water. Done once per screen size.
export function buildBackdrop(buffer, layout, scene) {
  const { w, h } = buffer;
  const { waterRow, waterTop, sunX, sunY } = layout;
  const c = scene.colors;
  const bands = scene.skyBands;
  const { radius, glowRadius } = scene.sun;

  for (let y = 0; y < waterTop; y++) {
    for (let x = 0; x < w; x++) {
      // Sky: a gradient cut into flat bands, with a little dither where bands meet.
      const band = Math.floor((y / waterRow) * (bands - 1) + 0.5 + (bayer(x, y) - 0.5) * 0.7);
      let rgb = gradient(c.sky, band / (bands - 1));

      const d = Math.hypot(x + 0.5 - sunX, y + 0.5 - sunY);
      if (d <= radius) {
        rgb = c.sunDisc;
      } else if (d < glowRadius) {
        const f = (1 - d / glowRadius) ** 2;
        rgb = mixRgb(rgb, c.sunGlow, (Math.floor(f * 4 + bayer(x, y)) / 4) * 0.85);
      }
      buffer.set(x, y, pack(rgb), MAT.AIR);
    }
  }

  // A few stars in the darker part of the sky, in fixed pseudo-random places.
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(random() * w);
    const y = Math.floor(random() * waterRow * 0.42);
    const sky = gradient(c.sky, y / waterRow);
    buffer.set(x, y, pack(mixRgb(sky, c.star, 0.45 + random() * 0.4)), MAT.AIR);
  }

  // Two rows of hills in silhouette.
  const hills = [
    [c.hillFar, (x) => 9 + 6 * Math.sin(x * 0.03 + 0.6) + 2.5 * Math.sin(x * 0.078 + 2)],
    [c.hillNear, (x) => 3 + 3.5 * Math.sin(x * 0.043 + 3.4) + 1.5 * Math.sin(x * 0.11 + 1)],
  ];
  for (const [rgb, height] of hills) {
    const color = pack(rgb);
    for (let x = 0; x < w; x++) {
      for (let y = waterRow - Math.round(height(x)); y < waterTop; y++) buffer.set(x, y, color, MAT.AIR);
    }
  }

  const water = pack(c.water);
  for (let y = waterTop; y < h; y++) buffer.hline(0, w - 1, y, water, MAT.WATER);
}

export function drawClouds(buffer, sprites, t, waterRow) {
  const span = buffer.w + 60;
  CLOUDS.forEach((cloud, i) => {
    const x = Math.floor((cloud.x * span + t * cloud.speed) % span) - 30;
    buffer.blit(sprites[i], x, Math.round(waterRow * cloud.y));
  });
}
