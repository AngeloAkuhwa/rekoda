/**
 * A share paid or received by the held customer beside a sale restated to another customer, and a
 * purpose or party after a corrected payment's comma-separated correcting phrase (OD-79,
 * OWN-102(2)). Codex on #449 at 3ae789f.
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

describe('OD-79, Codex on #449 at 3ae789f', () => {
  it.each([
    ['the held customer paying a share', 'Sorry, sold 3 caps at 50k to Ada. Bola paid the balance'],
    [
      'a share received from the held customer',
      'Sorry, sold 3 caps at 50k to Ada. I received the balance from Bola',
    ],
  ])('%s beside a sale restated to another customer is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a purpose after a comma', 'No, 6k not 5k. I paid 6k, not 5k, for diesel'],
    ['a purpose after a comma, opening', 'No, I paid 6k, not 5k, for diesel'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it('a party after a comma beside a sale is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k. I received 50k, not 40k, from Ada',
        paidCapsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it.each([
    [
      'the restated customer paying a share',
      'Sorry, sold 3 caps at 50k to Bola. Bola paid the balance',
    ],
    ['she paying a share', 'Sorry, sold 3 caps at 50k to Bola. She paid the balance'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    ['the held purpose after a comma', 'No, I paid 6k, not 5k, for transport'],
    ['a comma alone', 'No, I paid 6k, not 5k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
});
