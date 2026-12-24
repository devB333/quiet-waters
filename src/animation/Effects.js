// Fixed pools of ripples and water droplets, so nothing is allocated during play.
export class Effects {
  constructor(maxRipples = 10, maxDroplets = 32) {
    this.ripples = Array.from({ length: maxRipples }, () => ({
      active: false, x: 0, size: 1, age: 0, life: 1,
    }));
    this.droplets = Array.from({ length: maxDroplets }, () => ({
      active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 1,
    }));
  }

  ripple(x, size = 1, life = 1.2) {
    const r = this.ripples.find((p) => !p.active);
    if (!r) return;
    r.active = true;
    r.x = x;
    r.size = size;
    r.age = 0;
    r.life = life;
  }

  splash(x, y, count, power = 1) {
    for (const d of this.droplets) {
      if (count <= 0) break;
      if (d.active) continue;
      count -= 1;
      d.active = true;
      d.x = x;
      d.y = y;
      d.vx = (Math.random() - 0.5) * 90 * power;
      d.vy = -(70 + Math.random() * 90) * power;
      d.age = 0;
      d.life = 0.5 + Math.random() * 0.3;
    }
  }

  update(dt) {
    for (const r of this.ripples) {
      if (r.active && (r.age += dt) >= r.life) r.active = false;
    }
    for (const d of this.droplets) {
      if (!d.active) continue;
      d.vy += 520 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if ((d.age += dt) >= d.life) d.active = false;
    }
  }
}
