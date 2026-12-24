// Generic finite state machine. Each state is a plain object with optional
// enter(data), update(dt), exit() and any extra handlers the owner wants to call.
export class StateMachine {
  constructor(states, { onChange } = {}) {
    this.states = states;
    this.onChange = onChange;
    this.current = null;
    this.name = null;
    this.time = 0; // seconds spent in the current state
  }

  transition(name, data) {
    const next = this.states[name];
    if (!next) throw new Error(`Unknown state: ${name}`);
    const from = this.name;
    this.current?.exit?.();
    this.current = next;
    this.name = name;
    this.time = 0;
    this.onChange?.(name, from);
    next.enter?.(data);
  }

  update(dt) {
    this.time += dt;
    this.current?.update?.(dt);
  }
}
