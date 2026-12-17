import {
  classifyMistralError,
  type MistralFailureKind,
} from '@/ai/mistral-error.js';
import { environment } from '@/utils/environment.js';
import { createLogger } from '@/utils/logger.js';
import { ChatInputCommandInteraction, MessageFlags } from 'discord.js';

const logger = createLogger('roast-error-handler');

interface HandleRoastErrorOptions {
  interaction: ChatInputCommandInteraction;
  fallbackContent: string;
  hasDeferred: boolean;
  error?: unknown;
}

const MESSAGE_BY_FAILURE: Record<MistralFailureKind, string | null> = {
  'invalid-key':
    "Impossible de générer ce roast : la clé d'accès à l'IA n'est plus valide. Préviens un administrateur.",
  'allowance-exhausted':
    "Impossible de générer ce roast : le crédit d'IA d'Isabelle est épuisé. Préviens un administrateur.",
  'rate-limited':
    'Trop de roasts demandés en même temps. Réessaie dans une minute.',
  unavailable:
    "Le service d'IA est indisponible pour le moment. Réessaie dans quelques instants.",
  unknown: null,
};

export async function handleRoastError({
  interaction,
  fallbackContent,
  hasDeferred,
  error,
}: HandleRoastErrorOptions): Promise<void> {
  try {
    const failure = error ? classifyMistralError(error) : null;
    let contentToSend =
      (failure && MESSAGE_BY_FAILURE[failure.kind]) ?? fallbackContent;

    if (failure?.details && environment !== 'production') {
      contentToSend += `\n\n-# Debug: ${failure.details}`;
    }

    if (interaction.deferred || interaction.replied || hasDeferred) {
      await interaction.editReply(contentToSend);
      return;
    }

    await interaction.reply({
      content: contentToSend,
      flags: MessageFlags.Ephemeral,
    });
  } catch (replyError) {
    logger.warn({ replyError }, 'Failed to send fallback roast response');
  }
}
