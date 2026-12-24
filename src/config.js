// Every tunable number in the game lives here. Times are in seconds.
export const CONFIG = {
  fishing: {
    castDuration: 0.9, // wind-up, whip and bobber flight
    waitTime: { min: 2.0, max: 6.0 }, // delay before the first tug on the line
    biteProbability: 0.75, // chance a tug is a real bite rather than a nibble
    nibbleRetry: { min: 1.0, max: 2.5 }, // delay before the next tug after a nibble
    nibbleSpookWindow: 0.6, // reeling this soon after a nibble counts as "too soon"
    reactionWindow: 1.2, // how long the player has to tap once a fish bites
    reelDuration: { empty: 0.55, fish: 0.95 },

    // The struggle after a fish is hooked: a marker slides up and down a meter and
    // the player tugs (taps) while it is inside the gold zone. Values keyed by rarity
    // fall back to "common" for a rarity that is not listed.
    struggle: {
      tugs: { common: 2, uncommon: 3, rare: 4, legendary: 5 }, // good tugs needed to land the fish
      markerSpeed: { common: 0.34, uncommon: 0.4, rare: 0.46, legendary: 0.54 }, // up-and-down trips per second
      speedUpPerTug: 1.1, // the marker gets this much faster after each good tug
      zoneSize: 0.34, // height of the gold zone, as a fraction of the meter
      zoneShrinkPerTug: 0.93,
      missesAllowed: 2, // one more bad tug than this and the fish breaks free
      timeLimit: 14, // seconds before the fish breaks free on its own
      tapLockout: 0.25, // taps this soon after another tap are ignored, so a double-tap is not a miss
    },
    caughtDisplay: 1.8, // how long the catch is shown before returning to idle
    caughtMinDisplay: 0.5, // taps before this are ignored so a double-tap can't skip the catch
  },

  view: {
    width: 360, // logical width used by the animation; height follows the screen's aspect ratio
    pixelWidth: 144, // width of the pixel-art frame; the sprites are drawn for 144
    horizon: 0.54, // waterline, as a fraction of screen height
    boatX: 0.28, // boat centre, as a fraction of screen width
    bobberX: 0.86, // where the bobber lands, as a fraction of screen width
    scale: 1.45, // reach of the rod and tackle; matches the sprites, change them together
    reducedMotionScale: 0.35, // sway multiplier when the OS asks for reduced motion
  },

  // Cost of the lighting. Lower these if a phone struggles; colours and lights
  // themselves are in src/render/scene.js.
  lighting: {
    rays: 12, // directions sampled per pixel for sky and bounced light
    steps: 32, // how far each of those rays travels
  },

  ui: {
    hintCatches: 3, // stop showing "tap" hints after this many catches
    toastDuration: 1.6,
    haptics: true, // short vibration on a bite, where the device supports it
  },
};
