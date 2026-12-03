/**
 * A qualified share ("the full balance"), a corrected payment to a woman other than the merchant, a
 * discount joined to the sale's own payment by "and", and settlement wording that opens an outgoing
 * payment's correction (OD-79, OWN-102(2)). Codex on #449 at 7046dfc.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };
const paidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  discount: 4_000,
  reportedPayment: 40_000,
};
const ankaraPaid40k = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 7046dfc: a qualified share', () => {
  it.each([
    ['the full balance', 'No, 6k not 5k. Ada paid the full balance'],
    ['her full balance', 'No, 6k not 5k. Ada paid her full balance'],
    ['the entire balance', 'No, 6k not 5k. Ada paid the entire balance'],
    ['the whole debt', 'No, 6k not 5k. Ada cleared the whole debt'],
    ['a bare full balance', 'No, 6k not 5k. Ada paid full balance'],
  ])('%s paid beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
});

describe('OD-79, Codex on #449 at 7046dfc: a corrected payment to someone else', () => {
  it.each([
    ['to her', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k to her'],
    ['to him', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k to him'],
    ['into her account', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k into her account'],
  ])('a payment %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['from her', 'No, sold 3 caps at 50k not 40k. I received 50k not 40k from her'],
    ['to me', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k to me'],
    ['into my account', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k into my account'],
  ])('a payment %s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});

describe('OD-79, Codex on #449 at 7046dfc: a discount joined by "and"', () => {
  it.each([
    ['joined by "and"', 'No, sold 3 caps at 50k not 40k. Bola paid 40k and I gave her 4k discount'],
    [
      'joined by "and" after a separator',
      'No, sold 3 caps at 50k not 40k. Bola paid 40,000 and I gave her 4k discount',
    ],
    [
      'joined by "then"',
      'No, sold 3 caps at 50k not 40k. Bola paid 40k then I gave her 4k discount',
    ],
  ])('the own payment and its discount %s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    [
      'a payment for something else',
      'No, sold 3 caps at 50k not 40k. Bola paid 40k for diesel and I gave her 4k discount',
    ],
    [
      'a discount to someone else',
      'No, sold 3 caps at 50k not 40k. Bola paid 40k and I gave Ada 4k discount',
    ],
    ['another payer', 'No, sold 3 caps at 50k not 40k. Ada paid 40k and I gave her 4k discount'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
});

describe('OD-79, Codex on #449 at 7046dfc: settlement opening an outgoing correction', () => {
  it.each([
    ['settled beside an expense', 'No, I settled 6k not 5k', transport],
    ['cleared beside an expense', 'No, I cleared 6k not 5k', transport],
    [
      'settled after a corrected purchase',
      'No, bought 10 ankara for 60k not 50k. I settled 50k not 40k',
      ankaraPaid40k,
    ],
  ])('%s is one correction', (_label, text, held) => {
    expect(correctionCarriesAnotherRecord(text, held, [])).toBe(false);
  });
  it.each([
    ['a customer settling beside an expense', 'No, she settled 6k not 5k', transport],
    ['a named payer settling beside an expense', 'No, Ada settled 6k not 5k', transport],
  ])('%s is another record', (_label, text, held) => {
    expect(correctionCarriesAnotherRecord(text, held, [])).toBe(true);
  });
});
