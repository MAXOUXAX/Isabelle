import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { applyReplacements, removeTargetGender } from './roast-gender.js';

vi.mock('@/utils/logger.js', () => ({
  createLogger: () => ({ debug: vi.fn(), warn: vi.fn() }),
}));

type GenerateResult = Awaited<ReturnType<MockLanguageModelV4['doGenerate']>>;

function modelAnswering(text: string): MockLanguageModelV4 {
  const result: GenerateResult = {
    content: [{ type: 'text', text }],
    finishReason: { unified: 'stop', raw: 'stop' },
    usage: {
      inputTokens: {
        total: 900,
        noCache: 900,
        cacheRead: undefined,
        cacheWrite: undefined,
      },
      outputTokens: { total: 60, text: 60, reasoning: undefined },
    },
    warnings: [],
    response: { modelId: 'zai-glm-5-3-flash' },
  };
  return new MockLanguageModelV4({ doGenerate: result });
}

const roast =
  'Avis à la promotion : Camille, sombre merde, ta vie d’étudiante est un naufrage.\n\n' +
  'M. Tahay t’a vu dormir, et Mme Collin est furieuse.';

describe('applyReplacements', () => {
  it('replaces each span and leaves the rest of the roast as it was', () => {
    expect(
      applyReplacements(roast, [
        { from: 'ta vie d’étudiante', to: 'ta vie à l’école' },
        { from: 't’a vu dormir', to: 'a vu ta sieste' },
      ]),
    ).toEqual({
      text:
        'Avis à la promotion : Camille, sombre merde, ta vie à l’école est un naufrage.\n\n' +
        'M. Tahay a vu ta sieste, et Mme Collin est furieuse.',
      skipped: [],
    });
  });

  it('matches a span quoted with straight apostrophes and three dots', () => {
    expect(
      applyReplacements('Inscrite… pardon, inscrit… quelle honte.', [
        { from: 'Inscrite... pardon, inscrit...', to: 'Sur la liste…' },
      ]).text,
    ).toBe('Sur la liste… quelle honte.');
    expect(
      applyReplacements(roast, [
        { from: "ta vie d'étudiante", to: 'ta vie à l’école' },
      ]).skipped,
    ).toEqual([]);
  });

  it('deletes a hesitation without leaving a double space', () => {
    expect(
      applyReplacements('Toi, perdu (ou perdue), encore.', [
        { from: 'perdu (ou perdue)', to: 'paumé' },
      ]).text,
    ).toBe('Toi, paumé, encore.');
    expect(
      applyReplacements('Alex, celle ou celui qui dort, encore.', [
        { from: ' celle ou celui qui dort,', to: '' },
      ]).text,
    ).toBe('Alex, encore.');
  });

  it('skips spans missing from the roast, empty or too long', () => {
    const unusable = [
      { from: 'ta vie de lycéenne', to: 'ta vie' },
      { from: '  ', to: 'x' },
      { from: roast.repeat(2).slice(0, 151), to: 'x' },
    ];
    expect(applyReplacements(roast.repeat(2), unusable)).toEqual({
      text: roast.repeat(2),
      skipped: unusable,
    });
  });

  it('treats the model’s span as text, not as a regular expression', () => {
    expect(
      applyReplacements('Toi (nul.le) ?', [{ from: '(nul.le)', to: 'nul' }])
        .text,
    ).toBe('Toi nul ?');
  });
});

describe('removeTargetGender', () => {
  it('applies the listed replacements and counts the call’s tokens', async () => {
    const replacements = [
      { from: 'ta vie d’étudiante', to: 'ta vie à l’école' },
      { from: 'ta vie de lycéenne', to: 'ta vie' },
    ];
    const model = modelAnswering(JSON.stringify({ replacements }));

    await expect(removeTargetGender(roast, model)).resolves.toEqual({
      text: roast.replace('ta vie d’étudiante', 'ta vie à l’école'),
      totalTokens: 960,
      replacements,
      skipped: [replacements[1]],
    });
  });

  it('keeps the roast and counts the tokens when the answer is unusable', async () => {
    await expect(
      removeTargetGender(roast, modelAnswering('Je ne peux pas.')),
    ).resolves.toEqual({
      text: roast,
      totalTokens: 960,
      replacements: [],
      skipped: [],
    });
  });

  it('keeps the roast when the call fails', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: () => Promise.reject(new Error('503')),
    });

    await expect(removeTargetGender(roast, model)).resolves.toEqual({
      text: roast,
      totalTokens: 0,
      replacements: [],
      skipped: [],
    });
  });
});
