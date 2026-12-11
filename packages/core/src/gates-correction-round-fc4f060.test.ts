/**
 * The open Codex threads on #449 at fc4f060 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 40_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};
const capsPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 30_000,
};

describe("a unit word after a corrected deposit's named price (Codex on #449 at fc4f060)", () => {
  it.each([
    'No, Bola paid 40k deposit not 30k, price 60k each',
    'No, Bola paid 40k deposit not 30k, price 60k each not 50k each',
    'No, Bola paid 40k deposit not 30k, price 60k apiece',
    'No, Bola paid 40k deposit not 30k, price 60k per unit',
    'No, Bola paid 40k deposit not 30k. Price is 60k each.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k deposit not 30k, price 60k each and bought rice',
    'No, Bola paid 40k deposit not 30k, price 60k each. Ada paid 5k',
    'No, Bola paid 40k deposit not 30k, price 60k each, rent 2k',
    'No, Bola paid 40k deposit not 30k, price 60k each for rice',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe('the stored supplier named before the payment amount (Codex on #449 at fc4f060)', () => {
  it.each([
    ['No, 12 not 10. I paid Musa 40k', 'Musa'],
    ['No, 12 not 10. Sent Musa Bello ₦40,000', 'Musa Bello'],
    ['No, 12 not 10. I transferred Musa 40,000.00 naira', 'Musa'],
  ])('%s offers the payee', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it.each([
    'No, 12 not 10. I paid Musa 40k',
    'No, 12 not 10. I paid Musa 40k.',
    'No, 12 not 10. I paid Musa ₦40,000',
    'No, 12 not 10. I sent Musa 40000 naira',
  ])('%s is one correction once the stored supplier is recognised', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, 12 not 10. I paid Ade 40k',
    'No, 12 not 10. I paid Musa Bello 40k',
    'No, 12 not 10. I paid Musa 40k and bought rice for 3k',
    'No, 12 not 10. I paid Musa 40k for rice',
    'No, 12 not 10. I paid Musa 40k. Rent 5k',
  ])('another payee or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe('a unit word after a payment correction is not set aside (independent review of #449 at e9e877d)', () => {
  it.each([
    ['No, Bola and Ada paid 40k deposit not 30k each', ['Bola', 'Ada']],
    ['No, Bola, Ada and Tunde paid 40k deposit not 30k each', ['Bola', 'Ada', 'Tunde']],
    ['No, Bola and Ada paid 40k upfront not 30k each', ['Bola', 'Ada']],
    ['No, Bola and Ada paid 40k deposit not 30k per one', ['Bola', 'Ada']],
    ['No, Bola and Ada paid 40k deposit not 30k each, thanks', ['Bola', 'Ada']],
    ['No, they paid 40k deposit not 30k each', ['Bola']],
  ])('%s is still asked about', (text, names) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, names)).toBe(true);
  });
});
