import { MAT } from '../pixel/PixelBuffer.js';

const STEP = Math.PI / 12; // fish turn in 15-degree steps so their pixels do not crawl

export function drawRod(buffer, layout, colors, rig) {
  const u = layout.unit;
  const { rodButt: b, rodMid: m, tip } = rig;
  buffer.curve(b.x * u, b.y * u, m.x * u, m.y * u, tip.x * u, tip.y * u, colors.rod, MAT.THIN);

  // Grip: the first stretch of the rod is two pixels thick.
  const gx = Math.round(b.x * u);
  const gy = Math.round(b.y * u);
  const hx = Math.round((b.x + (m.x - b.x) * 0.32) * u);
  const hy = Math.round((b.y + (m.y - b.y) * 0.32) * u);
  buffer.line(gx, gy, hx, hy, colors.rodGrip, MAT.THIN);
  buffer.line(gx, gy + 1, hx, hy + 1, colors.rodGrip, MAT.THIN);
}

export function drawTackle(buffer, layout, colors, sprites, rig) {
  const u = layout.unit;
  const { tip, bobber, line, fish } = rig;
  const bx = Math.round(bobber.x * u);
  const by = Math.round(bobber.y * u);
  const tx = Math.round(tip.x * u);
  const ty = Math.round(tip.y * u);
  const topY = by - 4;

  // Line from the rod tip to the top of the bobber, sagging when slack.
  buffer.curve(tx, ty, (tx + bx) / 2, (ty + topY) / 2 + line.sag * u, bx, topY, colors.line, MAT.THIN, 16);

  if (fish.visible) {
    const fx = Math.round(fish.x * u);
    const fy = Math.round(fish.y * u);
    buffer.line(bx, by + 2, fx, fy, colors.line, MAT.THIN);
    const frames = sprites.fish(fish.spec);
    const frame = frames[fish.wag > 0 ? 1 : 0];
    const angle = Math.round(fish.angle / STEP) * STEP;
    buffer.blitRotated(frame, fx, fy, angle, 0.5, frame.mouthY, layout.surface);
  }

  buffer.blit(sprites.bobber, bx - 2, by - 4, layout.surface);
}
