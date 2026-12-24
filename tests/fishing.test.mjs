import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CONFIG } from '../src/config.js';
import { EventBus } from '../src/core/EventBus.js';
import { FishingGame, FishingState as S } from '../src/game/FishingGame.js';
import { GameState } from '../src/game/GameState.js';
import { FISH, pickFish } from '../src/game/fish.js';
import { buildSprites } from '../src/render/pixel/sprites.js';
import { DUSK } from '../src/render/scene.js';

const cfg = CONFIG.fishing;
const STEP = 1 / 60;

// rolls: queue of random numbers; once it runs out, 0 is returned (shortest wait, sure bite).
function setup(rolls = []) {
  const events = new EventBus();
  const gameState = new GameState();
  const log = [];
  const types = ['cast', 'landed', 'nibble', 'bite', 'hooked', 'struggleStart', 'tug', 'tugMiss', 'struggleWon', 'missed', 'reelEarly', 'caught'];
  for (const type of types) {
    events.on(type, (payload) => log.push({ type, ...payload }));
  }
  const queue = [...rolls];
  const game = new FishingGame({ config: cfg, events, gameState, rng: () => queue.shift() ?? 0 });
  return { game, gameState, log };
}

function advance(game, seconds) {
  for (let t = 0; t < seconds + STEP; t += STEP) game.update(STEP);
}

function castAndWaitForBite(game) {
  game.action();
  advance(game, cfg.castDuration);
  assert.equal(game.state, S.Waiting);
  advance(game, cfg.waitTime.min);
  assert.equal(game.state, S.FishBiting);
}

// Hook the biting fish, then tug each time the marker is in the zone until it is landed.
function hookAndLand(game) {
  game.action();
  assert.equal(game.state, S.Struggling);
  for (let i = 0; i < 60 * 30 && game.state === S.Struggling; i++) {
    if (game.markerInZone) game.action();
    game.update(STEP);
  }
  assert.equal(game.state, S.Reeling);
}

// Step until the marker is in (or out of) the zone and taps are being accepted again.
function waitForMarker(game, inZone) {
  advance(game, cfg.struggle.tapLockout);
  for (let i = 0; i < 60 * 10 && game.markerInZone !== inZone; i++) game.update(STEP);
  assert.equal(game.markerInZone, inZone);
}

test('starts idle and a tap casts the line', () => {
  const { game, log } = setup();
  assert.equal(game.state, S.Idle);
  game.action();
  assert.equal(game.state, S.Casting);
  assert.equal(log[0].type, 'cast');
});

test('reacting in time catches the fish and returns to idle', () => {
  const { game, gameState, log } = setup();
  castAndWaitForBite(game);
  hookAndLand(game);
  advance(game, cfg.reelDuration.fish);
  assert.equal(game.state, S.FishCaught);
  assert.equal(gameState.fishCaught, 1);
  assert.equal(log.at(-1).type, 'caught');
  assert.equal(log.at(-1).total, 1);
  advance(game, cfg.caughtDisplay);
  assert.equal(game.state, S.Idle);
  assert.equal(game.fish, null);
});

test('reacting too late loses the fish but keeps the line in the water', () => {
  const { game, gameState, log } = setup();
  castAndWaitForBite(game);
  advance(game, cfg.reactionWindow);
  assert.equal(game.state, S.Waiting);
  assert.equal(gameState.fishCaught, 0);
  assert.equal(gameState.fishMissed, 1);
  assert.equal(log.at(-1).type, 'missed');
});

test('a failed bite roll is only a nibble', () => {
  // rolls: wait time, bite roll (fails), retry delay
  const { game, log } = setup([0, 0.99, 0]);
  game.action();
  advance(game, cfg.castDuration);
  advance(game, cfg.waitTime.min);
  assert.equal(game.state, S.Waiting);
  assert.equal(log.at(-1).type, 'nibble');
  advance(game, cfg.nibbleRetry.min);
  assert.equal(game.state, S.FishBiting);
});

test('reeling in while waiting comes back empty', () => {
  const { game, gameState, log } = setup();
  game.action();
  advance(game, cfg.castDuration);
  game.action();
  assert.equal(game.state, S.Reeling);
  assert.deepEqual(log.at(-1), { type: 'reelEarly', spooked: false });
  advance(game, cfg.reelDuration.empty);
  assert.equal(game.state, S.Idle);
  assert.equal(gameState.fishCaught, 0);
});

test('reeling in right after a nibble counts as too soon', () => {
  const { game, log } = setup([0, 0.99, 1]);
  game.action();
  advance(game, cfg.castDuration);
  advance(game, cfg.waitTime.min);
  game.action();
  assert.deepEqual(log.at(-1), { type: 'reelEarly', spooked: true });
});

test('taps are ignored while casting and reeling', () => {
  const { game } = setup();
  game.action();
  game.action();
  assert.equal(game.state, S.Casting);
  advance(game, cfg.castDuration);
  advance(game, cfg.waitTime.min);
  hookAndLand(game);
  game.action();
  game.action();
  assert.equal(game.state, S.Reeling);
});

test('a tap on the catch screen is ignored at first, then casts again', () => {
  const { game, gameState } = setup();
  castAndWaitForBite(game);
  hookAndLand(game);
  advance(game, cfg.reelDuration.fish);
  assert.equal(game.state, S.FishCaught);
  game.action();
  assert.equal(game.state, S.FishCaught);
  advance(game, cfg.caughtMinDisplay);
  game.action();
  assert.equal(game.state, S.Casting);
  assert.equal(gameState.fishCaught, 1);
});

test('pickFish respects weights', () => {
  const table = [
    { id: 'common', weight: 3 },
    { id: 'rare', weight: 1 },
  ];
  assert.equal(pickFish(() => 0, table).id, 'common');
  assert.equal(pickFish(() => 0.74, table).id, 'common');
  assert.equal(pickFish(() => 0.76, table).id, 'rare');
  assert.equal(pickFish(() => 0.999, table).id, 'rare');
});

test('every species can be drawn and can bite', () => {
  const sprites = buildSprites(DUSK);
  const ids = new Set();
  for (const fish of FISH) {
    assert.ok(fish.weight > 0, `${fish.id} has a weight`);
    assert.ok(!ids.has(fish.id), `${fish.id} is listed once`);
    ids.add(fish.id);
    const frames = sprites.fish(fish); // throws if the shape or a colour is missing
    assert.equal(frames.length, 2);
    assert.ok(frames[0].color.some((c) => c !== 0), `${fish.id} has pixels`);
  }
});

test('every species turns up over many casts', () => {
  let seed = 12345;
  const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const seen = new Set();
  for (let i = 0; i < 5000; i++) seen.add(pickFish(rng).id);
  assert.equal(seen.size, FISH.length);
});

test('hooking a fish starts a struggle that needs several good tugs', () => {
  const { game, log } = setup();
  castAndWaitForBite(game);
  game.action();
  assert.equal(game.state, S.Struggling);
  const needed = game.struggle.needed;
  assert.equal(needed, cfg.struggle.tugs[game.fish.rarity]);
  assert.ok(needed >= 2);

  for (let n = 1; n <= needed; n++) {
    waitForMarker(game, true);
    game.action();
    assert.deepEqual(log.at(n < needed ? -1 : -2), { type: 'tug', count: n, needed });
    assert.equal(game.state, n < needed ? S.Struggling : S.Reeling);
  }
  assert.equal(log.at(-1).type, 'struggleWon');
});

test('a good tug moves the zone away from the marker', () => {
  const { game } = setup();
  castAndWaitForBite(game);
  game.action();
  waitForMarker(game, true);
  game.action();
  assert.equal(game.struggle.tugs, 1);
  assert.equal(game.markerInZone, false);
});

test('the tap that sets the hook does not count as a tug, and neither does a double-tap', () => {
  const { game } = setup();
  castAndWaitForBite(game);
  game.action();
  game.action(); // still inside the lockout
  assert.equal(game.struggle.misses, 0);
  waitForMarker(game, false);
  game.action();
  game.action(); // double-tap: only the first one is a miss
  assert.equal(game.struggle.misses, 1);
});

test('too many bad tugs and the fish breaks free', () => {
  const { game, gameState, log } = setup();
  castAndWaitForBite(game);
  game.action();
  for (let n = 1; n <= cfg.struggle.missesAllowed + 1; n++) {
    waitForMarker(game, false);
    game.action();
  }
  assert.equal(game.state, S.Waiting);
  assert.equal(gameState.fishCaught, 0);
  assert.equal(gameState.fishMissed, 1);
  assert.deepEqual(log.at(-1).reason, 'struggle');
  assert.equal(log.filter((e) => e.type === 'tugMiss').length, cfg.struggle.missesAllowed + 1);
});

test('the fish breaks free if the struggle runs out of time', () => {
  const { game, log } = setup();
  castAndWaitForBite(game);
  game.action();
  advance(game, cfg.struggle.timeLimit);
  assert.equal(game.state, S.Waiting);
  assert.equal(log.at(-1).reason, 'struggle');
});

test('rarer fish need more tugs', () => {
  const { tugs } = cfg.struggle;
  assert.ok(tugs.common < tugs.uncommon && tugs.uncommon < tugs.rare && tugs.rare < tugs.legendary);
  for (const fish of FISH) assert.ok(fish.rarity in tugs, `${fish.id} has a known rarity`);
});
