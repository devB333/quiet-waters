import { MAT } from '../pixel/PixelBuffer.js';

const WIDTH = 9; // outer width of the meter, frame included
const HEIGHT = 60;
const PIP = 3;

function rect(buffer, x, y, w, h, color) {
  for (let row = y; row < y + h; row++) buffer.hline(x, x + w - 1, row, color, MAT.GLOW);
}

// The struggle meter: a tall bar in the sky at the right, with a gold zone, a marker
// that slides up and down, and one pip per tug needed. Drawn as GLOW so it reads as
// interface, unaffected by the scene's lighting.
export function drawMeter(buffer, layout, colors, rig) {
  const meter = rig.meter;
  if (!meter.visible) return;

  const x = buffer.w - 20;
  const y = Math.max(30, layout.waterRow - 112);
  const innerTop = y + 1;
  const innerH = HEIGHT - 2;
  const toRow = (v) => innerTop + innerH - 1 - Math.round(Math.min(Math.max(v, 0), 1) * (innerH - 1));

  // The frame flashes white on a good tug and red on a bad one, and stays red once
  // the next bad tug would lose the fish.
  let frame = colors.meterFrame;
  if (meter.good > 0) frame = colors.meterGood;
  else if (meter.bad > 0 || meter.misses >= meter.allowed) frame = colors.meterBad;

  rect(buffer, x - 1, y - 1, WIDTH + 2, HEIGHT + 2, colors.meterEdge);
  rect(buffer, x, y, WIDTH, HEIGHT, frame);
  rect(buffer, x + 1, innerTop, WIDTH - 2, innerH, colors.meterBack);

  const zoneTop = toRow(meter.zoneCenter + meter.zoneSize / 2);
  const zoneBottom = toRow(meter.zoneCenter - meter.zoneSize / 2);
  rect(buffer, x + 1, zoneTop, WIDTH - 2, zoneBottom - zoneTop + 1, meter.good > 0 ? colors.meterGood : colors.meterZone);

  // Marker: a bar wider than the meter, outlined so it shows against any sky.
  const markerRow = toRow(meter.marker);
  rect(buffer, x - 3, markerRow - 1, WIDTH + 6, 4, colors.meterEdge);
  rect(buffer, x - 2, markerRow, WIDTH + 4, 2, colors.meterMarker);

  // Pips: one per tug needed, filled as tugs land.
  const pipsWidth = meter.needed * PIP + (meter.needed - 1);
  const pipsX = x + Math.floor(WIDTH / 2) - Math.floor(pipsWidth / 2);
  const pipsY = y + HEIGHT + 5; // clear of the marker when it is at the bottom
  rect(buffer, pipsX - 1, pipsY - 1, pipsWidth + 2, PIP + 2, colors.meterEdge);
  for (let i = 0; i < meter.needed; i++) {
    rect(buffer, pipsX + i * (PIP + 1), pipsY, PIP, PIP, i < meter.tugs ? colors.meterZone : colors.meterPipEmpty);
  }
}
