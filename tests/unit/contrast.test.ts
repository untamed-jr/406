import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Checks every surface in src/styles/tokens.css against WCAG 2.1 AA, reading the
 * CSS itself so the stylesheet stays the single source of truth.
 */

const css = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`No ${selector} block in tokens.css`);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const props: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    props[name as string] = (value as string).trim();
  }
  return props;
}

const theme = block('@theme');

function surface(selector?: string): Record<string, string> {
  const vars = { ...theme, ...(selector ? block(selector) : {}) };
  const resolve = (value: string, depth = 0): string => {
    const ref = /^var\((--[\w-]+)\)$/.exec(value);
    if (!ref) return value;
    const next = vars[ref[1] as string];
    if (next === undefined || depth > 10) throw new Error(`Cannot resolve ${value}`);
    return resolve(next, depth + 1);
  };
  return Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, resolve(v)]));
}

function luminance(hex: string): number {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Not a 6-digit hex colour: ${hex}`);
  const n = parseInt(match[1] as string, 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const REQUIRED = [
  '--color-paper',
  '--color-paper-raised',
  '--color-ink',
  '--color-ink-muted',
  '--color-rule',
  '--color-accent',
  '--color-accent-ink',
  '--color-focus',
  '--font-display',
  '--font-body',
  '--radius-sm',
  '--radius-md',
  '--ease-soft',
  '--duration-fast',
  '--duration-base',
  '--duration-slow',
];

// [foreground, background, minimum ratio, what it is]
const PAIRS: [string, string, number, string][] = [
  ['--color-ink', '--color-paper', 4.5, 'body text'],
  ['--color-ink', '--color-paper-raised', 4.5, 'body text on cards'],
  ['--color-ink-muted', '--color-paper', 4.5, 'secondary text'],
  ['--color-ink-muted', '--color-paper-raised', 4.5, 'secondary text on cards'],
  ['--color-accent', '--color-paper', 4.5, 'links'],
  ['--color-accent', '--color-paper-raised', 4.5, 'links on cards'],
  ['--color-accent-ink', '--color-accent', 4.5, 'button labels'],
  ['--color-focus', '--color-paper', 3, 'focus ring'],
  ['--color-focus', '--color-paper-raised', 3, 'focus ring on cards'],
  ['--color-ink-muted', '--color-paper', 3, 'input borders'],
];

describe('design tokens', () => {
  it('defines every required token', () => {
    for (const name of REQUIRED) expect(theme, name).toHaveProperty(name);
  });

  it('has no text size below 13px', () => {
    expect(theme['--text-xs']).toBe('initial');
    expect(theme['--text-label']).toBe('0.8125rem');
  });

  it('loads only self-hosted fonts', () => {
    const global = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8');
    expect(global).not.toMatch(/fonts\.googleapis|fonts\.gstatic|https?:\/\//);
  });

  for (const [name, selector] of [
    ['day', undefined],
    ['night', '.theme-night'],
    ['midnight', '.theme-midnight'],
  ] as const) {
    describe(`${name} surface`, () => {
      const vars = surface(selector);
      for (const [fg, bg, min, what] of PAIRS) {
        it(`${what}: ${fg} on ${bg} is at least ${min}:1`, () => {
          expect(contrast(vars[fg] as string, vars[bg] as string)).toBeGreaterThanOrEqual(min);
        });
      }
    });
  }

  it('measures contrast correctly', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
});
