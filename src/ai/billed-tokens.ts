import type { LanguageModelUsage } from 'ai';

/**
 * The tokens Mistral bills for a call. Its raw `total_tokens` also counts the
 * `connector_tokens` of built-in tools, which the AI SDK's total leaves out.
 */
export function billedTokens(usage: LanguageModelUsage): number {
  const mistralTotal = usage.raw?.total_tokens;

  return typeof mistralTotal === 'number'
    ? mistralTotal
    : (usage.totalTokens ?? 0);
}
