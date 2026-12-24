// The player's progress. Everything that should survive a restart belongs here, so
// persistence later is "new GameState(savedData)" on load and "toJSON()" on save.
export class GameState {
  constructor(data = {}) {
    this.fishCaught = data.fishCaught ?? 0;
    this.fishMissed = data.fishMissed ?? 0;
  }

  recordCatch(_fish) {
    // An inventory or collection would store the fish here.
    this.fishCaught += 1;
  }

  recordMiss() {
    this.fishMissed += 1;
  }

  toJSON() {
    return { fishCaught: this.fishCaught, fishMissed: this.fishMissed };
  }
}
