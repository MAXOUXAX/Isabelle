import { MISTRAL_LARGE_4_CONVERSATION } from '@/ai/models/mistral-models.wrapped.js';
import { ROAST_PROMPT } from '@/modules/roast/command/templates/roast-prompt.js';
import { createLogger } from '@/utils/logger.js';
import { mistral } from '@ai-sdk/mistral';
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
    model: MISTRAL_LARGE_4_CONVERSATION,
    // Mistral runs the searches on its side, all within this one call.
    tools: { web_search: mistral.tools.webSearch() },
    instructions: ROAST_PROMPT.trim(),
    prompt:
      `La liste des messages récents de l'utilisateur cible, ${displayName} :\n` +
      preparedMessages,
    // 'medium' is accepted by the API, but Large 4 then refused the roast prompt
    // 3 times out of 3 (2026-12-17). The SDK would also silently send 'high'
    // for it on this endpoint, as it only knows 'none' and 'high' there.
    reasoning: 'high',
  });

  logger.debug(
    {
      usage: result.usage,
      textLength: result.text.length,
      searches: result.toolCalls.length,
      sources: result.sources.length,
    },
    'Generated roast result',
  );

  return {
    text: result.text.trim(),
    modelVersion: result.finalStep.response.modelId,
    totalTokens: result.usage.totalTokens ?? 0,
  };
}
