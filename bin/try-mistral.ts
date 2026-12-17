/**
 * Sends one real roast and one real agenda rewrite to Mistral, through the
 * bot's own code, to check the key, the model and the web search end to end.
 *
 *   MISTRAL_API_KEY=... LOG_LEVEL=debug npx tsx bin/try-mistral.ts
 *
 * The roast's debug log line "Generated roast result" counts the web searches.
 */
import type { Message } from 'discord.js';

if (!process.env.MISTRAL_API_KEY) {
  console.error('Set MISTRAL_API_KEY to run this script.');
  process.exit(1);
}

// The config module requires these at import, but no Discord call is made.
process.env.DISCORD_TOKEN ??= 'unused';
process.env.DISCORD_CLIENT_ID ??= 'unused';
process.env.SCHEDULE_URL ??= 'https://example.invalid/schedule.ics';

const { generateRoast } =
  await import('@/modules/roast/command/services/roast-generator.js');
const { agendaAssistant } =
  await import('@/modules/agenda/services/ai/agenda-assistant.js');
const { classifyMistralError } = await import('@/ai/mistral-error.js');

function fakeMessage(content: string, minutesAgo: number): Message {
  return {
    content,
    createdAt: new Date(Date.now() - minutesAgo * 60_000),
    channel: { name: 'general' },
  } as unknown as Message;
}

console.log('\n--- Roast ---');
try {
  console.log(
    await generateRoast({
      displayName: 'Alex',
      messages: [
        fakeMessage(
          "j'ai encore rien compris au TP de Système, quelqu'un a la correction ?",
          90,
        ),
        fakeMessage(
          'le partiel de GRO était trop dur, j’ai fini en 20 minutes',
          60,
        ),
        fakeMessage('qui vient au bar ce soir ? je paie pas', 5),
      ],
    }),
  );
} catch (error) {
  console.log('Failed:', classifyMistralError(error));
}

const agenda = await agendaAssistant.execute({
  title: 'devoir droit',
  description: 'lire le contrat de travail et répondre aux 3 questions',
});
console.log('\n--- Agenda ---');
console.log(agenda ?? 'null: the call failed, see the logs above');
