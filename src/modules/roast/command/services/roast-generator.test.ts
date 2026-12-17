import { MockLanguageModelV4 } from 'ai/test';
import type { Message } from 'discord.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

type GenerateResult = Awaited<ReturnType<MockLanguageModelV4['doGenerate']>>;

const usage: GenerateResult['usage'] = {
  inputTokens: {
    total: 300,
    noCache: 300,
    cacheRead: undefined,
    cacheWrite: undefined,
  },
  outputTokens: { total: 42, text: 42, reasoning: undefined },
};

const searchThenRoast: GenerateResult[] = [
  {
    content: [
      {
        type: 'tool-call',
        toolCallId: 'call-1',
        toolName: 'web_search',
        input: JSON.stringify({ query: 'TELECOM Nancy MVSI' }),
      },
    ],
    finishReason: { unified: 'tool-calls', raw: 'tool_calls' },
    usage,
    warnings: [],
  },
  {
    content: [{ type: 'text', text: 'Avis à la promotion : Théo, …' }],
    finishReason: { unified: 'stop', raw: 'stop' },
    usage,
    warnings: [],
    response: { modelId: 'zai-glm-5-3-flash' },
  },
];

const { model } = vi.hoisted(() => ({
  model: { current: undefined as MockLanguageModelV4 | undefined },
}));

vi.mock('@/ai/models/mistral-models.wrapped.js', () => ({
  get GLM_5_3_FLASH() {
    return model.current;
  },
}));
vi.mock('@/config.js', () => ({ config: { EXA_API_KEY: 'exa-key' } }));
vi.mock('@/utils/logger.js', () => ({
  createLogger: () => ({ debug: vi.fn(), warn: vi.fn() }),
}));

const { generateRoast } = await import('./roast-generator.js');

const messages = [
  {
    content: 'je commence le projet de MVSI ce soir',
    createdAt: new Date('2026-12-17T20:00:00Z'),
    channel: { name: 'general' },
  },
] as unknown as Message[];

describe('generateRoast', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('still roasts when Exa refuses the search', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('no credits', { status: 402 })),
    );
    let call = 0;
    model.current = new MockLanguageModelV4({
      doGenerate: () => Promise.resolve(searchThenRoast[call++]),
    });

    const roast = await generateRoast({ displayName: 'Théo', messages });

    expect(roast).toMatchObject({
      text: 'Avis à la promotion : Théo, …',
      searchCount: 1,
      totalTokens: 684,
    });
    expect(JSON.stringify(model.current.doGenerateCalls[1]?.prompt)).toContain(
      'La recherche a échoué (HTTP 402).',
    );
  });
});
