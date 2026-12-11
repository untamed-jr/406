import { describe, expect, it } from 'vitest';
import { cameraPosition, KEYS, LIMITS, move, START, TARGET } from '../../src/scripts/tour-view';

describe('the tour camera', () => {
  it('starts west of the altar, facing the East', () => {
    const at = cameraPosition(START);
    expect(at.z).toBeLessThan(TARGET.z);
    expect(at.x).toBeCloseTo(TARGET.x);
    expect(at.y).toBeGreaterThan(TARGET.y);
  });

  it('keeps its distance from the altar whichever way it turns', () => {
    for (const yaw of [-3, -1, 0, 1, 2.5]) {
      const at = cameraPosition({ ...START, yaw });
      const d = Math.hypot(at.x - TARGET.x, at.y - TARGET.y, at.z - TARGET.z);
      expect(d).toBeCloseTo(START.distance);
    }
  });

  it('never goes through the floor, over the top or out of the room', () => {
    let view = START;
    for (let i = 0; i < 100; i++) view = move(view, { pitch: 0.5, distance: 2 });
    expect(view.pitch).toBe(LIMITS.maxPitch);
    expect(view.distance).toBe(LIMITS.maxDistance);
    for (let i = 0; i < 100; i++) view = move(view, { pitch: -0.5, distance: 0.5 });
    expect(view.pitch).toBe(LIMITS.minPitch);
    expect(view.distance).toBe(LIMITS.minDistance);
    // Even at its lowest the camera stays above the floor.
    expect(cameraPosition({ ...view, distance: LIMITS.maxDistance }).y).toBeGreaterThan(0.5);
  });

  it('turns all the way round without the angle growing', () => {
    let view = START;
    for (let i = 0; i < 1000; i++) view = move(view, { yaw: 0.3 });
    expect(Math.abs(view.yaw)).toBeLessThanOrEqual(Math.PI);
  });

  it('has a key for every move, so the tour works without a mouse', () => {
    expect(move(START, KEYS.ArrowRight ?? {}).yaw).toBeGreaterThan(START.yaw);
    expect(move(START, KEYS.ArrowLeft ?? {}).yaw).toBeLessThan(START.yaw);
    expect(move(START, KEYS.ArrowUp ?? {}).pitch).toBeGreaterThan(START.pitch);
    expect(move(START, KEYS.ArrowDown ?? {}).pitch).toBeLessThan(START.pitch);
    expect(move(START, KEYS['+'] ?? {}).distance).toBeLessThan(START.distance);
    expect(move(START, KEYS['-'] ?? {}).distance).toBeGreaterThan(START.distance);
  });
});
