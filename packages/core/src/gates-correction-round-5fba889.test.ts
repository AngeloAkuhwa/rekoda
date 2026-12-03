/**
 * Codex on #449 at 5fba889 (OD-79, OWN-102(2)). Failed open: a payer labelled with a comma on a
 * corrected payment head ("Ada, paid 50k not 40k" beside Bola's sale) took the punctuation
 * exemption, so Ada's payment was absorbed as the sale's own. A comma-labelled payer is now
 * resolved as it is without the comma or with a colon.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 5fba889', () => {
  it.each([
    ['a comma-labelled payer', 'No, Bola bought 3 caps at 50k not 40k. Ada, paid 50k not 40k'],
    ['control: no comma', 'No, Bola bought 3 caps at 50k not 40k. Ada paid 50k not 40k'],
    ['control: a colon', 'No, Bola bought 3 caps at 50k not 40k. Ada: paid 50k not 40k'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the held customer, comma-labelled',
      'No, Bola bought 3 caps at 50k not 40k. Bola, paid 50k not 40k',
    ],
    ['a comma-labelled pronoun', 'No, Bola bought 3 caps at 50k not 40k. She, paid 50k not 40k'],
    ['the held customer', 'No, Bola bought 3 caps at 50k not 40k. Bola paid 50k not 40k'],
    [
      'a connector before the payment',
      'No, Bola bought 3 caps at 50k not 40k. So, paid 50k not 40k',
    ],
    ['"yes" before the payment', 'No, Bola bought 3 caps at 50k not 40k. Yes, paid 50k not 40k'],
  ])('control: %s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
