/**
 * A party after a method ("by transfer from Ada"), a discount clause after the record's own payment,
 * and third-person receipt verbs ("Ada receives 6k for diesel") (OD-79, OWN-102(2)). Codex on #449
 * at 4b63ca7.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
  discount: 4_000,
};
const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at 4b63ca7', () => {
  it.each([
    [
      'a party after a method',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k by transfer from Ada',
    ],
    ['a party after "cash"', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k cash to Ada'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the held customer after a method',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k by transfer from Bola',
    ],
    [
      'a discount after the own payment',
      'No, sold 3 caps at 50k not 40k. Bola paid 40k. I gave her 4k discount',
    ],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    ['receives', 'No, 6k not 5k. Ada receives 6k for diesel'],
    ['collects', 'No, 6k not 5k. Ada collects 6k for diesel'],
    ['received (already caught)', 'No, 6k not 5k. Ada received 6k for diesel'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
});
