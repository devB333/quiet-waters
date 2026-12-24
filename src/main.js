import { FishingRig } from './animation/FishingRig.js';
import { CONFIG } from './config.js';
import { EventBus } from './core/EventBus.js';
import { FishingGame } from './game/FishingGame.js';
import { GameState } from './game/GameState.js';
import { Input } from './input/Input.js';
import { Renderer } from './render/Renderer.js';
import { Hud } from './ui/Hud.js';
import { TitleScreen } from './ui/TitleScreen.js';

const stage = document.getElementById('stage');
const canvas = document.getElementById('scene');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const events = new EventBus();
const gameState = new GameState(); // persistence later: new GameState(loadedData)
const game = new FishingGame({ config: CONFIG.fishing, events, gameState });
const rig = new FishingRig({
  game,
  events,
  motion: reducedMotion ? CONFIG.view.reducedMotionScale : 1,
});
const renderer = new Renderer(canvas, { config: CONFIG.view, quality: CONFIG.lighting, rig });
const hud = new Hud(stage, { events, gameState, config: CONFIG.ui });
hud.showHintFor(game.state);

// The first tap leaves the title screen; every tap after that plays the game.
const title = new TitleScreen(stage);
new Input(stage, () => {
  if (title.visible) title.dismiss();
  else game.action();
});

const MAX_STEP = 1 / 30; // after a stall or a hidden tab, slow down rather than jump ahead
let last = performance.now();

function frame(now) {
  // Never negative: a frame's timestamp can be slightly earlier than the clock read above.
  const dt = Math.max(0, Math.min((now - last) / 1000, MAX_STEP));
  last = now;
  game.update(dt);
  rig.update(dt);
  renderer.draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
