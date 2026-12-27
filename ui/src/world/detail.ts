import type { Level } from "../store/settings.ts";

const REACH: Record<Level, number> = { base: 1, high: 2.5 };

/** How much further away than usual fine shapes are drawn. Houses and landmarks multiply their distances with it. */
export const detail = { reach: 1 };
export const setDetail = (level: Level) => (detail.reach = REACH[level]);
