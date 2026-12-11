/**
 * A discount the held customer is given beside a sale the message restates to another customer
 * (OD-79, OWN-102(2)). Codex on #449 at 66d2a82.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  discount: 4_000,
};

describe('OD-79, Codex on #449 at 66d2a82', () => {
  it.each([
    [
      'restated to Ada, Bola given a discount',
      'Sorry, sold 3 caps at 50k to Ada. I gave Bola 4k discount',
    ],
    [
      'restated to Ada, Bola given a discount of a figure',
      'Sorry, sold 3 caps at 50k to Ada. I gave Bola a discount of 4k',
    ],
    [
      'Bola given a discount before a sale restated to Ada',
      'Sorry, I gave Bola 4k discount. Sold 3 caps at 50k to Ada',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'restated to Bola, Bola given a discount',
      'Sorry, sold 3 caps at 50k to Bola. I gave Bola 4k discount',
    ],
    ['restated to Ada, her discount', 'Sorry, sold 3 caps at 50k to Ada. I gave her 4k discount'],
    [
      'restated with no customer, Bola given a discount',
      'No, sold 3 caps at 50k not 40k. I gave Bola 4k discount',
    ],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
