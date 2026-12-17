import { loggingMiddleware } from '@/ai/middleware/logging.middleware.js';
import { mistral } from '@ai-sdk/mistral';
import { wrapLanguageModel } from 'ai';

export const GLM_5_3_FLASH = wrapLanguageModel({
  model: mistral('zai-glm-5-3-flash'),
  middleware: [loggingMiddleware],
});
