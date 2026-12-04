/**
 * Codex on #449 at 574c81d (OD-79, OWN-102(2)): money paid "to" the held customer after a corrected
 * payment's phrase is money going out, never the sale's incoming payment, so it is another record
 * (failing open, the outgoing payment would have been absorbed into the sale).
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 574c81d', () => {
  it.each([
    ['"to Bola"', 'No, sold 3 caps at 50k not 40k. Paid 50k not 40k to Bola'],
    [
      '"into Bola\'s account"',
      "No, sold 3 caps at 50k not 40k. Paid 50k not 40k into Bola's account",
    ],
    [
      '"to her" (already another record)',
      'No, sold 3 caps at 50k not 40k. Paid 50k not 40k to her',
    ],
  ])('a payment %s, the held customer, is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['"from Bola"', 'No, sold 3 caps at 50k not 40k. Paid 50k not 40k from Bola'],
    ['"to me"', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k to me'],
  ])("the sale's own incoming payment, %s, stays one correction (control)", (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
