import { MAT, mixRgb, pack } from './PixelBuffer.js';

// A small image with a material per pixel. Colour 0 is transparent.
export class Sprite {
  constructor(w, h, wetTint = [0, 0, 0]) {
    this.w = w;
    this.h = h;
    this.wetTint = wetTint;
    this.color = new Uint32Array(w * h);
    this.wet = new Uint32Array(w * h); // colour when under water
    this.mat = new Uint8Array(w * h);
  }

  set(x, y, rgb, mat = MAT.SOLID) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    this.color[i] = pack(rgb);
    this.wet[i] = pack(mixRgb(rgb, this.wetTint, 0.55));
    this.mat[i] = mat;
  }

  // Copy another sprite's opaque pixels onto this one.
  stamp(other, x, y) {
    for (let sy = 0; sy < other.h; sy++) {
      for (let sx = 0; sx < other.w; sx++) {
        const si = sy * other.w + sx;
        const dx = x + sx;
        const dy = y + sy;
        if (other.color[si] === 0 || dx < 0 || dy < 0 || dx >= this.w || dy >= this.h) continue;
        const di = dy * this.w + dx;
        this.color[di] = other.color[si];
        this.wet[di] = other.wet[si];
        this.mat[di] = other.mat[si];
      }
    }
  }

  // Build from rows of characters. legend maps a character to { rgb, mat }; '.' is empty.
  static fromRows(rows, legend, wetTint) {
    const w = rows[0].length;
    const sprite = new Sprite(w, rows.length, wetTint);
    rows.forEach((row, y) => {
      if (row.length !== w) throw new Error(`Sprite row ${y} is ${row.length} wide, expected ${w}`);
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.') continue;
        const entry = legend[ch];
        if (!entry) throw new Error(`Sprite uses unknown character "${ch}"`);
        sprite.set(x, y, entry.rgb, entry.mat ?? MAT.SOLID);
      }
    });
    return sprite;
  }
}
