import { describe, expect, it } from 'vitest';
import pkg from '../../package.json' with { type: 'json' };

describe('project', () => {
  it('declares the supported Node version', () => {
    expect(pkg.engines.node).toBe('>=22.23.4');
  });
});
