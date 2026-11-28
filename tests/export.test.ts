import { describe, expect, it } from 'vitest';
import { gameWhen, toCsv } from '../src/lib/export';

describe('gameWhen', () => {
  it('hides the placeholder midnight-Eastern time of old games', () => {
    const w = gameWhen('1980-11-24T05:00Z');
    expect(w.time).toBeUndefined();
    expect(w.ymd).toBe('19801124');
    expect(w.date).toContain('1980');
  });
  it('keeps real kick-off times', () => {
    expect(gameWhen('2001-11-25T18:00Z').time).toBeDefined();
  });
});

describe('toCsv', () => {
  it('quotes, escapes and neutralises formulas but keeps negative numbers', () => {
    expect(toCsv([['a,b', '=SUM(1)', '-3', 'x"y', undefined]])).toBe('﻿"a,b",\'=SUM(1),-3,"x""y",\r\n');
  });
});
