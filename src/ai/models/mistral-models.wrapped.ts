import { loggingMiddleware } from '@/ai/middleware/logging.middleware.js';
import { mistral } from '@ai-sdk/mistral';
import { wrapLanguageModel } from 'ai';

// Pinned instead of `mistral-large-latest`: @ai-sdk/mistral only knows Large 4's
// reasoning levels under this id, and silently drops `reasoning` for the alias.
const MISTRAL_LARGE_4_MODEL_ID = 'mistral-large-4-0';

export const MISTRAL_LARGE_4 = wrapLanguageModel({
  model: mistral(MISTRAL_LARGE_4_MODEL_ID),
  middleware: [loggingMiddleware],
});

/**
 * Mistral Large 4 through the Conversations API, the only Mistral endpoint that
 * runs the built-in web search (`mistral.tools.webSearch()`).
 */
export const MISTRAL_LARGE_4_CONVERSATION = wrapLanguageModel({
  model: mistral.conversation(MISTRAL_LARGE_4_MODEL_ID),
  middleware: [loggingMiddleware],
});
