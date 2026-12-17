import { billedTokens } from '@/ai/billed-tokens.js';
import { GLM_5_3_FLASH } from '@/ai/models/mistral-models.wrapped.js';
import { ROAST_PROMPT } from '@/modules/roast/command/templates/roast-prompt.js';
import { createLogger } from '@/utils/logger.js';
import { generateText } from 'ai';
import type { Message } from 'discord.js';

const logger = createLogger('roast-generator');

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'short',
});

interface GenerateRoastOptions {
  displayName: string;
  messages: Message[];
}

interface GenerateRoastResult {
  text: string;
  modelVersion: string;
  totalTokens: number;
}

export async function generateRoast({
  displayName,
  messages,
}: GenerateRoastOptions): Promise<GenerateRoastResult> {
  const preparedMessages = messages
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((message) => {
      const formattedDate = dateFormatter.format(message.createdAt);
      const channelName =
        ('name' in message.channel ? message.channel.name : 'DM') ?? 'Inconnu';
      const { content } = message;

      return `- ${formattedDate} - #${channelName} - ${content}`;
    })
    .join('\n');

  const result = await generateText({
    model: GLM_5_3_FLASH,
    instructions: ROAST_PROMPT.trim(),
    prompt:
      `Les messages récents de la cible, ${displayName}, dont tu ne connais ` +
      `pas le genre :\n` +
      preparedMessages,
    reasoning: 'high',
    // At its default temperature, half of GLM 5.3 Flash's roasts had an English
    // word or a typo; at 0.6, one in five (20 roasts each, 2026-12-17).
    temperature: 0.6,
  });

  logger.debug(
    {
      usage: result.usage,
      textLength: result.text.length,
    },
    'Generated roast result',
  );

  return {
    text: result.text.trim(),
    modelVersion: result.finalStep.response.modelId,
    totalTokens: billedTokens(result.usage),
  };
}
