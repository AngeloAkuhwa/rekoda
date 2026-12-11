/**
 * A party after a time in a corrected payment, a held customer's share beside a sale restated to
 * another customer later in the message, and a discount beside a record that cannot hold one (OD-79,
 * OWN-102(2)). Codex on #449 at ea4f159.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const paidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at ea4f159', () => {
  it.each([
    [
      'a source after a time',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k today from Ada',
    ],
    [
      'a source after a time and a method',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k yesterday cash from Ada',
    ],
  ])('%s beside the sale is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['the held customer paying first', 'Sorry, Bola paid the balance. Sold 3 caps at 50k to Ada'],
    [
      'a receipt from the held customer first',
      'Sorry, I received the balance from Bola. Sold 3 caps at 50k to Ada',
    ],
    [
      'the held customer paying a figure first',
      'Sorry, Bola paid 40k cash. Sold 3 caps at 50k to Ada',
    ],
  ])('%s beside a sale restated to another customer is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a discount of a figure', 'No, 6k not 5k. I gave a discount of 6k'],
    ['a figure discount', 'No, 6k not 5k. I gave her 6k discount'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    [
      'the held source after a time',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k today from Bola',
    ],
    ['a time alone', 'No, sold 3 caps at 50k not 40k. I received 50k not 40k today'],
    [
      'the held customer paying first, restated to her',
      'Sorry, Bola paid the balance. Sold 3 caps at 50k to Bola',
    ],
    ['a discount beside the sale', 'No, sold 3 caps at 50k not 40k. I gave a discount of 4k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
