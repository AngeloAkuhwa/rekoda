/**
 * A corrected receipt's source beside a sale restated to another customer, and a full payment worded
 * with "fully" (OD-79, OWN-102(2)). Codex on #449 at 6e33f44.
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

describe('OD-79, Codex on #449 at 6e33f44', () => {
  it('a receipt from the held customer beside a sale restated to another customer is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to Ada. I received 50k not 40k from Bola',
        paidCapsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it('a receipt from the restated customer is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to Bola. I received 50k not 40k from Bola',
        paidCapsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
  it.each([
    ['"has fully paid"', 'No, 6k not 5k. Ada has fully paid'],
    ['"paid fully"', 'No, 6k not 5k. Ada paid fully'],
    ['"completely paid"', 'No, 6k not 5k. Ada completely paid'],
  ])('a full payment worded %s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    ['"not fully paid"', 'No, 50k not 40k. Not fully paid'],
    ['"she has fully paid"', 'No, 50k not 40k. She has fully paid'],
  ])('%s beside the sale is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
