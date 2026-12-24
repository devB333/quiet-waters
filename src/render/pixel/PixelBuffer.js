// A low-resolution frame, drawn pixel by pixel with no anti-aliasing. Every pixel has
// a colour (its unlit surface colour) and a material that tells the lighting pass how
// light treats it.
export const MAT = Object.freeze({
  AIR: 0, // backdrop: shown as drawn, light passes through
  WATER: 1, // lit; light passes through but is absorbed with distance
  SOLID: 2, // lit; blocks and bounces light
  GLOW: 3, // shown as drawn at full brightness, light passes through
  THIN: 4, // lit, but too thin to cast a shadow (lines, droplets)
});

export const pack = (rgb) => ((255 << 24) | (rgb[2] << 16) | (rgb[1] << 8) | rgb[0]) >>> 0;

export const mixRgb = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
];

// 4x4 ordered-dither threshold in 0..1. The lighting shader uses the same table.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;

export class PixelBuffer {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.color = new Uint32Array(w * h);
    this.mat = new Uint8Array(w * h);
    this.bytes = new Uint8Array(this.color.buffer); // RGBA view for uploading
    this.foam = 0; // colour of a sprite pixel that sits exactly on the waterline
  }

  copyFrom(other) {
    this.color.set(other.color);
    this.mat.set(other.mat);
  }

  set(x, y, color, mat) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.color[i] = color;
    this.mat[i] = mat;
  }

  matAt(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return MAT.AIR;
    return this.mat[y * this.w + x];
  }

  hline(x0, x1, y, color, mat) {
    if (y < 0 || y >= this.h) return;
    const from = Math.max(0, x0);
    const to = Math.min(this.w - 1, x1);
    for (let i = y * this.w + from, end = y * this.w + to; i <= end; i++) {
      this.color[i] = color;
      this.mat[i] = mat;
    }
  }

  line(x0, y0, x1, y1, color, mat) {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, color, mat);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // Quadratic curve from (x0,y0) to (x2,y2), bending toward (x1,y1).
  curve(x0, y0, x1, y1, x2, y2, color, mat, segments = 14) {
    let px = Math.round(x0);
    let py = Math.round(y0);
    for (let i = 1; i <= segments; i++) {
      const t = i / segments;
      const a = (1 - t) * (1 - t);
      const b = 2 * (1 - t) * t;
      const c = t * t;
      const nx = Math.round(a * x0 + b * x1 + c * x2);
      const ny = Math.round(a * y0 + b * y1 + c * y2);
      this.line(px, py, nx, ny, color, mat);
      px = nx;
      py = ny;
    }
  }

  // surface, when given, holds the water's row for each column: sprite pixels below
  // it take the sprite's "wet" colour, so things look like they sit in the water.
  blit(sprite, x, y, surface = null) {
    for (let sy = 0; sy < sprite.h; sy++) {
      for (let sx = 0; sx < sprite.w; sx++) this.#put(sprite, sx, sy, x + sx, y + sy, surface);
    }
  }

  // Each column slides up or down by a whole pixel: a rocking motion that keeps the
  // pixels crisp, where a true rotation would smear them.
  blitSheared(sprite, x, y, pivotX, slope, surface = null) {
    for (let sx = 0; sx < sprite.w; sx++) {
      const dy = y + Math.round((sx - pivotX) * slope);
      for (let sy = 0; sy < sprite.h; sy++) this.#put(sprite, sx, sy, x + sx, dy + sy, surface);
    }
  }

  // Nearest-neighbour rotation about (pivotX, pivotY) in the sprite, placed at (cx, cy).
  blitRotated(sprite, cx, cy, angle, pivotX, pivotY, surface = null) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const reach = Math.ceil(Math.hypot(sprite.w, sprite.h));
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const sx = Math.floor(cos * dx + sin * dy + pivotX);
        const sy = Math.floor(-sin * dx + cos * dy + pivotY);
        if (sx < 0 || sy < 0 || sx >= sprite.w || sy >= sprite.h) continue;
        this.#put(sprite, sx, sy, cx + dx, cy + dy, surface);
      }
    }
  }

  #put(sprite, sx, sy, x, y, surface) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const si = sy * sprite.w + sx;
    let color = sprite.color[si];
    if (color === 0) return;
    if (surface) {
      if (y > surface[x]) color = sprite.wet[si];
      else if (y === surface[x] && sprite.mat[si] !== MAT.GLOW) color = this.foam;
    }
    const i = y * this.w + x;
    this.color[i] = color;
    this.mat[i] = sprite.mat[si];
  }
}
