/**
 * The order in which the parts of the town are drawn. What is near comes first, so walls behind it are not painted for nothing.
 * Every mesh has its middle at the same place, so the library cannot find this order by itself.
 */
export const nearFirst = (metres: number) => Math.min(Math.max(metres, 0), 9999) / 10_000;
/** After the houses, which hide most of these: garden walls, plants, plants far away, the ground, the sky. Light shines over all. */
export const ORDER = { gardens: 3, plants: 4, farPlants: 5, ground: 10, sky: 100, lights: 110 };
