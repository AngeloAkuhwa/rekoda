/**
 * A discount given to someone other than the sale's customer, a purpose after a time that follows a
 * corrected payment, and the held customer paying beside a sale restated to another customer (OD-79,
 * OWN-102(2)). Codex on #449 at 4ed1a27.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  discount: 4_000,
};
const paidCapsToBola = { ...capsToBola, reportedPayment: 40_000 };
const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at 4ed1a27', () => {
  it.each([
    ['a discount given to someone else', 'No, sold 3 caps at 50k not 40k. I gave Ada 4k discount'],
    [
      'a discount of a figure given to someone else',
      'No, sold 3 caps at 50k not 40k. I gave Ada a discount of 4k',
    ],
  ])('%s beside the sale is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a purpose after a time', 'No, 6k not 5k. I paid 6k not 5k today for diesel'],
    ['a purpose after a time and a method', 'No, I paid 6k not 5k yesterday cash for diesel'],
    ['a purpose "on" after a weekday', 'No, I paid 6k not 5k on Monday on diesel'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it('the held customer paying beside a sale restated to another customer is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'Sorry, sold 3 caps at 50k to Ada. Bola paid 40k cash',
        paidCapsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it.each([
    ['gave her a discount', 'No, sold 3 caps at 50k not 40k. I gave her 4k discount'],
    ['gave Bola a discount', 'No, sold 3 caps at 50k not 40k. I gave Bola 4k discount'],
    [
      'gave the customer a discount',
      'No, sold 3 caps at 50k not 40k. I gave the customer 4k discount',
    ],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    ['the held purpose after a time', 'No, I paid 6k not 5k today for transport'],
    ['a time alone', 'No, I paid 6k not 5k today'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
  it.each([
    ['the restated customer paying', 'Sorry, sold 3 caps at 50k to Bola. Bola paid 40k cash'],
    ['she paying', 'Sorry, sold 3 caps at 50k to Bola. She paid 40k cash'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
