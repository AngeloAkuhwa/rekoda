/**
 * The open Codex threads on #449 at 2e16331 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Both failed closed: a single correction was asked about as though
 * it carried another record. Each is now one correction, and the neighbouring shapes that do carry
 * another record are pinned beside them so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const ankaraFromMusaAndSons = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa&Sons',
  description: 'ankara',
  amount: 50_000,
  productMention: 'ankara',
  quantity: 10,
};

describe("a total qualifier on the sale's own payment (Codex on #449 at 2e16331)", () => {
  it.each([
    'No, sold 4 caps not 3. Bola paid 40k in total',
    'No, sold 4 caps not 3. Bola paid 40k altogether',
    'No, sold 4 caps not 3. Bola paid 40k in all',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, sold 4 caps not 3. Ada paid 40k in total',
    'No, sold 4 caps not 3. Bola paid 40k in total for rent',
    'No, sold 4 caps not 3. Bola paid 40k in total. Rent 5k',
  ])('another payer, purpose or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a stored supplier name with an unspaced ampersand (Codex on #449 at 2e16331)', () => {
  it.each([
    ['No, I bought 12 ankara from Musa&Sons not 10', 'Musa&Sons'],
    ['No, I paid 40k to Musa&Sons not 30k', 'Musa&Sons'],
    ['No, I paid Musa&Sons 40k not 30k', 'Musa&Sons'],
  ])('%s offers %s to the supplier match', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('a name with no ampersand or other punctuation is offered as before', () => {
    expect(supplierMentionsIn('No, I bought 12 ankara from Musa not 10')).toContain('Musa');
  });
  it.each(['No, I bought 12 ankara from Musa&Sons not 10'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusaAndSons, [])).toBe(false);
  });
  it.each([
    'No, I bought 12 ankara from Tunde&Sons not 10',
    'No, I bought 12 ankara from Musa&Sons not 10. Rent 5k',
    'No, I bought 12 ankara from Musa&Sons not 10 and 5 lace from Tunde',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusaAndSons, [])).toBe(true);
  });
});
