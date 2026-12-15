import { describe, expect, it } from 'vitest';
import { formatScore, scoreTone } from './format';

describe('score formatting', () => {
  it('preserves the required one-decimal score precision', () => {
    expect(formatScore(67.7)).toBe('67.7');
    expect(formatScore(50)).toBe('50.0');
  });

  it('assigns display tones consistently', () => {
    expect(scoreTone(39.9)).toBe('low');
    expect(scoreTone(40)).toBe('mid');
    expect(scoreTone(70)).toBe('high');
  });
});
