/**
 * A sale restated to another customer before a correcting phrase seen by the slices after it, and a
 * share paid with no figure that opens the message counted as a record (OD-79, OWN-102(2)). Codex on
 * #449 at 882e69e.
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

describe('OD-79, Codex on #449 at 882e69e', () => {
  it.each([
    [
      'the held customer paying after a sale restated to another customer across "not"',
      'No, sold 3 caps at 50k not 40k to Ada. Bola paid 40k cash',
    ],
    [
      'the held customer given a discount after a sale restated to another customer across "not"',
      'No, sold 3 caps at 50k not 40k to Ada. I gave Bola 4k discount',
    ],
    [
      'a share paid with no figure that opens the message, then an expense',
      'Sorry, Bola paid the balance. Spent 50k on diesel',
    ],
    [
      'a pronoun paying the rest first, then an expense',
      'Sorry, she paid the rest. Spent 50k on diesel',
    ],
    [
      'a share paid first, then a sale restated to another customer',
      'Sorry, Bola paid the balance. Sold 3 caps at 50k to Ada',
    ],
    [
      'a share paid first, the restated sale, then an expense',
      'Sorry, Bola paid the balance. Sold 3 caps at 50k to Bola. Spent 50k on diesel',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['the restated customer paying', 'No, sold 3 caps at 50k not 40k to Bola. Bola paid 40k cash'],
    ['she paying', 'No, sold 3 caps at 50k not 40k. She paid 40k cash'],
    [
      'the held customer given a discount',
      'No, sold 3 caps at 50k not 40k. I gave Bola 4k discount',
    ],
    ['a share alone', 'Sorry, Bola paid the balance'],
    [
      'a share paid first, then the restated sale',
      'Sorry, Bola paid the balance. Sold 3 caps at 50k',
    ],
    ['a share after the correction', 'No, 50k not 40k. Bola paid the balance'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
