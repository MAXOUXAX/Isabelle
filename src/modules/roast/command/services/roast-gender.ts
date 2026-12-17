import { billedTokens } from '@/ai/billed-tokens.js';
import { GLM_5_3_FLASH } from '@/ai/models/mistral-models.wrapped.js';
import { createLogger } from '@/utils/logger.js';
import {
  generateText,
  type LanguageModel,
  NoObjectGeneratedError,
  Output,
} from 'ai';
import { z } from 'zod';

const logger = createLogger('roast-gender');

/**
 * Despite the prompt, most roasts still gender the target through agreements
 * ("ta vie d'étudiante", "il t'a vu") or hesitate out loud ("inscrite…
 * pardon, inscrit"). A second, cheap call lists the spans to replace, and the
 * code applies them, so nothing else in the roast can change.
 */
const GENDER_FIX_PROMPT = `
Tu relis un roast écrit en français sur une personne de la promo, la cible,
dont personne ne connaît le genre. Relis-le phrase par phrase et liste chaque
passage qui donne un genre à la cible, et seulement ceux-là :

- un adjectif ou un participe accordé qui la désigne, surtout après "t'es",
  "tu es", "t'as été", "tu restes", "je t'ai", "il t'a" ou "t'" ("t'es venu",
  "t'es perdue", "il t'a vu", "t'es cohérente") ;
- un nom ou un déterminant genré qui la désigne ("un génie", "notre ami",
  "mon petit sac à merde", "Ma pauvre. Ma chérie.", "ta vie d'étudiante",
  "en version étudiante", "un certain Théo", "celui qui") ;
- un pronom "il", "elle", "lui-même" ou "elle-même" qui la désigne ;
- toute hésitation ou remarque sur son genre ("inscrite… pardon, inscrit",
  "celle ou celui", "inscrit·e", "nul(le)").

Pour chaque passage, donne un remplacement épicène : une tournure qui ne
s'accorde ni au masculin ni au féminin ("t'es venu pleurer" devient "tu viens
pleurer", "il t'a vu" devient "il a vu ton message", "ta vie d'étudiante"
devient "ta vie à l'école", "mon petit sac à merde" devient "espèce de sac à
merde"). Vérifie chaque remplacement : il ne doit contenir aucun adjectif,
participe ou nom accordé à la cible. "inscrit sur la liste", "tu restes
cohérent", "rester éveillé", "mon pauvre Camille" ou "le type qui" restent
masculins : préfère un
adjectif épicène ("logique", "capable", "minable"), "la personne qui", ou un
verbe ("sur la liste des inscriptions", "tu ne changes pas", "ouvrir les
yeux"). Une hésitation ou une remarque sur le genre disparaît. Jamais
de point médian, de parenthèses ni de forme double.

Ne liste rien d'autre. Un nom dont le genre ne change pas selon la personne
reste tel quel ("une catastrophe", "une raclure", "un boulet", "un parasite",
"trou du cul", "espèce de débile"), comme les images qui ne s'accordent pas à
la cible ("comme un poney devant un terminal") et les accords avec une chose
("une option que t'avais pas souscrite", "ta copie est rendue"). Ce qui
s'adresse à la promo ou parle des profs reste aussi tel quel ("Mes chers
étudiants", "Prenez-en de la graine", "elle" pour une prof).

Chaque "from" est recopié exactement depuis le roast, caractère pour caractère,
et "to" le remplace sans autre retouche : la phrase doit rester correcte une
fois le remplacement fait, accords des verbes qui suivent compris. Si rien ne
donne de genre à la cible, renvoie une liste vide.
`.trim();

/** A replacement longer than a sentence would rewrite more than the gender. */
const MAX_SPAN_LENGTH = 150;

const replacementsSchema = z.object({
  replacements: z.array(
    z.object({
      from: z.string().describe('Le passage exact, recopié du roast'),
      to: z.string().describe('Son remplacement épicène'),
    }),
  ),
});

export type Replacement = z.infer<
  typeof replacementsSchema
>['replacements'][number];

const escapeRegExp = (value: string): string =>
  value.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

/**
 * Matches a span as the model quoted it, even when it typed a straight
 * apostrophe, three dots or a single space where the roast has ’, … or a
 * line break.
 */
function spanPattern(span: string, { deleted }: { deleted: boolean }): RegExp {
  const source = span
    .trim()
    .split(/(\.\.\.|…|['’]|\s+)/)
    .map((part) => {
      if (part === '...' || part === '…') return String.raw`(?:\.\.\.|…)`;
      if (part === "'" || part === '’') return "['’]";
      if (/^\s+$/.test(part)) return String.raw`\s+`;
      return escapeRegExp(part);
    })
    .join('');

  // A deleted span takes the space before it along, so no double space stays.
  return new RegExp(deleted ? `[ \\t]?${source}` : source, 'g');
}

export function applyReplacements(
  text: string,
  replacements: readonly Replacement[],
): { text: string; skipped: Replacement[] } {
  const skipped: Replacement[] = [];
  let result = text;

  for (const replacement of replacements) {
    const { from, to } = replacement;
    const pattern = spanPattern(from, { deleted: to === '' });
    if (
      !from.trim() ||
      from.length > MAX_SPAN_LENGTH ||
      !pattern.test(result)
    ) {
      skipped.push(replacement);
      continue;
    }
    pattern.lastIndex = 0;
    result = result.replace(pattern, () => to);
  }

  return { text: result, skipped };
}

interface GenderFixResult {
  text: string;
  totalTokens: number;
  /** The replacements the model listed, and those missing from the roast. */
  replacements: Replacement[];
  skipped: Replacement[];
}

export async function removeTargetGender(
  roast: string,
  model: LanguageModel = GLM_5_3_FLASH,
): Promise<GenderFixResult> {
  try {
    const result = await generateText({
      model,
      instructions: GENDER_FIX_PROMPT,
      prompt: roast,
      output: Output.object({ schema: replacementsSchema }),
      temperature: 0,
      // At 'low' (Mistral maps 'medium' to it), half the roasts kept a masculine
      // agreement; 'high' caught them all for ~4 s more (10 drafts, 2026-12-17).
      reasoning: 'high',
    });
    const { replacements } = result.output;
    const { text, skipped } = applyReplacements(roast, replacements);

    logger.debug({ replacements, skipped }, 'Removed the target’s gender');

    return {
      text: text.trim() ? text : roast,
      totalTokens: billedTokens(result.usage),
      replacements,
      skipped,
    };
  } catch (error) {
    logger.warn({ error }, 'Gender fix failed, keeping the roast as written');

    return {
      text: roast,
      totalTokens:
        NoObjectGeneratedError.isInstance(error) && error.usage
          ? billedTokens(error.usage)
          : 0,
      replacements: [],
      skipped: [],
    };
  }
}
