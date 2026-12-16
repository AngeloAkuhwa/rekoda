/**
 * A corrected payment head beside a sale restated to another customer, the other sale verbs naming
 * the restated customer, an addition marker after a verbless record's amount, and goods collected
 * for a purchase (OD-79, OWN-102(2)). Codex on #449 at 9e8baf0.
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
const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };
const ankara = {
  intent: 'RecordPurchase',
  amount: 50_000,
  description: 'ankara',
  productMention: 'ankara',
  quantity: 10,
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 9e8baf0', () => {
  it.each([
    [
      'the held customer as a corrected payment head after a sale restated to another customer',
      'No, sold 3 caps at 50k not 40k to Ada. Bola paid 50k not 40k',
    ],
    [
      'an invoice restated to another customer',
      'Sorry, invoiced 3 caps at 50k to Ada. Bola paid 40k cash',
    ],
    [
      'a charge restated to another customer',
      'Sorry, charged 3 caps at 50k to Ada. Bola paid the balance',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a verbless record marked "as well"', 'No, 6k not 5k. Diesel 6k as well'],
    ['a verbless record marked "too"', 'No, 6k not 5k. Diesel 6k too'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    [
      'she as a corrected payment head',
      'No, sold 3 caps at 50k not 40k to Ada. She paid 50k not 40k',
    ],
    [
      'an invoice restated to the held customer',
      'Sorry, invoiced 3 caps at 50k to Bola. Bola paid 40k cash',
    ],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
  it('the held goods collected, then the purchase paid, is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'Sorry, collected 10 ankara for 60k. I paid 40k cash',
        ankara,
        [],
      ),
    ).toBe(false);
  });
  it('the held goods collected, then paid twice, is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'Sorry, collected 10 ankara for 60k. I paid 40k cash. I paid 20k cash',
        ankara,
        [],
      ),
    ).toBe(true);
  });
});
