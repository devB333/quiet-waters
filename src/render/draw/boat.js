import { MAT } from '../pixel/PixelBuffer.js';
import { BOAT_ORIGIN, LAMP } from '../pixel/sprites.js';

// Draws the boat and returns where its lantern ended up, for the lighting pass.
export function drawBoat(buffer, layout, colors, sprites, rig, t, lampOut) {
  const { unit, surface } = layout;
  const x = Math.round(rig.boat.x * unit);
  const y = Math.round(rig.boat.y * unit);
  const slope = Math.tan(rig.boat.angle);

  buffer.blitSheared(sprites.boat, x - BOAT_ORIGIN.x, y - BOAT_ORIGIN.y, BOAT_ORIGIN.x, slope, surface);

  lampOut.x = x + LAMP.x;
  lampOut.y = y + LAMP.y + Math.round(LAMP.x * slope);

  // The flame's bright core hops about a little.
  const hop = Math.floor(t * 9) % 4;
  if (hop === 1) buffer.set(lampOut.x, lampOut.y - 1, colors.flameCore, MAT.GLOW);
  else if (hop === 3) buffer.set(lampOut.x, lampOut.y, colors.flame, MAT.GLOW);
}
