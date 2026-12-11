import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cameraZ, drawFilm, project } from '../../src/scripts/film-scene';

/** A 2D context that records what is drawn, enough for drawFilm. */
function recordingContext() {
  const numbers: number[] = [];
  const colours: string[] = [];
  const record = (...args: unknown[]) => {
    for (const arg of args) if (typeof arg === 'number') numbers.push(arg);
  };
  const gradient = () => ({
    addColorStop: (offset: number, colour: string) => {
      record(offset);
      colours.push(colour);
    },
  });
  const ctx = {
    set fillStyle(value: unknown) {
      if (typeof value === 'string') colours.push(value);
    },
    beginPath: record,
    moveTo: record,
    lineTo: record,
    closePath: record,
    fill: record,
    fillRect: record,
    createLinearGradient: (...args: number[]) => (record(...args), gradient()),
    createRadialGradient: (...args: number[]) => (record(...args), gradient()),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, numbers, colours };
}

const rgb = (colour: string) => {
  const [r = 0, g = 0, b = 0, a = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number);
  return { r, g, b, a };
};
const luminance = ({ r, g, b }: { r: number; g: number; b: number }) => {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
};
const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const SIZES = [
  [320, 568],
  [1280, 720],
  [2560, 1440],
  [1, 1],
] as const;
const STEPS = Array.from({ length: 41 }, (_, i) => i / 40);

describe('the film placeholder', () => {
  it('walks forward from the porch to the altar and stops', () => {
    const zs = STEPS.map(cameraZ);
    for (let i = 1; i < zs.length; i++) expect(zs[i]).toBeGreaterThanOrEqual(zs[i - 1] ?? 0);
    expect(cameraZ(-1)).toBe(cameraZ(0));
    expect(cameraZ(2)).toBe(cameraZ(1));
  });

  it('projects nothing behind the camera', () => {
    expect(project(0, 0, 4, 5, 800, 600)).toBeUndefined();
    expect(project(0, 1.6, 15, 5, 800, 600)).toMatchObject({ x: 400, y: 300 });
  });

  it('draws only finite numbers at every point and size', () => {
    // Canvas gradients throw on NaN or Infinity, which would blank the film.
    for (const [w, h] of SIZES) {
      for (const p of STEPS) {
        const { ctx, numbers } = recordingContext();
        drawFilm(ctx, p, w, h);
        expect(numbers.length).toBeGreaterThan(0);
        expect(numbers.every(Number.isFinite), `${w}x${h} at ${p}`).toBe(true);
      }
    }
  });

  it('keeps the chapter text readable over the palest colour it draws', () => {
    const colours = new Set<string>();
    for (const p of STEPS) {
      const { ctx, colours: used } = recordingContext();
      drawFilm(ctx, p, 1280, 720);
      used.forEach((c) => colours.add(c));
    }
    const palest = Math.max(...[...colours].map((c) => luminance(rgb(c))));
    // Cream is paler than anything the film draws, so it bounds the backdrop.
    const cream = luminance({ r: 244, g: 237, b: 224 });
    expect(palest).toBeLessThanOrEqual(cream);

    const chapter = readFileSync('src/components/FilmChapter.astro', 'utf8');
    const alpha = Number(/background: rgb\(17 12 7 \/ ([\d.]+)\)/.exec(chapter)?.[1]);
    expect(alpha).toBeGreaterThan(0);
    const panel = {
      r: 244 * (1 - alpha) + 17 * alpha,
      g: 237 * (1 - alpha) + 12 * alpha,
      b: 224 * (1 - alpha) + 7 * alpha,
    };
    const muted = luminance({ r: 191, g: 180, b: 162 }); // --color-cream-muted
    const gold = luminance({ r: 201, g: 162, b: 91 }); // --color-gold
    expect(contrast(muted, luminance(panel))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(gold, luminance(panel))).toBeGreaterThanOrEqual(4.5);
  });
});
