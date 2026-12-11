/**
 * The open Codex threads on #449 at 09035ce (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

/** Milliseconds a second run of `check` takes: the first run warms every pattern the inputs reach,
 * so the clock measures how the gate scales with the input, not its first call (CI on #449 at
 * 923c7fa: a cold first run took 224 ms). A pattern that backtracks super-linearly is as slow on the
 * second run. */
function warmTime(check: () => void): number {
  check();
  const start = performance.now();
  check();
  return performance.now() - start;
}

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
const capsToLongName = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola Ade Ige Okafor' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};

describe('a decimal payment amount before the stored supplier as payee (Codex on #449 at 09035ce)', () => {
  it.each([
    ['No, 12 not 10. I paid 40,000.00 to Musa', 'Musa'],
    ['No, 12 not 10. Sent 40000.50 to Musa', 'Musa'],
    ['No, 12 not 10. I paid ₦40,000.00 to Musa Bello', 'Musa Bello'],
  ])('%s offers the payee', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('a sentence stop before "to" still ends the amount', () => {
    expect(supplierMentionsIn('No, 12 not 10. I paid 40k. To Musa I owe nothing')).toEqual([]);
  });
  it.each(['No, 12 not 10. I paid 40,000.00 to Musa', 'No, 12 not 10. I paid 40000.00 to Musa.'])(
    '%s is one correction once the stored supplier is recognised',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
    },
  );
  it.each([
    'No, 12 not 10. I paid 40,000.00 to Ade',
    'No, 12 not 10. I paid 40,000.00 to Musa and bought rice for 3k',
  ])('another payee or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe("the draft's named fields after a corrected deposit (Codex on #449 at 09035ce)", () => {
  it.each([
    'No, Bola paid 40k deposit not 30k, price 60k',
    'No, Bola paid 40k deposit not 30k, price 60k not 50k',
    'No, Bola paid 40k deposit not 30k. Price 60k',
    'No, Bola paid 40k deposit not 30k, price is still 50k',
    'No, Bola paid 40k deposit not 30k cash, price 60k. Thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k deposit not 30k, price 60k and bought rice',
    'No, Bola paid 40k deposit not 30k, price 60k. Ada paid 5k',
    'No, Bola paid 40k deposit not 30k, price 60k, rent 2k',
    'No, Bola paid 40k deposit not 30k, price 60k for rice',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe("a held customer's full name of four or more words as a receipt's source (Codex on #449 at 09035ce)", () => {
  it.each([
    'No, price 60k not 50k. I received 40k from Bola Ade Ige Okafor',
    'No, price 60k not 50k. I received 40k from Bola Ade Ige Okafor by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToLongName, ['Bola Ade Ige Okafor'])).toBe(
      false,
    );
  });
  it.each([
    'No, price 60k not 50k. I received 40k from Bola Ade Ige',
    'No, price 60k not 50k. I received 40k from Bola Ade Ige Okafor Tunde',
    'No, price 60k not 50k. I received 40k from Tunde Ade Ige Okafor',
    'No, price 60k not 50k. I received 40k from Bola Ade Ige Okafor and bought rice for 3k',
  ])('another source or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToLongName, ['Bola Ade Ige Okafor'])).toBe(
      true,
    );
  });
});

describe('the named fields after a corrected deposit, bounded (Codex on #449 at 09035ce)', () => {
  const bolaWithFee = { ...capsPaid, deliveryFee: 5_000 };
  it('a delivery fee at another figure is still asked about after a named field', () => {
    for (const text of [
      'No, Bola paid 40k deposit not 30k, price 60k, delivery fee 8k',
      'No, Bola paid 40k deposit not 30k, delivery fee 8k',
    ])
      expect(correctionCarriesAnotherRecord(text, bolaWithFee, ['Bola'])).toBe(true);
  });
  it('a long run of space inside a named field is read in linear time', () => {
    const elapsed = warmTime(() => {
      for (const gap of [' ', '\t'])
        for (const field of ['price is', 'price is still', 'price:', ', price 60k not'])
          correctionCarriesAnotherRecord(
            `No, Bola paid 40k deposit not 30k, ${field}${gap.repeat(1_900)}x`,
            capsPaid,
            ['Bola'],
          );
    });
    expect(elapsed).toBeLessThan(200);
  });
});
