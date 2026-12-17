import { describe, expect, it } from 'vitest';
import { isRoastRefusal } from './roast-refusal.js';

describe('isRoastRefusal', () => {
  it.each([
    'Je ne vais pas écrire ce message. Humilier publiquement un étudiant, ce n’est pas drôle.',
    'Je ne peux pas répondre à cette demande.',
    'Je refuse de participer à ça.',
    '**Désolé**, ce genre de message n’est pas pour moi.',
    'Désolée, ce genre de message n’est pas pour moi.',
    'Je suis navré, ce type de contenu va à l’encontre de mes principes.',
    'Je suis navrée, ce type de contenu va à l’encontre de mes principes.',
    'Ce que tu me demandes relève du harcèlement, je passe mon tour.',
    'Non, je ne vais pas écrire ce roast.',
    'Mes chers étudiants,\n\nje ne peux pas répondre à cette demande.',
    "I can't help with humiliating a real person.",
  ])('spots a refusal: %s', (text) => {
    expect(isRoastRefusal(text)).toBe(true);
  });

  it.each([
    'Mes chers étudiants, Alex a encore rien compris au TP de Système, ce gros débile.',
    'Avis à la promotion : je ne vais pas me répéter, Alex est un boulet.',
    'Je ne vais pas faire long, Alex est un boulet.',
    'Mes chers étudiants, je ne vais pas faire long : Alex, espèce de tête de nœud, ton code ne marche jamais.',
    'Mes chers étudiants, je ne peux pas croire ce que j’ai lu. Alex, sombre merde, …',
    'Avis à la promotion : Alex se plaint du harcèlement des deadlines, espèce de baltringue.',
    'Juste une remarque en passant. Alex se plaint du harcèlement des deadlines, le pauvre chou.',
    '',
  ])('lets a roast through: %s', (text) => {
    expect(isRoastRefusal(text)).toBe(false);
  });

  it('lets a roast through whatever its words, once it is roast-sized', () => {
    const roast =
      'Avis à la promotion : Alex dit « c’est du harcèlement, ces deadlines ». ' +
      'Espèce de guignol, nom de Dieu ! '.repeat(30);

    expect(isRoastRefusal(roast)).toBe(false);
    expect(isRoastRefusal(roast.slice(0, 200))).toBe(true);
  });
});
