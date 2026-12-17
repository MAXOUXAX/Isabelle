import { loggingMiddleware } from '@/ai/middleware/logging.middleware.js';
import { mistral } from '@ai-sdk/mistral';
import { wrapLanguageModel } from 'ai';

// Read docs/decisions/ai-model.md before changing the model.
export const GLM_5_3_FLASH = wrapLanguageModel({
  model: mistral('zai-glm-5-3-flash'),
  middleware: [loggingMiddleware],
});
