/**
 * The open Codex threads on #449 at 685b20d (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 50_000,
};
const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 40_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};

describe("a payment noun in the record's own receipt (Codex on #449 at 685b20d)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. I received 50k',
    'No, Bola bought 4 caps not 3. I received payment of 50k',
    'No, Bola bought 4 caps not 3. I received a payment of 50k',
    'No, Bola bought 4 caps not 3. I received the payment of ₦50,000 by transfer',
    'No, Bola bought 4 caps not 3. Bola made a payment of 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. I received payment of 50k from Ada',
    'No, Bola bought 4 caps not 3. I received payment of 50k for rice',
    'No, Bola bought 4 caps not 3. I received payment of 50k and bought rice for 3k',
    'No, Bola bought 4 caps not 3. Ada made a payment of 50k',
    'No, Bola bought 4 caps not 3. I received another payment of 50k',
  ])('another payer or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe('an unchanged-field clause after a labelled quantity correction (Codex on #449 at 685b20d)', () => {
  it.each([
    'No, bought 12 ankara not 10. Price unchanged',
    'No, quantity bought was 12 not 10. Price unchanged',
    'No, quantity bought was 12 not 10. Same price',
    'No, quantity bought was 12 not 10. Everything else is the same',
    'No, quantity bought was 12 not 10, price unchanged. Thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, quantity bought was 12 not 10. Price unchanged. Rent 5k',
    'No, quantity bought was 12 not 10. Price unchanged and bought rice for 3k',
    'No, quantity bought was 12 not 10. Same price. I paid Ade 40k',
    'No, quantity bought was 12 not 10. Bought rice for 3k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});
