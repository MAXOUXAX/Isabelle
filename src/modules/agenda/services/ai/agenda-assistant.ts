import { billedTokens } from '@/ai/billed-tokens.js';
import { GLM_5_3_FLASH } from '@/ai/models/mistral-models.wrapped.js';
import { createLogger } from '@/utils/logger.js';
import { generateText, type LanguageModel, Output } from 'ai';
import { z } from 'zod';
import { AGENDA_ASSISTANT_PROMPT } from '../prompts/agenda-assistant.prompt.js';
import type { AiAssistant } from './ai-assistant.interface.js';

const logger = createLogger('agenda-assistant');

export const DEFAULT_AGENDA_EMOJI = '📅';

const enhancedEventSchema = z.object({
  title: z.string().trim().min(1).describe('Le titre amélioré'),
  description: z.string().trim().min(1).describe('La description améliorée'),
  emoji: z.string().trim().min(1).describe('Un seul emoji de la matière'),
});

export interface AgendaAssistantInput {
  title: string;
  description: string;
}

export interface AgendaAssistantOutput {
  title: string;
  description: string;
  emoji: string;
  modelVersion: string;
  totalTokens: number;
}

export class AgendaAssistant implements AiAssistant<
  AgendaAssistantInput,
  AgendaAssistantOutput
> {
  constructor(private readonly model: LanguageModel) {}

  async execute(
    input: AgendaAssistantInput,
  ): Promise<AgendaAssistantOutput | null> {
    try {
      const result = await generateText({
        model: this.model,
        instructions: AGENDA_ASSISTANT_PROMPT,
        prompt: `Titre: ${input.title}\n\nDescription: ${input.description}`,
        output: Output.object({ schema: enhancedEventSchema }),
        temperature: 0.1,
        // GLM 5.3 Flash's lowest level: it then answers without thinking.
        reasoning: 'low',
      });

      logger.debug(
        { original: input, enhanced: result.output },
        'Enhanced event',
      );
      return {
        ...result.output,
        modelVersion: result.finalStep.response.modelId,
        totalTokens: billedTokens(result.usage),
      };
    } catch (error) {
      logger.error({ error, input }, 'Failed to enhance agenda event');
      return null;
    }
  }
}

export const agendaAssistant = new AgendaAssistant(GLM_5_3_FLASH);
