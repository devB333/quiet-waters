// Pixel shapes for fish, mouth at the left and tail at the right.
//   O body   o belly   d dorsal fin   t tail   E eye
//   p pattern (stripes, spots)   w whiskers   g glowing spot
// tailFrom: first column of the tail, which drops a pixel on the second animation frame.
// mouthY: where the hook holds the fish, in rows from the top.
export const FISH_SHAPES = {
  small: {
    tailFrom: 7,
    mouthY: 2,
    rows: [
      '..OOOO...',
      'OEOOOOOtt',
      '.oooooOtt',
      '..ooo....',
    ],
  },

  round: {
    tailFrom: 13,
    mouthY: 4,
    rows: [
      '......dddd......',
      '....OOOOOOOd..t.',
      '..OOOOOOOOOOO.tt',
      '.OEOOOOOOOOOOttt',
      'OOOOOOOOOOOOOttt',
      '.OOooooooOOO..tt',
      '...oooooOO....t.',
    ],
  },

  striped: {
    tailFrom: 12,
    mouthY: 4,
    rows: [
      '.....ddddd.....',
      '...OOpOOpOO..t.',
      '.OOOOpOOpOOO.tt',
      'OEOOOpOOpOOOttt',
      'OOOOOpOOpOOOttt',
      '.OoooooooOO..tt',
      '...oooooo....t.',
    ],
  },

  long: {
    tailFrom: 19,
    mouthY: 2.5,
    rows: [
      '........ddd...........',
      '..OOOOOOOOOOOOOOO...tt',
      'OEOOpOOpOOpOOpOOOOOttt',
      '.OOooooooooooooOOO.ttt',
      '....oooooooo........tt',
    ],
  },

  whiskered: {
    tailFrom: 17,
    mouthY: 2.5,
    rows: [
      '........ddd.........',
      '..OOOOOOOOOOOO....tt',
      'wOEOOOOOOOOOOOOOOttt',
      '.OOoooooooooOOOOOttt',
      'w..ooooooo........tt',
    ],
  },

  patched: {
    tailFrom: 14,
    mouthY: 4,
    rows: [
      '......ddddd......',
      '...OOppOOOOOO..t.',
      '.OOOpppOOOppOO.tt',
      'OEOOOpOOOOpppOttt',
      'OOOOOOOOppOOOOttt',
      '.OoooooooooOO..tt',
      '...oooooo......t.',
    ],
  },

  glowing: {
    tailFrom: 8,
    mouthY: 3.5,
    rows: [
      '....ddd....',
      '..OOOOOO.t.',
      '.OOgOOgOOtt',
      'OEOOOOOOttt',
      '.OOgOOgOOtt',
      '..oooooo.t.',
    ],
  },
};
