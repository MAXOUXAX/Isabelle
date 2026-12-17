import type { LanguageModelUsage } from 'ai';
import { describe, expect, it } from 'vitest';
import { billedTokens } from './billed-tokens.js';

function usage(
  totalTokens: number | undefined,
  raw?: LanguageModelUsage['raw'],
): LanguageModelUsage {
  return {
    inputTokens: 300,
    inputTokenDetails: {
      noCacheTokens: 300,
      cacheReadTokens: undefined,
      cacheWriteTokens: undefined,
    },
    outputTokens: 42,
    outputTokenDetails: { textTokens: 42, reasoningTokens: undefined },
    totalTokens,
    raw,
  };
}

describe('billedTokens', () => {
  it("counts Mistral's total, connector tokens included", () => {
    expect(
      billedTokens(
        usage(342, {
          prompt_tokens: 300,
          completion_tokens: 42,
          connector_tokens: 1000,
          total_tokens: 1342,
        }),
      ),
    ).toBe(1342);
  });

  it("falls back to the SDK's total without a raw usage", () => {
    expect(billedTokens(usage(342))).toBe(342);
  });

  it('reports zero when no usage is known', () => {
    expect(billedTokens(usage(undefined))).toBe(0);
  });
});
