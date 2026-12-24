// Minimal publish/subscribe. Gameplay announces what happened; animation and UI
// listen, so neither needs a reference to the other.
export class EventBus {
  #handlers = new Map();

  on(type, handler) {
    let list = this.#handlers.get(type);
    if (!list) this.#handlers.set(type, (list = []));
    list.push(handler);
    return () => this.off(type, handler);
  }

  off(type, handler) {
    const list = this.#handlers.get(type);
    if (!list) return;
    const i = list.indexOf(handler);
    if (i !== -1) list.splice(i, 1);
  }

  emit(type, payload) {
    const list = this.#handlers.get(type);
    if (!list) return;
    for (let i = 0; i < list.length; i++) list[i](payload);
  }
}
