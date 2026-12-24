import { easeOutCubic } from '../../animation/easing.js';
import { MAT } from '../pixel/PixelBuffer.js';

// Rings spreading on the surface. Only drawn over water, so they never cover the boat.
export function drawRipples(buffer, layout, colors, rig) {
  const u = layout.unit;
  for (const r of rig.effects.ripples) {
    if (!r.active) continue;
    const e = r.age / r.life;
    const rx = Math.max(2, Math.round((5 + 24 * r.size * easeOutCubic(e)) * rig.scale * u));
    const ry = Math.max(1, Math.round(rx * 0.25));
    const cx = Math.round(r.x * u);
    const column = Math.min(Math.max(cx, 0), buffer.w - 1);
    const cy = layout.surface[column] + 1;
    const gap = e > 0.75 ? 3 : e > 0.45 ? 2 : 1; // the ring breaks up as it fades
    for (let dx = -rx; dx <= rx; dx++) {
      if ((dx + rx) % gap !== 0) continue;
      const dy = Math.round(ry * Math.sqrt(1 - (dx / rx) ** 2));
      for (const y of [cy + dy, cy - dy]) {
        if (buffer.matAt(cx + dx, y) === MAT.WATER) buffer.set(cx + dx, y, colors.ripple, MAT.WATER);
      }
    }
  }
}

export function drawDroplets(buffer, layout, colors, rig) {
  const u = layout.unit;
  for (const d of rig.effects.droplets) {
    if (d.active) buffer.set(Math.round(d.x * u), Math.round(d.y * u), colors.droplet, MAT.THIN);
  }
}

// A ring of short rays around a freshly caught fish.
export function drawSparkle(buffer, layout, colors, rig) {
  const e = rig.celebrate;
  if (e >= 1 || !rig.fish.visible) return;
  const u = layout.unit;
  const cx = Math.round(rig.fish.x * u);
  const cy = Math.round(rig.fish.y * u) + 7;
  const inner = (13 + 15 * easeOutCubic(e)) * rig.scale * u;
  const length = e < 0.5 ? 3 : e < 0.8 ? 2 : 1;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    for (let j = 0; j < length; j++) {
      const x = Math.round(cx + Math.cos(a) * (inner + j));
      const y = Math.round(cy + Math.sin(a) * (inner + j));
      buffer.set(x, y, colors.sparkle, MAT.GLOW);
    }
  }
}

// The "!" bubble above the bobber while a fish is biting.
export function drawCue(buffer, layout, sprites, rig) {
  const cue = rig.cue;
  if (cue.alpha < 0.4) return;
  const u = layout.unit;
  const pop = cue.t < 0.07 ? 2 : cue.t < 0.14 ? -1 : Math.round(Math.sin(cue.t * 9) * 0.8);
  buffer.blit(sprites.cue, Math.round(cue.x * u) - 4, Math.round(cue.y * u) - 6 + pop);
}
