import { FishingState } from '../game/FishingGame.js';

const withArticle = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name.toLowerCase()}`;

function catchMessage(fish) {
  if (fish.rarity === 'legendary') return `Legendary catch: ${withArticle(fish.name)}!`;
  if (fish.rarity === 'rare') return `Rare catch: ${withArticle(fish.name)}!`;
  return `Caught ${withArticle(fish.name)}!`;
}

// The DOM overlay: catch counter, a small toast, and first-time hints.
// It only listens to game events; it never changes the game.
export class Hud {
  #toastTimer = 0;

  constructor(root, { events, gameState, config }) {
    this.config = config;
    this.gameState = gameState;
    this.countEl = root.querySelector('#count');
    this.counterEl = root.querySelector('#counter');
    this.toastEl = root.querySelector('#toast');
    this.hintEl = root.querySelector('#hint');

    this.countEl.textContent = gameState.fishCaught;

    events.on('state', ({ to }) => this.showHintFor(to));
    events.on('bite', () => {
      if (config.haptics) navigator.vibrate?.(20);
    });
    events.on('caught', ({ fish, total }) => {
      this.countEl.textContent = total;
      this.#restartAnimation(this.counterEl, 'bump');
      this.toast(catchMessage(fish), 'good');
    });
    events.on('tug', () => {
      if (config.haptics) navigator.vibrate?.(15);
    });
    events.on('missed', ({ reason }) => {
      this.toast(reason === 'struggle' ? 'It broke free…' : 'It got away…', 'soft');
    });
    events.on('reelEarly', ({ spooked }) => {
      if (spooked) this.toast('Too soon…', 'soft');
    });
  }

  showHintFor(state) {
    let text = '';
    if (this.gameState.fishCaught < this.config.hintCatches) {
      if (state === FishingState.Idle) text = 'Tap to cast';
      else if (state === FishingState.FishBiting) text = 'Tap to hook it!';
      else if (state === FishingState.Struggling) text = 'Tap in the gold';
    }
    if (text) this.hintEl.textContent = text;
    this.hintEl.classList.toggle('show', text !== '');
  }

  toast(text, tone) {
    const el = this.toastEl;
    el.textContent = text;
    el.dataset.tone = tone;
    el.classList.add('show');
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => el.classList.remove('show'), this.config.toastDuration * 1000);
  }

  #restartAnimation(el, className) {
    el.classList.remove(className);
    void el.offsetWidth; // force a reflow so the animation plays again
    el.classList.add(className);
  }
}
