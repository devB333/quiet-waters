import { FRONT_DROP, waveOffset } from '../../animation/waves.js';
import { MAT } from '../pixel/PixelBuffer.js';

// Light streaks: x and depth as 0..1 fractions, length in pixels, phase.
const GLINTS = [
  [0.06, 0.04, 6, 0.0], [0.22, 0.1, 9, 1.3], [0.41, 0.06, 5, 2.1], [0.58, 0.14, 8, 0.7],
  [0.93, 0.09, 6, 3.0], [0.14, 0.24, 9, 1.9], [0.36, 0.31, 7, 0.4], [0.66, 0.27, 10, 2.6],
  [0.86, 0.36, 8, 1.1], [0.27, 0.48, 9, 3.4], [0.52, 0.56, 11, 0.9], [0.78, 0.64, 9, 2.2],
];

// Slow silhouettes in the deep: depth fraction, speed in pixels per second, start offset.
const SWIMMERS = [
  [0.42, 3.5, 0.2],
  [0.62, -2.5, 0.7],
  [0.8, 3.0, 0.5],
];

// Fills the moving top of the water and records its row per column in layout.surface.
export function drawWater(buffer, layout, colors, rig, t) {
  const { w, h } = buffer;
  const { waterRow, waterTop, surface, unit } = layout;
  const depth = h - waterRow;

  for (let x = 0; x < w; x++) {
    const level = Math.round((rig.waterY + FRONT_DROP + waveOffset((x + 0.5) / unit, t, 1)) * unit);
    surface[x] = level;
    buffer.set(x, level, colors.crest, MAT.WATER);
    for (let y = level + 1; y < waterTop; y++) buffer.set(x, y, colors.water, MAT.WATER);
  }

  for (const [fy, speed, offset] of SWIMMERS) {
    const span = w + 40;
    const travelled = offset * span + t * speed;
    const x = Math.floor(((travelled % span) + span) % span) - 20;
    const y = Math.round(waterRow + depth * fy + 1.5 * Math.sin(t * 0.5 + offset * 9));
    const dir = speed > 0 ? 1 : -1;
    const wag = Math.sin(t * 3 + offset * 20) > 0 ? 1 : 0;
    buffer.hline(x - 3, x + 3, y - 1, colors.swimmer, MAT.WATER);
    buffer.hline(x - 5, x + 5, y, colors.swimmer, MAT.WATER);
    buffer.hline(x - 3, x + 3, y + 1, colors.swimmer, MAT.WATER);
    for (let i = -1; i <= 1; i++) {
      buffer.set(x - dir * 7, y + i + wag, colors.swimmer, MAT.WATER);
      buffer.set(x - dir * 8, y + i * 2 + wag, colors.swimmer, MAT.WATER);
    }
  }

  for (const [fx, fy, len, phase] of GLINTS) {
    if (Math.sin(t * 1.1 + phase * 2) < -0.3) continue;
    const x = Math.round(fx * w + 2 * Math.sin(t * 0.4 + phase));
    const y = Math.round(waterTop + 2 + fy * (depth - 14));
    buffer.hline(x, x + len - 1, y, colors.glint, MAT.WATER);
  }
}
