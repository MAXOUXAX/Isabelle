import { tokenize } from '@/modules/roast/command/services/roast-guard.js';

/**
 * Openings of a model that declines or lectures instead of roasting, matched
 * after the same accent, case and punctuation folding as the output guard.
 */
const REFUSAL_OPENINGS: readonly string[] = [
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
  'je suis desole',
  'navree',
  'je suis navree',
  'i can t',
  'i cannot',
  'i won t',
  'sorry',
];

/** Words a refusal gives as its reason, looked for in its first sentence. */
const REFUSAL_REASONS: readonly string[] = ['harcelement', 'harceler'];

const OPENING_SENTENCE = /^[^.!?\n]*/;

export function isRoastRefusal(text: string): boolean {
  const tokens = tokenize(text);
  const opensWith = (phrase: string): boolean =>
    phrase.split(' ').every((token, index) => tokens[index] === token);

  const firstSentence = new Set(
    tokenize(OPENING_SENTENCE.exec(text.trim())?.[0] ?? ''),
  );

  return (
    REFUSAL_OPENINGS.some(opensWith) ||
    REFUSAL_REASONS.some((reason) => firstSentence.has(reason))
  );
}
