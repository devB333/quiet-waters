import { buildBackdrop, drawClouds } from './draw/backdrop.js';
import { drawBoat } from './draw/boat.js';
import { drawCue, drawDroplets, drawRipples, drawSparkle } from './draw/effects.js';
import { drawMeter } from './draw/meter.js';
import { drawRod, drawTackle } from './draw/tackle.js';
import { drawWater } from './draw/water.js';
import { FlatPresenter } from './light/FlatPresenter.js';
import { GiLighting } from './light/GiLighting.js';
import { PixelBuffer, pack } from './pixel/PixelBuffer.js';
import { buildSprites } from './pixel/sprites.js';
import { DUSK } from './scene.js';

// Owns the canvas. Each frame it draws the scene, unlit, into a small pixel buffer
// (colour + material per pixel), then hands that to the lighting pass to light and
// show. It draws whatever pose the rig is in and holds no gameplay state.
export class Renderer {
  constructor(canvas, { config, quality, rig, scene = DUSK }) {
    this.canvas = canvas;
    this.config = config;
    this.rig = rig;
    this.scene = scene;
    this.sprites = buildSprites(scene);
    this.colors = Object.fromEntries(
      Object.entries(scene.colors).filter(([, v]) => typeof v[0] === 'number').map(([k, v]) => [k, pack(v)]),
    );
    this.presenter = GiLighting.create(canvas, scene.lighting, quality) ?? new FlatPresenter(canvas);

    this.layout = { unit: 1, waterRow: 0, waterTop: 0, sunX: 0, sunY: 0, surface: new Int16Array(0) };
    this.view = { w: config.width, h: 0, waterY: 0, scale: config.scale, boatX: config.boatX, bobberX: config.bobberX };
    this.lamp = { x: 0, y: 0 };
    this.frame = { sunX: 0, sunY: 0, lampX: 0, lampY: 0, lampLevel: 1, horizon: 0 };

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  // The frame has a fixed width in pixels and a height that follows the screen's
  // aspect ratio; CSS scales it up with hard edges. The rig keeps working in its own
  // logical units, `unit` pixels each.
  resize() {
    const { canvas, config, layout, view, scene } = this;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    if (!cssW || !cssH) return;

    const w = config.pixelWidth;
    const h = Math.max(120, Math.round((w * cssH) / cssW));
    if (this.buffer && this.buffer.w === w && this.buffer.h === h) return;
    canvas.width = w;
    canvas.height = h;

    layout.unit = w / config.width;
    layout.waterRow = Math.round(h * config.horizon);
    layout.waterTop = layout.waterRow + 6; // the waves never reach below this row
    layout.sunX = Math.round(w * scene.sun.x) + 0.5;
    layout.sunY = layout.waterRow - scene.sun.aboveHorizon + 0.5;
    layout.surface = new Int16Array(w);

    this.buffer = new PixelBuffer(w, h);
    this.buffer.foam = this.colors.crest;
    this.backdrop = new PixelBuffer(w, h);
    buildBackdrop(this.backdrop, layout, scene);
    this.presenter.resize(w, h);

    view.h = h / layout.unit;
    view.waterY = layout.waterRow / layout.unit;
    this.rig.layout(view);
  }

  draw() {
    const { buffer, layout, colors, sprites, rig, frame, scene } = this;
    if (!buffer) return;
    const t = rig.time;

    buffer.copyFrom(this.backdrop);
    drawClouds(buffer, sprites.clouds, t, layout.waterRow);
    drawWater(buffer, layout, colors, rig, t);
    drawBoat(buffer, layout, colors, sprites, rig, t, this.lamp);
    drawRod(buffer, layout, colors, rig);
    drawTackle(buffer, layout, colors, sprites, rig);
    drawRipples(buffer, layout, colors, rig);
    drawDroplets(buffer, layout, colors, rig);
    drawSparkle(buffer, layout, colors, rig);
    drawCue(buffer, layout, sprites, rig);
    drawMeter(buffer, layout, colors, rig);

    const flicker = scene.lighting.lamp.flicker * rig.motion;
    frame.sunX = layout.sunX;
    frame.sunY = layout.sunY;
    frame.lampX = this.lamp.x;
    frame.lampY = this.lamp.y;
    frame.lampLevel = 1 + flicker * (0.6 * Math.sin(t * 11) + 0.4 * Math.sin(t * 6.3));
    frame.horizon = layout.waterRow;
    this.presenter.render(buffer, frame);
  }
}
