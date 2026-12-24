// The water surface, shared by everything that draws it or floats on it.
// layer 0 is the far surface drawn behind the boat, layer 1 the near one in front.
export const FRONT_DROP = 5; // how far below the waterline the near surface sits

export function waveOffset(x, t, layer = 0) {
  const phase = layer * 1.7;
  return (
    2.4 * Math.sin(x * 0.021 + t * 0.9 + phase) +
    1.3 * Math.sin(x * 0.047 - t * 1.3 + phase * 2.1)
  );
}
