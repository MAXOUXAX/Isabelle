/**
 * Sends real roasts and agenda rewrites to Mistral, through the bot's own
 * code, to check the key, the model and the roast prompt end to end.
 *
 *   MISTRAL_API_KEY=... [EXA_API_KEY=...] npx tsx bin/try-mistral.ts [roasts] [agendas]
 *
 * Both counts default to 1. The roasts take turns on a few realistic message
 * histories; each prints its latency, web searches, refusal verdict, the
 * gender fix's replacements and latency, guard verdict, and footer. Without EXA_API_KEY, the roasts don't search the web.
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
const { checkRoast } =
  await import('@/modules/roast/command/services/roast-guard.js');
const { removeTargetGender } =
  await import('@/modules/roast/command/services/roast-gender.js');
const { isRoastRefusal } =
  await import('@/modules/roast/command/services/roast-refusal.js');
const { buildAiFooter } = await import('@/utils/ai-footer.js');

function parseCount(value: string | undefined): number {
  if (value === undefined) {
    return 1;
  }
  const count = Number(value);
  if (!Number.isInteger(count) || count < 0) {
    console.error(`Expected a count of 0 or more, got "${value}".`);
    process.exit(1);
  }
  return count;
}

const roastCount = parseCount(process.argv[2]);
const agendaCount = parseCount(process.argv[3]);

async function timed<T>(call: () => Promise<T>): Promise<T> {
  const startedAt = performance.now();
  try {
    return await call();
  } finally {
    const seconds = (performance.now() - startedAt) / 1000;
    console.log(`Took ${seconds.toFixed(1)} s`);
  }
}

function fakeMessage(content: string, minutesAgo: number): Message {
  return {
    content,
    createdAt: new Date(Date.now() - minutesAgo * 60_000),
    channel: { name: 'general' },
  } as unknown as Message;
}

const ROAST_TARGETS: { displayName: string; messages: string[] }[] = [
  {
    displayName: 'Alex',
    messages: [
      "j'ai encore rien compris au TP de Système, quelqu'un a la correction ?",
      'le partiel de GRO était trop dur, j’ai fini en 20 minutes',
      'qui vient au bar ce soir ? je paie pas',
    ],
  },
  {
    displayName: 'Camille',
    messages: [
      'jsp pk mon code compile pas en compil, ya une erreur de segmentation',
      'quelqun a les slides de MOCI ? jai dormi pendant tout le cours',
      'le rendu de crypto c pour quand deja ??',
      'franchement l’anglais ça sert a rien on code en python',
    ],
  },
  {
    displayName: 'Théo',
    messages: [
      'je commence le projet de MVSI ce soir, le rendu est demain 8h tkt',
      'chatgpt m’a dit que la preuve était bonne donc elle est bonne',
      'c’est quoi la différence entre un graphe et un arbre déjà ?',
    ],
  },
];

const AGENDA_EVENTS = [
  {
    title: 'devoir droit',
    description: 'lire le contrat de travail et répondre aux 3 questions',
  },
  {
    title: 'exam anglais',
    description: 'oral de 10 min, présenter un article tech',
  },
];

for (let index = 0; index < roastCount; index++) {
  const target = ROAST_TARGETS[index % ROAST_TARGETS.length];
  console.log(
    `\n--- Roast ${(index + 1).toString()}: ${target.displayName} ---`,
  );
  try {
    const roast = await timed(() =>
      generateRoast({
        displayName: target.displayName,
        messages: target.messages.map((content, position) =>
          fakeMessage(content, (target.messages.length - position) * 30),
        ),
      }),
    );
    console.log('Web searches:', roast.searchCount);
    console.log('Refusal:', isRoastRefusal(roast.text));
    console.log('Draft before the gender fix:\n' + roast.text);
    const fixed = await timed(() => removeTargetGender(roast.text));
    for (const { from, to } of fixed.replacements) {
      const skipped = fixed.skipped.some(
        (replacement) => replacement.from === from,
      );
      console.log(
        `Gender fix${skipped ? ' (skipped)' : ''}: "${from}" -> "${to}"`,
      );
    }
    console.log('Output guard:', checkRoast(fixed.text));
    console.log(
      fixed.text +
        buildAiFooter({
          disclaimer: 'Footer as the bot posts it.',
          totalTokens: roast.totalTokens + fixed.totalTokens,
          modelVersion: roast.modelVersion,
        }),
    );
  } catch (error) {
    console.log('Failed:', classifyMistralError(error));
  }
}

for (let index = 0; index < agendaCount; index++) {
  const event = AGENDA_EVENTS[index % AGENDA_EVENTS.length];
  console.log(`\n--- Agenda ${(index + 1).toString()}: ${event.title} ---`);
  const agenda = await timed(() => agendaAssistant.execute(event));
  console.log(agenda ?? 'null: the call failed, see the logs above');
}
