// Fallback for browsers without WebGL2: shows the frame's surface colours unlit.
// The game stays fully playable; it just loses the lighting.
export class FlatPresenter {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.image = null;
  }

  resize(w, h) {
    this.image = this.ctx.createImageData(w, h);
  }

  render(buffer) {
    this.image.data.set(buffer.bytes);
    this.ctx.putImageData(this.image, 0, 0);
  }
}
