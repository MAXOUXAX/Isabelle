import { createLogger } from '@/utils/logger.js';
import { LanguageModelMiddleware } from 'ai';

const logger = createLogger('ai');

const MAX_CONTENT_LOG_LENGTH = 200;

export const loggingMiddleware: LanguageModelMiddleware = {
  specificationVersion: 'v3',
  wrapGenerate: async ({ doGenerate, params }) => {
    const usefulParams = {
      providerOptions: params.providerOptions,
      prompt: params.prompt.map((p) => {
        const contentStr = JSON.stringify(p.content);
        return {
          role: p.role,
          content:
            contentStr.length > MAX_CONTENT_LOG_LENGTH
              ? contentStr.slice(0, MAX_CONTENT_LOG_LENGTH) + '...'
              : contentStr,
        };
      }),
    };
    logger.info({ usefulParams }, `Generating text with an AI model...`);
    logger.debug({ params }, `Full generation parameters:`);

    const result = await doGenerate();

    // Reasoning models put their thinking first, so look for the answer itself.
    const firstText = result.content.find((part) => part.type === 'text');

    const usefulResults = {
      content: {
        types: result.content.map((part) => part.type),
        text: firstText?.text.slice(0, MAX_CONTENT_LOG_LENGTH),
      },
      usage: result.usage,
      warnings: result.warnings,
      providerMetadata: result.providerMetadata,
      modelId: result.response?.modelId,
    };

    logger.info({ usefulResults }, `Generated response:`);
    logger.debug({ result }, `Full generation result:`);

    return result;
  },
};
