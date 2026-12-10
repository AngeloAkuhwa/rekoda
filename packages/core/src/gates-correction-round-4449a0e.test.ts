/**
 * The five open Codex threads on #449 at 4449a0e that this round fixes (OD-79, OWN-102(2)). Each one
 * over-asked: a single correction was read as carrying another record, so the merchant was asked and
 * the wrong draft stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: null,
  productMention: 'ankara',
  quantity: 10,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 30_000,
};

describe('the purchase supplier repeated in its own correction (Codex on #449 at 4449a0e)', () => {
  it.each(['No, I bought 12 ankara from Musa not 10', 'No, bought 12 ankara from Musa not 10'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
    },
  );
  it.each([
    'No, I bought 12 ankara from Tunde not 10',
    'No, I bought 12 ankara from Musa not 10. Bought rice 20k from Musa',
    'No, I bought 12 ankara from Musa not 10 and 5 lace from Musa',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe('the held customer "took" goods (Codex on #449 at 4449a0e)', () => {
  it.each(['No, Bola took 4 caps not 3', 'No, Bola takes 4 caps not 3'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, Ada took 4 caps not 3',
    'No, Bola took 4 caps not 3. Ada took 2 caps',
    'No, 4 not 3. Ada took 2 caps at 40k',
  ])('another party or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a payment method after a corrected deposit (Codex on #449 at 4449a0e)', () => {
  it.each([
    'No, Bola paid 40k deposit not 30k cash',
    'No, Bola paid 40k deposit not 30k by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k deposit not 30k cash for rice',
    'No, Bola paid 40k deposit not 30k cash, Ada paid 20k',
    'No, Bola paid 40k deposit not 30k to Ada',
  ])('more after it is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe("a restated sale's unit price (Codex on #449 at 4449a0e)", () => {
  const capsToBolaUnpaid = { ...capsToBola, reportedPayment: null };
  it.each([
    'Sorry, sold 3 caps to Bola. Unit price is 50k',
    'Sorry, sold 3 caps to Bola. Price per cap is 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(false);
  });
  it.each([
    'Sorry, sold 3 caps to Bola. Unit price is 50k. Sold 2 bags to Ada at 5k',
    'Sorry, sold 3 caps to Bola. Sold 2 bags at 5k',
  ])('another record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
});

describe('a thousands separator in a denied record (Codex on #449 at 4449a0e)', () => {
  const ankara = { ...ankaraFromMusa, supplierMention: null };
  it.each([
    "No, I didn't buy 10 ankara for 50,000. I bought 12 ankara for 60,000",
    "No, I didn't buy 10 ankara for 50000. I bought 12 ankara for 60000",
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(false);
  });
  it.each([
    "No, I didn't buy 10 ankara for 50,000. I bought 12 ankara for 60,000. Paid 6,000 for diesel",
    "No, I didn't buy 10 ankara for 50,000. I bought 12 ankara for 60,000 and 5 lace for 20,000",
  ])('another record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});
