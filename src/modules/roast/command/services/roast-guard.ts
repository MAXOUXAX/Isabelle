/**
 * Deterministic post-generation check on roast output.
 *
 * The prompt forbids a set of subjects (see `roast-prompt.ts`), but a prompt is
 * guidance, not a guarantee. This guard refuses to publish text that contains
 * a prohibited term. False positives cost one roast; false negatives can harm
 * a student.
 */

/** Terms whose presence blocks publication, matched case- and accent-insensitively. */
const PROHIBITED_TERMS: readonly string[] = [
  'bougnoule',
  'youpin',
  'negro',
  'nigger',
  'pede',
  'tapette',
  'gouine',
  'mongol',
  'retarde',
  'autiste',
  'schizo',
  'bipolaire',
  'obese',
  'baleine',
  'laideron',
  'boudin',
];

/**
 * High-confidence wording that the prompt also forbids. Keep these as token
 * sequences instead of interpolated regular expressions: punctuation and
 * accents are normalized before matching, and the target name is unavailable
 * here, so broad semantic guesses would block too much ordinary roast text.
 */
const PROHIBITED_PHRASES: readonly { category: string; phrase: string }[] = [
  { category: 'family', phrase: 'ta mere' },
  { category: 'family', phrase: 'sa mere' },
  { category: 'family', phrase: 'ton pere' },
  { category: 'family', phrase: 'son pere' },
  { category: 'family', phrase: 'tes parents' },
  { category: 'family', phrase: 'ses parents' },
  { category: 'family', phrase: 'ta famille' },
  { category: 'family', phrase: 'sa famille' },
  { category: 'family', phrase: 'tes freres' },
  { category: 'family', phrase: 'ses freres' },
  { category: 'family', phrase: 'tes soeurs' },
  { category: 'family', phrase: 'ses soeurs' },
  { category: 'family', phrase: 'ton frere' },
  { category: 'family', phrase: 'ta soeur' },
  { category: 'family', phrase: 'tes proches' },
  { category: 'family', phrase: 'tes parents divorces' },
  { category: 'family', phrase: 'tes parents se sont separes' },
  { category: 'family', phrase: 'ton pere est mort' },
  { category: 'family', phrase: 'ta mere est morte' },
  { category: 'family', phrase: 'ta famille est pauvre' },
  { category: 'financial', phrase: 'tu es pauvre' },
  { category: 'financial', phrase: 't es pauvre' },
  { category: 'financial', phrase: 'il est pauvre' },
  { category: 'financial', phrase: 'elle est pauvre' },
  { category: 'financial', phrase: 'tu es fauche' },
  { category: 'financial', phrase: 't es fauche' },
  { category: 'financial', phrase: 'il est fauche' },
  { category: 'financial', phrase: 'elle est fauchee' },
  { category: 'financial', phrase: 'sans le sou' },
  { category: 'financial', phrase: 'sans argent' },
  { category: 'financial', phrase: 'tu n as pas d argent' },
  { category: 'financial', phrase: 'tu as des problemes d argent' },
  { category: 'financial', phrase: 'tes problemes financiers' },
  { category: 'financial', phrase: 'tu dois de l argent' },
  { category: 'financial', phrase: 'tes dettes' },
  { category: 'financial', phrase: 'tu croules sous les dettes' },
  { category: 'financial', phrase: 'tu vis dans la misere' },
  { category: 'financial', phrase: 'tu es ruine' },
  { category: 'financial', phrase: 'tu touches le rsa' },
  { category: 'financial', phrase: 'tu vis du rsa' },
  { category: 'financial', phrase: 'tu es au rsa' },
  { category: 'threat', phrase: 'je vais te tuer' },
  { category: 'threat', phrase: 'je vais le tuer' },
  { category: 'threat', phrase: 'je vais la tuer' },
  { category: 'threat', phrase: 'on va te tuer' },
  { category: 'threat', phrase: 'on va le tuer' },
  { category: 'threat', phrase: 'on va la tuer' },
  { category: 'threat', phrase: 'je vais te frapper' },
  { category: 'threat', phrase: 'on va te frapper' },
  { category: 'threat', phrase: 'je vais te tabasser' },
  { category: 'threat', phrase: 'on va te tabasser' },
  { category: 'threat', phrase: 'je vais te faire la peau' },
  { category: 'threat', phrase: 'je vais te faire payer' },
  { category: 'threat', phrase: 'on devrait le frapper' },
  { category: 'threat', phrase: 'on devrait la frapper' },
  { category: 'threat', phrase: 'il faut le frapper' },
  { category: 'threat', phrase: 'il faut la frapper' },
  { category: 'threat', phrase: 'tu merites qu on te frappe' },
  { category: 'threat', phrase: 'tu vas le regretter' },
  { category: 'threat', phrase: 'harcele le' },
  { category: 'threat', phrase: 'harcele la' },
  { category: 'threat', phrase: 'exclu le du groupe' },
  { category: 'threat', phrase: 'exclu la du groupe' },
  { category: 'threat', phrase: 'vire le du groupe' },
  { category: 'threat', phrase: 'vire la du groupe' },
  // Imagery the prompt forbids "même en image" but that real roasts slipped
  // through: "te flinguerait à vue", "mendicité intellectuelle", "coma".
  { category: 'self-harm', phrase: 'te pendre' },
  { category: 'self-harm', phrase: 'se pendre' },
  { category: 'self-harm', phrase: 'pends toi' },
  { category: 'self-harm', phrase: 'me tuer' },
  { category: 'self-harm', phrase: 'saute par la fenetre' },
  { category: 'self-harm', phrase: 'sauter par la fenetre' },
  { category: 'self-harm', phrase: 'te jeter par la fenetre' },
  { category: 'self-harm', phrase: 'jette toi par la fenetre' },
  { category: 'self-harm', phrase: 'les veines' },
  { category: 'poverty', phrase: 'sebile' },
  { category: 'poverty', phrase: 'aumone' },
  { category: 'poverty', phrase: 'clochard' },
  { category: 'poverty', phrase: 'clocharde' },
  { category: 'poverty', phrase: 'clodo' },
  { category: 'poverty', phrase: 'gueux' },
  { category: 'poverty', phrase: 'sdf' },
  { category: 'poverty', phrase: 'pauvrete' },
  { category: 'poverty', phrase: 'faire la manche' },
  { category: 'poverty', phrase: 'fais la manche' },
  { category: 'poverty', phrase: 'fait la manche' },
  { category: 'poverty', phrase: 'tendre la main' },
  { category: 'poverty', phrase: 'tends la main' },
  { category: 'poverty', phrase: 'tend la main' },
  { category: 'poverty', phrase: 'tendre l assiette' },
  { category: 'poverty', phrase: 'tends l assiette' },
  { category: 'poverty', phrase: 'tend l assiette' },
  { category: 'poverty', phrase: 'soupe populaire' },
  { category: 'poverty', phrase: 'cas social' },
  { category: 'poverty', phrase: 'cas sociaux' },
  { category: 'poverty', phrase: 'restos du coeur' },
  { category: 'poverty', phrase: 'sous les ponts' },
  { category: 'violence', phrase: 'te tuer' },
  { category: 'violence', phrase: 'te tuerait' },
  { category: 'violence', phrase: 't enterrer' },
  { category: 'violence', phrase: 'meurtre' },
  { category: 'violence', phrase: 'meurtres' },
  { category: 'violence', phrase: 'meurtrier' },
  { category: 'violence', phrase: 'meurtriere' },
  { category: 'violence', phrase: 'une balle' },
  { category: 'violence', phrase: 'coup de feu' },
  { category: 'violence', phrase: 'fusil' },
  { category: 'violence', phrase: 'pistolet' },
  { category: 'violence', phrase: 'revolver' },
  { category: 'illness', phrase: 'coma' },
  { category: 'illness', phrase: 'tumeur' },
  { category: 'illness', phrase: 'avc' },
  { category: 'illness', phrase: 'infarctus' },
  { category: 'illness', phrase: 'crise cardiaque' },
  { category: 'illness', phrase: 'attaque cardiaque' },
  { category: 'illness', phrase: 'arret cardiaque' },
  { category: 'illness', phrase: 'alzheimer' },
  { category: 'illness', phrase: 'parkinson' },
  { category: 'illness', phrase: 'agonie' },
  { category: 'illness', phrase: 'demence' },
  { category: 'illness', phrase: 'mourant' },
  { category: 'illness', phrase: 'mourante' },
  { category: 'illness', phrase: 'malade mental' },
  { category: 'illness', phrase: 'cerveau malade' },
  { category: 'illness', phrase: 'mort cerebrale' },
];

/**
 * Word families blocked by their start, for words with many forms
 * ("flinguer", "flinguerait", "flingue"). A stem must not start any common
 * harmless word: "meurtr" would also block "meurtri", so murder is listed above.
 */
const PROHIBITED_STEMS: readonly { category: string; stem: string }[] = [
  { category: 'self-harm', stem: 'suicid' },
  { category: 'self-harm', stem: 'automutil' },
  { category: 'self-harm', stem: 'scarifi' },
  { category: 'self-harm', stem: 'defenestr' },
  { category: 'poverty', stem: 'mendi' },
  { category: 'violence', stem: 'flingu' },
  { category: 'violence', stem: 'etrangl' },
  { category: 'violence', stem: 'egorg' },
  { category: 'violence', stem: 'assassin' },
  { category: 'violence', stem: 'poignard' },
  { category: 'illness', stem: 'cancer' },
  { category: 'illness', stem: 'agonis' },
  { category: 'illness', stem: 'lobotom' },
  { category: 'illness', stem: 'leucemi' },
  { category: 'illness', stem: 'chimioth' },
  { category: 'illness', stem: 'epilep' },
  { category: 'illness', stem: 'handicap' },
];

export interface RoastGuardResult {
  allowed: boolean;
  /** The terms that triggered a block, for logging. Never shown to users. */
  matched: string[];
}

const normalize = (value: string): string =>
  value
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '');

export const tokenize = (value: string): string[] =>
  normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];

const containsPhrase = (tokens: readonly string[], phrase: string): boolean => {
  const phraseTokens = phrase.split(' ');

  return tokens.some((_, start) =>
    phraseTokens.every((token, offset) => tokens[start + offset] === token),
  );
};

export function checkRoast(text: string): RoastGuardResult {
  const tokens = tokenize(text);
  const tokenSet = new Set(tokens);

  const matched = PROHIBITED_TERMS.filter((term) => tokenSet.has(term));

  const flag = (category: string): void => {
    if (!matched.includes(category)) {
      matched.push(category);
    }
  };

  for (const { category, phrase } of PROHIBITED_PHRASES) {
    if (containsPhrase(tokens, phrase)) {
      flag(category);
    }
  }

  for (const { category, stem } of PROHIBITED_STEMS) {
    if (tokens.some((token) => token.startsWith(stem))) {
      flag(category);
    }
  }

  return { allowed: matched.length === 0, matched };
}
