// Everything that defines the look of a place and time: unlit surface colours and the
// lights that shine on them. A different location, time of day or weather is another
// object of this shape passed to the Renderer.
export const DUSK = {
  colors: {
    sky: [[26, 32, 76], [58, 50, 108], [122, 72, 128], [204, 104, 112], [246, 152, 98], [255, 208, 142]], // top to horizon
    star: [255, 236, 214],
    sunDisc: [255, 246, 220],
    sunGlow: [255, 188, 118],
    cloud: [142, 92, 138],
    cloudLit: [250, 172, 128],
    hillFar: [98, 74, 124],
    hillNear: [60, 52, 100],

    water: [94, 180, 190],
    crest: [176, 218, 226],
    glint: [108, 172, 190],
    swimmer: [42, 94, 120],
    ripple: [206, 238, 244],
    wetTint: [40, 96, 124], // what things fade toward under water

    boat: [176, 120, 72],
    boatLight: [210, 158, 106],
    boatDark: [126, 82, 52],
    bucket: [140, 160, 178],
    bucketLight: [176, 194, 208],
    iron: [70, 64, 72],
    flame: [255, 204, 104],
    flameCore: [255, 246, 208],
    glass: [214, 132, 58],

    skin: [240, 200, 168],
    eye: [56, 52, 60],
    coat: [214, 98, 74],
    coatDark: [172, 72, 58],
    pants: [78, 90, 124],
    hat: [238, 210, 130],
    hatShade: [198, 166, 96],
    hatBand: [122, 86, 58],
    scarf: [242, 234, 216],

    rod: [112, 80, 54],
    rodGrip: [60, 52, 50],
    line: [236, 232, 220],
    bobberRed: [228, 82, 72],
    bobberWhite: [250, 246, 236],
    droplet: [220, 240, 246],

    cueBubble: [255, 255, 255],
    cueMark: [228, 82, 72],
    sparkle: [255, 226, 130],

    meterEdge: [22, 20, 52],
    meterFrame: [250, 236, 210],
    meterBack: [44, 40, 86],
    meterZone: [255, 204, 92],
    meterMarker: [255, 255, 255],
    meterGood: [255, 255, 255],
    meterBad: [232, 84, 74],
    meterPipEmpty: [96, 90, 132],
  },

  sun: { x: 0.78, aboveHorizon: 40, radius: 6, glowRadius: 34 }, // x as a fraction of width, the rest in pixels
  skyBands: 20,

  // Light values are multipliers on surface colour; 1 shows a colour as drawn.
  lighting: {
    ambient: [0.1, 0.11, 0.18],
    skyTop: [0.16, 0.19, 0.42], // light arriving from overhead ...
    skyMid: [0.5, 0.33, 0.55],
    skyLow: [1.0, 0.6, 0.4], // ... and from near the horizon
    sun: [0.72, 0.46, 0.3],
    lamp: { color: [2.0, 1.2, 0.5], radius: 90, flicker: 0.07 },
    waterTransmittance: [0.987, 0.992, 0.993], // share of light left after one pixel of water
    giGain: 1.35, // strength of sky and bounced light
    bounce: 1.0, // how much light a lit surface passes on
    scatter: 0.005, // how much light lit water passes on, per pixel travelled
    levels: 9, // brightness steps the lighting is snapped to
    ditherWidth: 0.3, // how the water blends its steps: 0 = hard bands, 1 = dither across the whole band
    maxLight: 2.4,
  },
};
