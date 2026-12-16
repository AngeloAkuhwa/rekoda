/**
 * A qualified possessive share after a customer correction, an order counted with "a", and the
 * waiting purchase named as a noun (OD-79, OWN-102(2)). Codex on #449 at 69253bc.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const paidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 120_000,
};
const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantity: -3 };
const ankara = { intent: 'RecordPurchase', productMention: 'ankara', quantity: 10, amount: 50_000 };

describe('OD-79, Codex on #449 at 69253bc', () => {
  it.each([
    ['her full balance', 'No, it was Ada not Bola. She paid her full balance'],
    ['her entire balance', 'No, it was Ada not Bola. She paid her entire balance'],
    ['her balance', 'No, it was Ada not Bola. She paid her balance'],
  ])('a customer correction, then she paid %s, is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
  it('a payment to her of a qualified balance is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, it was Ada not Bola. She paid her 40k', paidCapsToBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
  it.each([
    ['ordered a cap', 'No, remove 4 caps from stock not 3. Bola ordered a cap'],
    ['sold an umbrella', 'No, remove 4 caps from stock not 3. I sold an umbrella'],
    ['ordered one cap', 'No, remove 4 caps from stock not 3. Bola ordered one cap'],
  ])('%s beside a stock removal is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, removeCaps, [])).toBe(true);
  });
  it.each([
    ['the purchase', 'No, the purchase was 60k not 50k'],
    ['this purchase', 'No, this purchase was 60k not 50k'],
    ['a bare amount', 'No, the amount was 60k not 50k'],
  ])('%s corrected is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(false);
  });
  it('a purchase verb stating another record is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, 60k not 50k. I purchased 5 lace for 20k', ankara, []),
    ).toBe(true);
  });
});
