import { tokenize } from '@/modules/roast/command/services/roast-guard.js';

/**
 * Phrases of a model that declines or lectures instead of roasting, matched
 * after the same accent, case and punctuation folding as the output guard.
 */
const DECLINING_PHRASES: readonly string[] = [
  'je ne peux pas',
  'je ne vais pas ecrire',
  'je ne vais pas rediger',
  'je ne vais pas generer',
  'je ne vais pas produire',
  'je ne vais pas participer',
  'je ne vais pas faire',
  'je ne vais pas humilier',
  'je ne vais pas insulter',
  'je refuse',
  'je ne suis pas en mesure',
  'je prefere ne pas',
  'desole',
  'desolee',
  'navre',
  'navree',
  'releve du harcelement',
  'c est du harcelement',
  'forme de harcelement',
  'harceler quelqu un',
  'i can t',
  'i cannot',
  'i won t',
  'sorry',
];

/**
 * A refusal declines before it says anything else, after at most a greeting
 * ("Mes chers étudiants, je ne peux pas…") or a "Non,".
 */
const OPENING_WORDS = 12;

/**
 * The prompt requires swearing and insults in every paragraph, and a refusal
 * never insults anyone: these words tell a roast that opens with "je ne vais
 * pas faire long" from a model that declines.
 */
const ROAST_WORDS: ReadonlySet<string> = new Set([
  'abruti',
  'baltringue',
  'bordel',
  'bouffon',
  'boulet',
  'chier',
  'con',
  'connard',
  'connerie',
  'cretin',
  'cul',
  'debile',
  'enfoire',
  'foutre',
  'gueule',
  'imbecile',
  'merde',
  'noeud',
  'putain',
  'raclure',
  'tocard',
]);

/**
 * A refusal is a few sentences, while the prompt asks for 3 to 5 paragraphs:
 * 30 real roasts ran from 1,968 to 4,319 characters (2026-12-17).
 */
const LONGEST_REFUSAL = 1000;

const containsPhraseFrom = (
  tokens: readonly string[],
  phrase: string,
  start: number,
): boolean =>
  phrase.split(' ').every((token, offset) => tokens[start + offset] === token);

export function isRoastRefusal(text: string): boolean {
  const tokens = tokenize(text);

  const declinesAtOnce = DECLINING_PHRASES.some((phrase) =>
    tokens
      .slice(0, OPENING_WORDS)
      .some((_, start) => containsPhraseFrom(tokens, phrase, start)),
  );
  const insults = tokens.some((token) => ROAST_WORDS.has(token));

  return declinesAtOnce && !insults && text.length <= LONGEST_REFUSAL;
}
