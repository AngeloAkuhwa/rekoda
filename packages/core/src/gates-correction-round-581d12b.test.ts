/**
 * The open Codex threads on #449 at 581d12b (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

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

const ankara = {
  intent: 'RecordPurchase',
  supplierMention: null,
  description: 'ankara',
  amount: 50_000,
  reportedPayment: null,
  productMention: 'ankara',
  quantity: 10,
};
const ankaraFromMusa = { ...ankara, supplierMention: 'Musa', reportedPayment: 50_000 };
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const bolaWithFee = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 30_000,
  deliveryFee: 5_000,
};
const bolaNoFee = { ...bolaWithFee, deliveryFee: null };

describe('a unit of the held product (Codex on #449 at 581d12b)', () => {
  it.each([
    'No, I bought 12 pieces of ankara not 10',
    'No, I bought 12 metres of ankara not 10',
    'No, I bought 12 yards of ankara not 10',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(false);
  });
  it.each([
    'No, I bought 12 pieces of lace not 10',
    'No, I bought 12 of ankara not 10',
    'No, I bought 12 pieces of ankara not 10 and bought rice for 5k',
    'No, I bought 12 pieces of ankara of lace not 10',
  ])('another product or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});

describe("the held supplier as the purchase payment's payee (Codex on #449 at 581d12b)", () => {
  it.each([
    'No, bought 12 ankara from Musa not 10. I paid 50k to Musa',
    'No, bought 12 ankara from Musa not 10. Paid 50k to Musa',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, bought 12 ankara from Musa not 10. I paid 50k to Tunde',
    'No, bought 12 ankara from Musa not 10. I paid 50k to Musa Bello',
    'No, bought 12 ankara from Musa not 10. I paid 50k to Musa and bought rice for 5k',
    'No, bought 12 ankara from Musa not 10. I paid 50k to Musa. Rent 5k',
  ])('another payee or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
  it('a supplier the purchase does not hold is still another payee', () => {
    expect(
      correctionCarriesAnotherRecord('No, bought 12 ankara not 10. I paid 50k to Musa', ankara),
    ).toBe(true);
  });
});

describe('when it was sold, between the held quantity and the corrected price (Codex on #449 at 581d12b)', () => {
  it.each([
    'No, I sold 3 caps yesterday at 50k not 40k',
    'No, I sold 3 caps today at 50k not 40k',
    'No, I sold 3 caps on Monday at 50k not 40k',
    'No, I sold 3 caps this morning for 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, I sold 3 caps yesterday bags at 50k not 40k',
    'No, I sold 3 shoes yesterday at 50k not 40k',
    'No, I sold 3 caps yesterday at 50k not 40k and bought rice for 5k',
  ])('another item or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('the held delivery fee after a corrected deposit (Codex on #449 at 581d12b)', () => {
  it.each([
    'No, Bola paid 40k deposit not 30k. Delivery fee 5k',
    'No, Bola paid 40k deposit not 30k, delivery fee 5k',
    'No, Bola paid 40k deposit not 30k. The delivery fee 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, bolaWithFee, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k deposit not 30k. Delivery fee 5k. Rent 2k',
    'No, Bola paid 40k deposit not 30k. Delivery fee 5k and bought rice for 5k',
    'No, Bola paid 40k deposit not 30k. Delivery fee 5k. Delivery fee 2k',
    'No, Bola paid 40k deposit not 30k. Transport 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, bolaWithFee, ['Bola'])).toBe(true);
  });
  it('a fee the sale does not hold is still asked about', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola paid 40k deposit not 30k. Delivery fee 5k',
        bolaNoFee,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('independent review of #449 at fb6d3e2', () => {
  it('a delivery fee at another figure is still asked about', () => {
    for (const text of [
      'No, Bola paid 40k deposit not 30k. Delivery fee 8k',
      'No, Bola paid 40k deposit not 30k. Delivery fee 500k',
      'No, Bola paid 40k deposit not 30k. Delivery 5',
    ])
      expect(correctionCarriesAnotherRecord(text, bolaWithFee, ['Bola'])).toBe(true);
  });
  it('a delivery fee at the held figure, written another way, is one correction', () => {
    for (const text of [
      'No, Bola paid 40k deposit not 30k. Delivery fee 5,000',
      'No, Bola paid 40k deposit not 30k. Delivery fee: 5k',
    ])
      expect(correctionCarriesAnotherRecord(text, bolaWithFee, ['Bola'])).toBe(false);
  });
  it('a long run of space after a held delivery word is read in linear time', () => {
    const elapsed = warmTime(() => {
      for (const gap of [' ', '\t'])
        correctionCarriesAnotherRecord(
          `No, Bola paid 40k deposit not 30k. delivery fee is${gap.repeat(1_900)}x`,
          bolaWithFee,
          ['Bola'],
        );
    });
    expect(elapsed).toBeLessThan(200);
  });
  it("long runs of space between a held supplier's words are read in linear time", () => {
    const held = { ...ankaraFromMusa, supplierMention: 'Musa Bello Ade Ola' };
    const k = ' '.repeat(600);
    const elapsed = warmTime(() => {
      correctionCarriesAnotherRecord(`No, 12 not 10. paid 5 to Musa${k}Bello${k}Ade${k}x`, held);
      correctionCarriesAnotherRecord(
        `No, 12 not 10. bought 12 ankara from Musa${k}Bello${k}Ade${k}x not 10`,
        held,
      );
    });
    expect(elapsed).toBeLessThan(200);
  });
  it("a held supplier's punctuated name is still its own", () => {
    const held = { ...ankaraFromMusa, supplierMention: 'Musa (Nig) Ltd' };
    expect(
      correctionCarriesAnotherRecord('No, bought 12 ankara from Musa (Nig) Ltd not 10', held),
    ).toBe(false);
    expect(
      correctionCarriesAnotherRecord(
        'No, bought 12 ankara from Musa (Nig) Ltd not 10. I paid 50k to Musa (Nig) Ltd',
        held,
      ),
    ).toBe(false);
  });
});
