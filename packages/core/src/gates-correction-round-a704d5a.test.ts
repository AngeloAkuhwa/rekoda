/**
 * The open Codex thread on #449 at a704d5a that this round fixes (OD-79, OWN-102(2)): a payment
 * channel qualified by the payer's possessive ("with her debit card") was read as another record.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBolaPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 30_000,
};

describe("the payer's possessive in a payment channel (Codex on #449 at a704d5a)", () => {
  it.each([
    'No, Bola paid 40k with her debit card not 30k',
    'No, she paid 40k by her bank transfer not 30k',
    'No, they paid 40k with their card not 30k',
    'No, 4 not 3. Bola paid 30k with her card',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k with her debit card not 30k for rice',
    'No, Bola paid 40k with her card not 30k, Ada paid 20k',
  ])('more after it is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(true);
  });
});
