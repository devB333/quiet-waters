// The title screen: shown over the scene when the page loads, gone after the first tap.
// The page starts with the "on-title" class on the stage; the stylesheet shows the
// title and hides the HUD while that class is there.
export class TitleScreen {
  constructor(root) {
    this.root = root;
  }

  get visible() {
    return this.root.classList.contains('on-title');
  }

  dismiss() {
    this.root.classList.remove('on-title');
  }
}
