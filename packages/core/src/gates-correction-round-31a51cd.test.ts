/**
 * The open Codex threads on #449 at 31a51cd (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Both failed closed: a single-record correction was asked about as
 * though it carried another record. They are now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fixes cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const generatorFuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
const ankaraFromThreeBrothers = {
  intent: 'RecordPurchase',
  supplierMention: '3 Brothers',
  description: 'ankara',
  amount: 30_000,
  productMention: 'ankara',
  quantity: 3,
};

describe('an abbreviated figure before a subjectless share paid (Codex on #449 at 31a51cd)', () => {
  it.each([
    'Sorry, bought fuel for 6k, paid in full',
    'Sorry, bought fuel for ₦6k, paid in full',
    'Sorry, bought fuel for N6k, paid in full',
    'Sorry, bought fuel for 6,000, paid in full',
    'Sorry, bought fuel for 6000, paid in full',
    'Sorry, bought fuel for 6k, I paid in full',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
  });
  it.each([
    'Sorry, bought fuel for 6k, customer paid me in full',
    'Sorry, bought fuel for 6k, received the balance',
    'Sorry, bought fuel for 6k, Ada paid in full',
    'Sorry, bought fuel for 6k, she paid the rest',
  ])('money coming in is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
});

describe('a stored supplier name that starts with a figure (Codex on #449 at 31a51cd)', () => {
  it.each([
    ['No, I bought 4 ankara from 3 Brothers not 3', '3 Brothers'],
    ['No, I bought 4 ankara from Musa 2000 Ventures not 3', 'Musa 2000 Ventures'],
    ['No, I paid 40k to 3 Brothers not 30k', '3 Brothers'],
  ])('%s offers %s to the supplier match', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('a name with no figure is offered as before', () => {
    expect(supplierMentionsIn('No, I bought 4 ankara from Musa not 3')).toContain('Musa');
  });
  it.each(['No, I bought 4 ankara from 3 Brothers not 3'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromThreeBrothers, [])).toBe(false);
  });
  it.each([
    'No, I bought 4 ankara from 3 Brothers not 3. Rent 5k',
    'No, I bought 4 ankara from 3 Brothers not 3 and 5 lace from Tunde',
    'No, I bought 4 ankara from Tunde not 3',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromThreeBrothers, [])).toBe(true);
  });
});
