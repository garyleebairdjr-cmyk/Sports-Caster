import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JS module
import { CHECKS, classify } from '../scripts/health-check.mjs';

describe('health check', () => {
  it('rejects empty answers on every feed', () => {
    for (const [name, , ok] of CHECKS) {
      let pass = false;
      try { pass = ok({}); } catch { pass = false; }
      expect(pass, name).toBe(false);
    }
  });
  it('only reports broken feeds, not ones that refused the server', () => {
    expect(classify([{ state: 'ok' }]).code).toBe(0);
    expect(classify([{ state: 'ok' }, { state: 'refused' }]).code).toBe(2);
    expect(classify([{ state: 'refused' }, { state: 'broken' }]).code).toBe(1);
  });
});
