/**
 * A corrected payment head by a different customer, a share received from someone else, a figure
 * correction after another record and a denial of the waiting payment (OD-79, OWN-102(2)). Codex on
 * #449 at 30952eb.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('payer qualifiers on heads, receipt sources, trailing figures and payment denials (OD-79, Codex on #449 at 30952eb)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const bolaPaid40k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 40_000,
  };
  it.each([
    [
      'a corrected payment head by a different customer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. A different customer paid 50k not 40k',
    ],
    [
      'a share received from someone else',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received the rest from Ada',
    ],
    [
      'a figure correction after another record',
      capsToBola,
      'Sorry, spent 40k on diesel. Price is 50k',
    ],
    [
      'a figure correction joined to another record by "and"',
      capsToBola,
      'Sorry, spent 40k on diesel and the price should be 50k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'a share received from the held customer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received the rest from Bola',
    ],
    [
      'a share received from her',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received the rest from her',
    ],
    ['a denial of the waiting payment', bolaPaid40k, "No, Bola didn't pay 40k, she paid 50k"],
    [
      'a denial of the waiting payment, no name',
      bolaPaid40k,
      "No, she didn't pay 40k, she paid 50k",
    ],
    ['the payment corrected plainly', bolaPaid40k, 'No, Bola paid 50k not 40k'],
    [
      'a restated sale with its payment',
      capsToBola,
      'Sorry, sold 3 caps at 50k, she paid 50k cash',
    ],
  ])('%s is one correction', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored, ['Bola'])).toBe(false);
  });
  it('a denial of another payer is still another record', () => {
    expect(
      correctionCarriesAnotherRecord("No, Ada didn't pay 40k, Bola paid 50k", bolaPaid40k, [
        'Bola',
      ]),
    ).toBe(true);
  });
});
