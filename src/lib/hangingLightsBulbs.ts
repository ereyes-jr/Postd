import type { LightBulbSpec } from "@/themes/types";

/**
 * 23-bulb coordinate map in 420x580 normalized cover SVG space for
 * `hanging-lights-1xpx1288` (Snoopy & Woodstock Hanging Lights), arranged as
 * festooned upper holiday strands + vertical accent drops in warm gold (#FFD43B)
 * and cool ice blue (#4FC3F7).
 */
export const HANGING_LIGHTS_BULBS: LightBulbSpec[] = [
  // Top left-to-right draped festoon strand (11 bulbs)
  { id: "hb-1", cx: 34, cy: 66, color: "#FFD43B", glowColor: "#FEF08A", angle: -24 },
  { id: "hb-2", cx: 68, cy: 84, color: "#4FC3F7", glowColor: "#BAE6FD", angle: -18 },
  { id: "hb-3", cx: 104, cy: 96, color: "#FFD43B", glowColor: "#FEF08A", angle: -12 },
  { id: "hb-4", cx: 141, cy: 102, color: "#4FC3F7", glowColor: "#BAE6FD", angle: -6 },
  { id: "hb-5", cx: 176, cy: 104, color: "#FFD43B", glowColor: "#FEF08A", angle: -2 },
  { id: "hb-6", cx: 210, cy: 103, color: "#4FC3F7", glowColor: "#BAE6FD", angle: 0 },
  { id: "hb-7", cx: 244, cy: 101, color: "#FFD43B", glowColor: "#FEF08A", angle: 3 },
  { id: "hb-8", cx: 280, cy: 96, color: "#4FC3F7", glowColor: "#BAE6FD", angle: 7 },
  { id: "hb-9", cx: 316, cy: 86, color: "#FFD43B", glowColor: "#FEF08A", angle: 12 },
  { id: "hb-10", cx: 352, cy: 73, color: "#4FC3F7", glowColor: "#BAE6FD", angle: 18 },
  { id: "hb-11", cx: 386, cy: 56, color: "#FFD43B", glowColor: "#FEF08A", angle: 24 },

  // Second overlapping swoop strand (7 bulbs)
  { id: "hb-12", cx: 56, cy: 128, color: "#4FC3F7", glowColor: "#BAE6FD", angle: -14 },
  { id: "hb-13", cx: 110, cy: 146, color: "#FFD43B", glowColor: "#FEF08A", angle: -8 },
  { id: "hb-14", cx: 162, cy: 154, color: "#4FC3F7", glowColor: "#BAE6FD", angle: -3 },
  { id: "hb-15", cx: 212, cy: 156, color: "#FFD43B", glowColor: "#FEF08A", angle: 0 },
  { id: "hb-16", cx: 264, cy: 152, color: "#4FC3F7", glowColor: "#BAE6FD", angle: 4 },
  { id: "hb-17", cx: 318, cy: 142, color: "#FFD43B", glowColor: "#FEF08A", angle: 9 },
  { id: "hb-18", cx: 368, cy: 124, color: "#4FC3F7", glowColor: "#BAE6FD", angle: 16 },

  // Dangling center-drop & frame accent bulbs (5 bulbs -> total 23)
  { id: "hb-19", cx: 124, cy: 196, color: "#FFD43B", glowColor: "#FEF08A", angle: 0 },
  { id: "hb-20", cx: 196, cy: 216, color: "#4FC3F7", glowColor: "#BAE6FD", angle: -4 },
  { id: "hb-21", cx: 210, cy: 248, color: "#FFD43B", glowColor: "#FEF08A", angle: 0 },
  { id: "hb-22", cx: 232, cy: 212, color: "#FFD43B", glowColor: "#FEF08A", angle: 4 },
  { id: "hb-23", cx: 298, cy: 194, color: "#4FC3F7", glowColor: "#BAE6FD", angle: 0 },
];
