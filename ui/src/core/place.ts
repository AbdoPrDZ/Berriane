/** A point on the map in metres: x points east and z south of the origin. */
export interface Place {
  x: number;
  z: number;
}

/** The middle of the ksar. */
export const ORIGIN = { lat: 32.83, lon: 3.765 };

// Metres in one degree here. Over the whole town the error is below 20 cm.
const PER_LAT = 110_900;
const PER_LON = 111_320 * Math.cos((ORIGIN.lat * Math.PI) / 180);

export const toPlace = (lat: number, lon: number): Place => ({
  x: (lon - ORIGIN.lon) * PER_LON,
  z: (ORIGIN.lat - lat) * PER_LAT,
});

export const toDegrees = ({ x, z }: Place) => ({
  lat: ORIGIN.lat - z / PER_LAT,
  lon: ORIGIN.lon + x / PER_LON,
});
