import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { AgendaAssistant } from './agenda-assistant.js';

vi.mock('@/utils/logger.js', () => ({
  createLogger: () => ({ debug: vi.fn(), info: vi.fn(), error: vi.fn() }),
}));

type GenerateResult = Awaited<ReturnType<MockLanguageModelV4['doGenerate']>>;

function modelAnswering(
  text: string,
  rawUsage?: Record<string, number>,
): MockLanguageModelV4 {
  const result: GenerateResult = {
    content: [
      { type: 'reasoning', text: 'Matière : droit.' },
      { type: 'text', text },
    ],
    finishReason: { unified: 'stop', raw: 'stop' },
    usage: {
      inputTokens: {
        total: 300,
        noCache: 300,
        cacheRead: undefined,
        cacheWrite: undefined,
      },
      outputTokens: { total: 42, text: 30, reasoning: 12 },
      raw: rawUsage,
    },
    warnings: [],
    response: { modelId: 'zai-glm-5-3-flash' },
  };
  return new MockLanguageModelV4({ doGenerate: result });
}

const input = { title: 'devoir droit', description: 'lire le contrat' };

describe('AgendaAssistant', () => {
  it('returns the rewritten event with the model id and token count', async () => {
    const model = modelAnswering(
      JSON.stringify({
        title: 'Droit : lecture du contrat',
        description: 'Lire le contrat.',
        emoji: '⚖️',
      }),
    );

    await expect(new AgendaAssistant(model).execute(input)).resolves.toEqual({
      title: 'Droit : lecture du contrat',
      description: 'Lire le contrat.',
      emoji: '⚖️',
      modelVersion: 'zai-glm-5-3-flash',
      totalTokens: 342,
    });
  });

  it('reports the total Mistral bills when it differs from the SDK sum', async () => {
    const model = modelAnswering(
      JSON.stringify({ title: 'Droit', description: 'x', emoji: '⚖️' }),
      { prompt_tokens: 300, completion_tokens: 42, total_tokens: 350 },
    );

    await expect(
      new AgendaAssistant(model).execute(input),
    ).resolves.toMatchObject({ totalTokens: 350 });
  });

  it('asks the model for a JSON schema instead of free text', async () => {
    const model = modelAnswering('{}');

    await new AgendaAssistant(model).execute(input);

    expect(model.doGenerateCalls[0]?.responseFormat).toMatchObject({
      type: 'json',
      schema: {
        required: ['title', 'description', 'emoji'],
      },
    });
  });

  it.each([
    ['text that is not JSON', 'Voici le titre amélioré : Droit'],
    ['a missing emoji', JSON.stringify({ title: 'Droit', description: 'x' })],
    [
      'a blank title',
      JSON.stringify({ title: '   ', description: 'x', emoji: '⚖️' }),
    ],
  ])('returns null when the model answers with %s', async (_, text) => {
    await expect(
      new AgendaAssistant(modelAnswering(text)).execute(input),
    ).resolves.toBeNull();
  });

  it('returns null when the call fails', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: () => Promise.reject(new Error('network down')),
    });

    await expect(new AgendaAssistant(model).execute(input)).resolves.toBeNull();
  });
});
