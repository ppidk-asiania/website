import type { View } from "@/lib/globe";

/**
 * Between Home's globe (components/globe.tsx) and the night sky behind it (components/universe.tsx): the globe
 * writes where its camera looks (`view`), so the sky turns with it; the sky writes where the constellation's
 * brightest star is on screen (viewport px), and the globe shrinks onto it at the end of the story
 * and writes back how far it got (`handoff`).
 */
export const satellite = { x: 0, y: 0, on: false, handoff: 0, view: null as View | null };
