// Turns touch, mouse and keyboard into a single "action" callback.
export class Input {
  constructor(target, onAction) {
    this.target = target;
    this.onAction = onAction;

    target.addEventListener('pointerdown', this.#onPointerDown);
    target.addEventListener('contextmenu', this.#prevent);
    window.addEventListener('keydown', this.#onKeyDown);
  }

  dispose() {
    this.target.removeEventListener('pointerdown', this.#onPointerDown);
    this.target.removeEventListener('contextmenu', this.#prevent);
    window.removeEventListener('keydown', this.#onKeyDown);
  }

  #prevent = (e) => e.preventDefault();

  #onPointerDown = (e) => {
    // Ignore extra fingers and non-primary mouse buttons.
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    this.onAction();
  };

  #onKeyDown = (e) => {
    if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
    e.preventDefault();
    this.onAction();
  };
}
