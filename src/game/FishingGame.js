import { StateMachine } from '../core/StateMachine.js';
import { FISH, pickFish } from './fish.js';

export const FishingState = Object.freeze({
  Idle: 'Idle',
  Casting: 'Casting',
  Waiting: 'Waiting',
  FishBiting: 'FishBiting',
  Struggling: 'Struggling',
  Reeling: 'Reeling',
  FishCaught: 'FishCaught',
});

const randomIn = (rng, range) => range.min + (range.max - range.min) * rng();

// The fishing rules. Knows nothing about pixels, input devices or the DOM: it is
// driven by action() and update(dt), and reports what happened through events:
//   state {to, from} · cast · landed · nibble · bite {fish, window}
//   hooked {fish, reactionTime} · struggleStart {fish, needed} · tug {count, needed}
//   tugMiss {misses, allowed} · struggleWon {fish} · missed {fish, reason: 'late' | 'struggle'}
//   reelEarly {spooked} · caught {fish, total}
export class FishingGame {
  #nextTugAt = 0;
  #lastNibbleAt = -Infinity;
  #tapLockout = 0;
  #markerPhase = 0;
  #markerSpeed = 0;

  constructor({ config, events, gameState, rng = Math.random, fishTable = FISH }) {
    this.config = config; // rod upgrades or weather can later swap or adjust this
    this.events = events;
    this.gameState = gameState;
    this.rng = rng;
    this.fishTable = fishTable;

    this.fish = null; // the fish biting, on the line, or just caught
    this.duration = 0; // length of the current state if it is timed, else 0

    // The struggle meter. marker and zone are positions along the meter, 0 (bottom) to 1 (top).
    this.struggle = { marker: 0, zoneCenter: 0.5, zoneSize: 0.3, tugs: 0, needed: 1, misses: 0, allowed: 0 };

    this.machine = new StateMachine(this.#buildStates(), {
      onChange: (to, from) => events.emit('state', { to, from }),
    });
    this.machine.transition(FishingState.Idle);
  }

  get state() {
    return this.machine.name;
  }

  get stateTime() {
    return this.machine.time;
  }

  // 0..1 through the current state when it is timed, else 0.
  get progress() {
    return this.duration > 0 ? Math.min(1, this.machine.time / this.duration) : 0;
  }

  // The player's single input: a tap.
  action() {
    this.machine.current.action?.();
  }

  update(dt) {
    this.machine.update(dt);
  }

  get markerInZone() {
    const { marker, zoneCenter, zoneSize } = this.struggle;
    return Math.abs(marker - zoneCenter) <= zoneSize / 2;
  }

  // Move the gold zone to a random spot that is clear of the marker, so a tug cannot
  // be repeated by mashing.
  #placeZone() {
    const st = this.struggle;
    const half = st.zoneSize / 2;
    const gap = st.zoneSize * 0.9; // closest the zone's centre may be to the marker
    const below = Math.max(0, st.marker - gap - half); // room for the centre under the marker
    const above = Math.max(0, 1 - half - (st.marker + gap)); // and over it
    if (below + above === 0) {
      st.zoneCenter = st.marker < 0.5 ? 1 - half : half;
      return;
    }
    const roll = this.rng() * (below + above);
    st.zoneCenter = roll < below ? half + roll : st.marker + gap + (roll - below);
  }

  #breakFree() {
    const fish = this.fish;
    this.gameState.recordMiss();
    this.events.emit('missed', { fish, reason: 'struggle' });
    this.machine.transition(FishingState.Waiting);
  }

  #buildStates() {
    const S = FishingState;
    const { events } = this;
    const go = (name, data) => this.machine.transition(name, data);
    const elapsed = () => this.machine.time;

    return {
      [S.Idle]: {
        enter: () => {
          this.fish = null;
          this.duration = 0;
        },
        action: () => go(S.Casting),
      },

      [S.Casting]: {
        enter: () => {
          this.duration = this.config.castDuration;
          events.emit('cast');
        },
        update: () => {
          if (elapsed() < this.duration) return;
          events.emit('landed');
          go(S.Waiting);
        },
      },

      [S.Waiting]: {
        enter: () => {
          this.fish = null;
          this.duration = 0;
          this.#nextTugAt = randomIn(this.rng, this.config.waitTime);
          this.#lastNibbleAt = -Infinity;
        },
        update: () => {
          if (elapsed() < this.#nextTugAt) return;
          if (this.rng() < this.config.biteProbability) {
            go(S.FishBiting, pickFish(this.rng, this.fishTable));
          } else {
            this.#lastNibbleAt = elapsed();
            this.#nextTugAt = elapsed() + randomIn(this.rng, this.config.nibbleRetry);
            events.emit('nibble');
          }
        },
        action: () => {
          const spooked = elapsed() - this.#lastNibbleAt <= this.config.nibbleSpookWindow;
          events.emit('reelEarly', { spooked });
          go(S.Reeling, null);
        },
      },

      [S.FishBiting]: {
        enter: (fish) => {
          this.fish = fish;
          this.duration = this.config.reactionWindow;
          events.emit('bite', { fish, window: this.duration });
        },
        update: () => {
          if (elapsed() < this.duration) return;
          const fish = this.fish;
          this.gameState.recordMiss();
          events.emit('missed', { fish, reason: 'late' });
          go(S.Waiting); // the line stays out; another fish may come along
        },
        action: () => {
          const fish = this.fish;
          events.emit('hooked', { fish, reactionTime: elapsed() });
          go(S.Struggling, fish);
        },
      },

      [S.Struggling]: {
        enter: (fish) => {
          const c = this.config.struggle;
          const st = this.struggle;
          const tier = fish.rarity in c.tugs ? fish.rarity : 'common';
          this.fish = fish;
          this.duration = c.timeLimit;
          st.needed = c.tugs[tier];
          st.allowed = c.missesAllowed;
          st.tugs = 0;
          st.misses = 0;
          st.marker = 0;
          st.zoneSize = c.zoneSize;
          this.#markerPhase = 0;
          this.#markerSpeed = c.markerSpeed[tier] ?? c.markerSpeed.common;
          this.#tapLockout = c.tapLockout; // the tap that set the hook must not also count as a tug
          this.#placeZone();
          events.emit('struggleStart', { fish, needed: st.needed });
        },
        update: (dt) => {
          const st = this.struggle;
          this.#tapLockout -= dt;
          this.#markerPhase += dt * this.#markerSpeed * Math.PI * 2;
          st.marker = 0.5 - 0.5 * Math.cos(this.#markerPhase); // eases at both ends of the meter
          if (elapsed() >= this.duration) this.#breakFree();
        },
        action: () => {
          const c = this.config.struggle;
          const st = this.struggle;
          if (this.#tapLockout > 0) return;
          this.#tapLockout = c.tapLockout;

          if (!this.markerInZone) {
            st.misses += 1;
            events.emit('tugMiss', { misses: st.misses, allowed: st.allowed });
            if (st.misses > st.allowed) this.#breakFree();
            return;
          }

          st.tugs += 1;
          events.emit('tug', { count: st.tugs, needed: st.needed });
          if (st.tugs >= st.needed) {
            events.emit('struggleWon', { fish: this.fish });
            go(S.Reeling, this.fish);
            return;
          }
          this.#markerSpeed *= c.speedUpPerTug;
          st.zoneSize *= c.zoneShrinkPerTug;
          this.#placeZone();
        },
      },

      [S.Reeling]: {
        enter: (fish) => {
          this.fish = fish;
          const { reelDuration } = this.config;
          this.duration = fish ? reelDuration.fish : reelDuration.empty;
        },
        update: () => {
          if (elapsed() < this.duration) return;
          if (this.fish) go(S.FishCaught, this.fish);
          else go(S.Idle);
        },
      },

      [S.FishCaught]: {
        enter: (fish) => {
          this.fish = fish;
          this.duration = this.config.caughtDisplay;
          this.gameState.recordCatch(fish);
          events.emit('caught', { fish, total: this.gameState.fishCaught });
        },
        update: () => {
          if (elapsed() >= this.duration) go(S.Idle);
        },
        action: () => {
          if (elapsed() < this.config.caughtMinDisplay) return;
          go(S.Idle);
          this.action(); // a tap on the catch screen goes straight into the next cast
        },
      },
    };
  }
}
