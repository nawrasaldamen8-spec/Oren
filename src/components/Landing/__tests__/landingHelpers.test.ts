import { describe, expect, it } from 'vitest';
import {
  countLeadingSpaces,
  countTokenChars,
  FILES_BY_ID,
  SCENES,
  sliceTokens,
  type CodeToken,
  type LandingStep,
} from '../LandingMockData';

describe('LandingMockData token helpers', () => {
  const sample: readonly CodeToken[] = [
    { text: '  ' },
    { text: 'while', cls: 'kw' },
    { text: ' j >= ' },
    { text: '1', cls: 'num' },
  ];

  it('counts total characters and leading spaces accurately', () => {
    expect(countTokenChars(sample)).toBe(14);
    expect(countLeadingSpaces(sample)).toBe(2);
    expect(countLeadingSpaces([{ text: 'for', cls: 'kw' }])).toBe(0);
  });

  it('slices tokens across boundaries while preserving syntax classes', () => {
    expect(sliceTokens(sample, 0)).toEqual([]);
    expect(sliceTokens(sample, 4)).toEqual([{ text: '  ' }, { text: 'wh', cls: 'kw' }]);
    expect(sliceTokens(sample, 13)).toEqual([
      { text: '  ' },
      { text: 'while', cls: 'kw' },
      { text: ' j >= ' },
    ]);
    expect(sliceTokens(sample, 99)).toEqual(sample);
  });
});

describe('SCENES configuration', () => {
  const explainSteps: readonly LandingStep[] = [1, 2, 3, 4, 5, 6, 7];

  it('gives every explain scene valid copy and an in-bounds active line', () => {
    for (const step of explainSteps) {
      const scene = SCENES[step];
      expect(scene.explain?.title.length ?? 0).toBeGreaterThan(0);
      expect(scene.explain?.body.length ?? 0).toBeGreaterThan(0);
      const maxLine = FILES_BY_ID[scene.fileId].lines.length;
      expect(scene.activeLineNum).not.toBeNull();
      expect(scene.activeLineNum).toBeGreaterThanOrEqual(1);
      expect(scene.activeLineNum).toBeLessThanOrEqual(maxLine);
    }
  });

  it('avoids repetitive "1-based" marketing copy across explain scenes', () => {
    for (const step of explainSteps) {
      const combined = `${SCENES[step].explain?.title ?? ''} ${SCENES[step].explain?.body ?? ''}`;
      expect(combined.toLowerCase()).not.toContain('1-based');
    }
  });
});
