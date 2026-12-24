import { FishingState as S } from '../game/FishingGame.js';
import { Effects } from './Effects.js';
import { clamp, easeInCubic, easeInOutCubic, easeOutCubic, lerp, spring } from './easing.js';
import { FRONT_DROP, waveOffset } from './waves.js';

const DEG = Math.PI / 180;

// Rod geometry in boat-local units (origin: boat centre at the waterline, y up is negative).
export const ROD = { length: 92, handX: 8, handY: -30, butt: 9 };

const DANGLE = 20; // line left out when the bobber hangs from the rod tip
const RELEASE = 0.45; // point in the cast where the bobber leaves the rod
const CAST_ARC = 55; // extra height of the bobber's flight
export const BOBBER = { radius: 4.6, stem: 5 };

// Rod angle through a cast: wind back, whip forward, settle.
function castAngle(p) {
  if (p < 0.33) return lerp(-58, -116, easeOutCubic(p / 0.33));
  if (p < 0.52) return lerp(-116, -22, easeInOutCubic((p - 0.33) / 0.19));
  return lerp(-22, -36, easeOutCubic((p - 0.52) / 0.48));
}

// Animation state for the whole scene. Reads the game (never writes to it), reacts
// to its events, and exposes poses in screen units for the renderer to draw.
export class FishingRig {
  constructor({ game, events, motion = 1 }) {
    this.game = game;
    this.motion = motion; // scales idle sway and shake; lowered for reduced motion
    this.effects = new Effects();
    this.time = 0;

    this.scale = 1;
    this.waterY = 0;
    this.bobberX = 0;
    this.surfaceY = 0; // water height at the bobber

    this.boat = { x: 0, y: 0, angle: 0 };
    this.rod = { bx: 0, by: 0, cx: 0, cy: 0, tx: 0, ty: 0 }; // boat-local butt, bend point, tip
    this.tip = { x: 0, y: 0 }; // rod tip, butt and bend point on screen
    this.rodButt = { x: 0, y: 0 };
    this.rodMid = { x: 0, y: 0 };
    this.bobber = { x: 0, y: 0, tilt: 0, radius: 0, stem: 0 };
    this.line = { sag: 0 };
    this.fish = { visible: false, x: 0, y: 0, angle: 0, wag: 0, spec: null };
    this.cue = { alpha: 0, t: 0, x: 0, y: 0 }; // the "!" shown while a fish bites
    this.celebrate = 1; // 0..1 sparkle progress after a catch; 1 = finished
    // The struggle meter as it should be drawn. good/bad/hold are short countdowns:
    // a flash after a good or bad tug, and a moment on screen after the struggle ends.
    this.meter = {
      visible: false, marker: 0, zoneCenter: 0.5, zoneSize: 0.3, tugs: 0, needed: 1, misses: 0, allowed: 0,
      good: 0, bad: 0, hold: 0,
    };
    this.headShift = 0;

    this.rodAngle = { x: -58, v: 0 }; // degrees
    this.rodBend = { x: 0, v: 0 };
    this.kick = { x: 0, v: 0 }; // extra boat rock from casting and hooking
    this.dip = { x: 0, v: 0 }; // how far the bobber is pulled under
    this.swing = 0;
    this.floatT = 0;
    this.prevTipX = 0;
    this.released = false;
    this.castFrom = { x: 0, y: 0 };
    this.reelFrom = { x: 0, y: 0 };
    this.biteRipple = 0;
    this.pull = { x: 0, v: 0 }; // 0..1: how far the struggle has dragged the fish toward the boat
    this.thrash = 0;

    events.on('state', ({ to }) => {
      if (to === S.Reeling) {
        this.reelFrom.x = this.bobber.x;
        this.reelFrom.y = this.bobber.y;
      }
    });
    events.on('cast', () => {
      this.released = false;
      this.kick.v -= 0.25;
      this.pull.x = 0;
      this.pull.v = 0;
    });
    events.on('struggleStart', () => {
      this.thrash = 0;
      this.meter.good = 0;
      this.meter.bad = 0;
    });
    events.on('tug', ({ count }) => {
      this.meter.tugs = count;
      this.meter.good = 0.22;
      this.rodAngle.v -= 320; // yank the rod up
      this.kick.v += 0.3;
      this.effects.splash(this.bobber.x, this.surfaceY, 8, 0.9);
      this.effects.ripple(this.bobber.x, 1.1);
    });
    events.on('tugMiss', ({ misses }) => {
      this.meter.misses = misses;
      this.meter.bad = 0.3;
      this.rodBend.v -= 60; // the line goes slack for a moment
    });
    events.on('struggleWon', () => {
      this.meter.hold = 0.35;
    });
    events.on('landed', () => {
      this.floatT = 0;
      this.dip.x = 0;
      this.dip.v = 95;
      this.effects.splash(this.bobberX, this.surfaceY, 6, 0.7);
      this.effects.ripple(this.bobberX, 1);
    });
    events.on('nibble', () => {
      this.dip.v += 60;
      this.effects.ripple(this.bobber.x, 0.5, 0.9);
    });
    events.on('bite', () => {
      this.dip.v += 110;
      this.cue.t = 0;
      this.biteRipple = 0;
    });
    events.on('missed', ({ reason }) => {
      this.effects.ripple(this.bobber.x, 0.8);
      if (reason === 'struggle') {
        this.meter.hold = 0.35;
        this.effects.splash(this.bobber.x, this.surfaceY, 6, 0.8);
      }
    });
    events.on('hooked', () => {
      this.kick.v += 0.35;
      this.effects.splash(this.bobber.x, this.surfaceY, 12, 1);
      this.effects.ripple(this.bobber.x, 1.3);
    });
    events.on('caught', () => {
      this.celebrate = 0;
    });
  }

  // Called by the renderer whenever the screen size changes.
  layout(view) {
    this.scale = view.scale;
    this.waterY = view.waterY;
    this.boat.x = view.w * view.boatX;
    this.bobberX = view.w * view.bobberX;
    this.bobber.radius = BOBBER.radius * view.scale;
    this.bobber.stem = BOBBER.stem * view.scale;
    this.update(0);
  }

  update(dt) {
    const g = this.game;
    const state = g.state;
    const p = g.progress;
    const m = this.motion;
    const k = this.scale;
    const t = (this.time += dt);

    // Boat: rides the near water surface and tilts with its slope.
    const bx = this.boat.x;
    const left = waveOffset(bx - 45, t, 1);
    const right = waveOffset(bx + 45, t, 1);
    spring(this.kick, 0, 40, 0.3, dt);
    this.boat.y = this.waterY + FRONT_DROP - 2 + (left + right) * 0.4;
    this.boat.angle = (((right - left) / 90) * 0.8 + 0.02 * Math.sin(t * 0.8)) * m + this.kick.x;

    // Rod: each state sets a target pose and a spring carries the rod there.
    const hooked = g.fish;
    let target = -58;
    let bend = 0;
    let stiffness = 80;
    switch (state) {
      case S.Idle:
        target = -58 + 1.5 * Math.sin(t * 1.1) * m;
        break;
      case S.Casting:
        target = castAngle(p);
        stiffness = 520;
        break;
      case S.Waiting:
        target = -36 + 1.2 * Math.sin(t * 0.8) * m;
        break;
      case S.FishBiting:
        target = -27 + 2.5 * Math.sin(t * 34) * m;
        bend = 9;
        stiffness = 200;
        break;
      case S.Struggling:
        target = -31 + (3.5 * Math.sin(t * 23) + 2 * Math.sin(t * 37)) * m;
        bend = 13 + 3 * Math.sin(t * 19) * m;
        stiffness = 220;
        break;
      case S.Reeling:
        if (hooked) {
          target = lerp(-34, -80, easeInOutCubic(p)) + 2 * Math.sin(t * 30) * (1 - p) * m;
          bend = 12 * (1 - p * 0.7);
          stiffness = 200;
        } else {
          target = lerp(-36, -58, easeInOutCubic(p));
          stiffness = 140;
        }
        break;
      case S.FishCaught:
        target = -80 + Math.sin(t * 1.3) * m;
        bend = 4;
        break;
    }
    spring(this.rodAngle, target, stiffness, 0.8, dt);
    spring(this.rodBend, bend, 160, 0.5, dt);
    this.headShift = clamp((this.rodAngle.x + 58) * -0.03, -1.5, 2);

    const a = this.rodAngle.x * DEG;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rod = this.rod;
    rod.bx = ROD.handX - ca * ROD.butt;
    rod.by = ROD.handY - sa * ROD.butt;
    rod.cx = ROD.handX + ca * ROD.length * 0.6;
    rod.cy = ROD.handY + sa * ROD.length * 0.6;
    rod.tx = ROD.handX + ca * ROD.length - sa * this.rodBend.x;
    rod.ty = ROD.handY + sa * ROD.length + ca * this.rodBend.x;
    this.#toScreen(rod.tx, rod.ty, this.tip);
    this.#toScreen(rod.bx, rod.by, this.rodButt);
    this.#toScreen(rod.cx, rod.cy, this.rodMid);

    // Where the bobber hangs when the line is reeled in; it trails the rod tip a little.
    const tipVx = dt > 0 ? (this.tip.x - this.prevTipX) / dt : 0;
    this.prevTipX = this.tip.x;
    const swingTarget = clamp(-tipVx * 0.02, -10, 10) + 1.5 * Math.sin(t * 1.6) * m;
    this.swing += (swingTarget - this.swing) * Math.min(1, dt * 6);
    const dangleX = this.tip.x + this.swing;
    const dangleY = this.tip.y + (DANGLE + BOBBER.stem + BOBBER.radius) * k;

    // Where the bobber floats.
    const biting = state === S.FishBiting;
    const struggling = state === S.Struggling;
    const st = g.struggle;
    this.surfaceY = this.waterY + FRONT_DROP + waveOffset(this.bobberX, t, 1);
    const dipTarget = biting ? 8 * k : struggling ? (6 + 2.5 * Math.sin(t * 17)) * k : 0;
    spring(this.dip, dipTarget, 200, biting || struggling ? 0.45 : 0.3, dt);
    // Each good tug drags the fish a step closer to the boat.
    spring(this.pull, struggling ? st.tugs / st.needed : 0, 50, 0.7, dt);
    const pullReach = (this.bobberX - this.boat.x) * 0.3;
    this.floatT += dt;
    const restY = this.surfaceY - 1.5;

    const bob = this.bobber;
    let sag = 0;
    bob.tilt = 0;
    switch (state) {
      case S.Idle:
      case S.FishCaught:
        bob.x = dangleX;
        bob.y = dangleY;
        break;
      case S.Casting:
        if (p < RELEASE) {
          bob.x = dangleX;
          bob.y = dangleY;
        } else {
          if (!this.released) {
            this.released = true;
            this.castFrom.x = bob.x;
            this.castFrom.y = bob.y;
          }
          const u = (p - RELEASE) / (1 - RELEASE);
          bob.x = lerp(this.castFrom.x, this.bobberX, u);
          bob.y = lerp(this.castFrom.y, restY, u) - CAST_ARC * k * 4 * u * (1 - u);
          sag = -9 * k * Math.sin(Math.PI * u); // the line trails behind in a slight upward bow
        }
        break;
      case S.Waiting:
      case S.FishBiting:
      case S.Struggling: {
        let shake = 0;
        if (struggling) shake = 3 * Math.sin(t * 21) + 2 * Math.sin(t * 33);
        else if (biting) shake = 1.4 * Math.sin(t * 29);
        bob.x = this.bobberX - this.pull.x * pullReach + (2 * Math.sin(this.floatT * 0.6) + shake) * m;
        bob.y = restY + this.dip.x;
        bob.tilt = (0.1 * Math.sin(t * 1.3) + (biting || struggling ? 0.22 * Math.sin(t * 27) : 0)) * m;
        sag = biting || struggling ? 0 : 20 * k;
        break;
      }
      case S.Reeling:
        bob.x = lerp(this.reelFrom.x, dangleX, easeInOutCubic(p));
        bob.y = lerp(this.reelFrom.y, dangleY, easeInCubic(p));
        break;
    }
    // The line snaps taut quickly and slackens slowly.
    this.line.sag += (sag - this.line.sag) * Math.min(1, dt * (sag < this.line.sag ? 16 : 3));

    // The fish on the line.
    const fish = this.fish;
    fish.visible = !!hooked && (struggling || state === S.Reeling || state === S.FishCaught);
    if (fish.visible) {
      fish.spec = hooked;
      fish.x = bob.x;
      fish.y = bob.y + bob.radius + 5 * k;
      if (struggling) {
        // Thrashing just under the surface.
        fish.angle = 0.2 + (0.45 * Math.sin(t * 12) + 0.2 * Math.sin(t * 29)) * m;
        fish.wag = Math.sin(t * 30);
      } else if (state === S.Reeling) {
        fish.angle = lerp(0.35, Math.PI / 2, easeInOutCubic(p)) + 0.3 * Math.sin(t * 24) * (1 - p * 0.5) * m;
        fish.wag = 0.5 * Math.sin(t * 30);
      } else {
        const settle = Math.max(0.2, 1 - g.stateTime);
        fish.angle = Math.PI / 2 + 0.16 * Math.sin(t * 15) * settle * m - this.swing * 0.02;
        fish.wag = 0.5 * Math.sin(t * 18) * settle;
      }
    }

    // Bite cue and bite ripples.
    const cue = this.cue;
    cue.t += dt;
    cue.alpha += ((biting ? 1 : 0) - cue.alpha) * Math.min(1, dt * 14);
    cue.x = this.bobberX;
    cue.y = this.surfaceY - 30 * k;
    if (biting && (this.biteRipple -= dt) <= 0) {
      this.biteRipple = 0.4;
      this.effects.ripple(bob.x, 0.6, 0.9);
    }

    // Struggle: the fish churns the water, and the meter follows the game.
    const meter = this.meter;
    if (struggling) {
      if ((this.thrash -= dt) <= 0) {
        this.thrash = 0.32;
        this.effects.splash(bob.x, this.surfaceY, 2, 0.6);
        this.effects.ripple(bob.x, 0.7, 0.9);
      }
      meter.marker = st.marker;
      meter.zoneCenter = st.zoneCenter;
      meter.zoneSize = st.zoneSize;
      meter.tugs = st.tugs;
      meter.needed = st.needed;
      meter.misses = st.misses;
      meter.allowed = st.allowed;
    }
    meter.good = Math.max(0, meter.good - dt);
    meter.bad = Math.max(0, meter.bad - dt);
    meter.hold = Math.max(0, meter.hold - dt);
    meter.visible = struggling || meter.hold > 0;

    if (this.celebrate < 1) this.celebrate = Math.min(1, this.celebrate + dt / 0.7);
    this.effects.update(dt);
  }

  #toScreen(lx, ly, out) {
    const { x, y, angle } = this.boat;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    out.x = x + (lx * c - ly * s) * this.scale;
    out.y = y + (lx * s + ly * c) * this.scale;
  }
}
