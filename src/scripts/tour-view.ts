/**
 * Where the 3D tour's camera is, kept apart from three.js so it can be tested
 * on its own. The camera circles a point in the room: it can turn all the way
 * round, look up and down within limits, and move closer or farther.
 */

export type View = {
  /** Turn around the room, in radians. 0 faces the East. */
  yaw: number;
  /** Look down onto the room, in radians above level. */
  pitch: number;
  /** Metres from the point the camera circles. */
  distance: number;
};

export const START: View = { yaw: 0, pitch: 0.12, distance: 4 };
export const LIMITS = { minPitch: -0.05, maxPitch: 0.9, minDistance: 1.5, maxDistance: 9 } as const;

/** The point the camera circles: just above the altar. */
export const TARGET = { x: 0, y: 1.2, z: 0 } as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** A new view moved by the given amounts and kept inside the limits. */
export function move(view: View, change: Partial<View>): View {
  return {
    yaw: wrap(view.yaw + (change.yaw ?? 0)),
    pitch: clamp(view.pitch + (change.pitch ?? 0), LIMITS.minPitch, LIMITS.maxPitch),
    distance: clamp(view.distance * (change.distance ?? 1), LIMITS.minDistance, LIMITS.maxDistance),
  };
}

/** Where the camera stands for a view. Facing the East means looking toward +z. */
export function cameraPosition({ yaw, pitch, distance }: View) {
  const level = Math.cos(pitch) * distance;
  return {
    x: TARGET.x + Math.sin(yaw) * level,
    y: TARGET.y + Math.sin(pitch) * distance,
    z: TARGET.z - Math.cos(yaw) * level,
  };
}

/** How each key moves the view, so the tour works without a mouse. */
export const KEYS: Record<string, Partial<View>> = {
  ArrowLeft: { yaw: -0.12 },
  ArrowRight: { yaw: 0.12 },
  ArrowUp: { pitch: 0.08 },
  ArrowDown: { pitch: -0.08 },
  '+': { distance: 1 / 1.15 },
  '=': { distance: 1 / 1.15 },
  '-': { distance: 1.15 },
  _: { distance: 1.15 },
};
