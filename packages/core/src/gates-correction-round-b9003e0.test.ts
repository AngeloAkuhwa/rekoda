/**
 * Codex on #449 at b9003e0 (OD-79, OWN-102(2)). Each case failed open: the second record was
 * dropped when the named-customer correction replaced the held sale.
 * - a comma-labelled receiver on a corrected payment head ("She, received 50k not 40k") is
 *   resolved before the punctuation exemption, as it already is without the comma;
 * - a stock movement with an indefinite quantity ("Remove a cap from stock") counts, as "one" does;
 * - a refund of a relative amount ("Refunded Ada the balance") counts, as "40k" does.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsToBolaUnpaid = { ...capsToBola, reportedPayment: null };

describe('OD-79, Codex on #449 at b9003e0', () => {
  it.each([
    [
      'a comma-labelled pronoun receiving a corrected payment',
      capsToBola,
      'No, Bola bought 3 caps at 50k not 40k. She, received 50k not 40k',
    ],
    [
      'a stock removal with an indefinite quantity',
      capsToBolaUnpaid,
      'No, Bola bought 4 caps not 3. Remove a cap from stock',
    ],
    [
      'a refund of a relative amount',
      capsToBolaUnpaid,
      'No, Bola bought 4 caps not 3. Refunded Ada the balance',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the same receipt without the comma',
      capsToBola,
      'No, Bola bought 3 caps at 50k not 40k. She received 50k not 40k',
    ],
    [
      '"one" for the stock removal',
      capsToBolaUnpaid,
      'No, Bola bought 4 caps not 3. Remove one cap from stock',
    ],
    ['a figured refund', capsToBolaUnpaid, 'No, Bola bought 4 caps not 3. Refunded Ada 40k'],
  ])('control: %s is already another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    ['a quantity-only correction', 'No, Bola bought 4 caps not 3'],
    [
      "the sale's own payment received",
      'No, Bola bought 3 caps at 50k not 40k. I received 50k not 40k',
    ],
  ])('control: %s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
