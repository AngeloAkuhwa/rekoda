/**
 * A full payment to a recipient of several words, a payment whose amount has a thousands separator
 * before a discount clause, and a sale restated to a customer named straight after its verb
 * (OD-79, OWN-102(2)). Codex on #449 at bc7d768.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const paidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  discount: 4_000,
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at bc7d768', () => {
  it.each([
    [
      'a full payment to a three-word recipient',
      'No, sold 3 caps at 50k not 40k. Bola paid Ada Ige Okafor fully',
    ],
    [
      'a full payment to a four-word recipient',
      'No, sold 3 caps at 50k not 40k. Bola paid Ada Ige Okafor Musa fully',
    ],
    [
      'a payment with a thousands separator before a discount clause',
      'No, sold 3 caps at 50k not 40k. Bola paid 40,000 for diesel and I gave her 4k discount',
    ],
    [
      'a sale restated to a customer straight after "sold"',
      'Sorry, sold Ada 3 caps at 50k. Bola paid 40k cash',
    ],
    [
      'a sale restated to a two-word customer straight after "sold"',
      'Sorry, sold Ada Ige 3 caps at 50k. Bola paid 40k cash',
    ],
    [
      'a sale invoiced to a customer straight after the verb',
      'Sorry, invoiced Ada for 3 caps at 50k. Bola paid 40k cash',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a full payment by the held customer', 'No, sold 3 caps at 50k not 40k. Bola paid fully'],
    ['a full payment to the merchant', 'No, sold 3 caps at 50k not 40k. Bola paid me fully'],
    [
      'the own payment with a thousands separator before a discount clause',
      'No, sold 3 caps at 50k not 40k. Bola paid 40,000, I gave her 4k discount',
    ],
    [
      'the own payment with a thousands separator before a discount sentence',
      'No, sold 3 caps at 50k not 40k. Bola paid 40,000. I gave her 4k discount',
    ],
    [
      'a sale restated to the held customer straight after "sold"',
      'Sorry, sold Bola 3 caps at 50k. Bola paid 40k cash',
    ],
    [
      'a sale restated with "her" after "sold"',
      'Sorry, sold her 3 caps at 50k. Bola paid 40k cash',
    ],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
