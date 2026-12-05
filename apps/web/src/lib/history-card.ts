/** Distance of the front picture when History pins, and the distance between two pictures in a row; a picture's size is 1 / its distance. */
export const HISTORY_START = 9.6; // far enough that the first picture is still invisible (opacity 0) when History pins
export const HISTORY_GAP = 2.78;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * One history picture seen from `z` away. `size` is its width as a share of the screen width, `centre` how far its middle is from the
 * middle of the screen (a picture sits about one width out), `opacity` how much of it shows (it fades in from the far end) and `gone` that
 * it is too far to see or its inner edge has passed the screen's edge. `zoom` makes everything bigger on narrow screens.
 * The numbers come from three frames of the reference site (screen 1915 px wide).
 */
export function historyCard(z: number, zoom = 1) {
  const size = z > 0 ? zoom / z : Infinity; // behind the camera it is as big as it can be
  return {
    size,
    centre: 0.98 * size,
    opacity: clamp(((z > 0 ? 1 / z : Infinity) - 0.105) / 0.055), // by distance, not size, so `zoom` does not make a far picture visible
    gone: size < 0.09 || size >= 1.06,
  };
}
