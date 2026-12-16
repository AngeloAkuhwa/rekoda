/**
 * The open Codex threads on #449 at bcf6754 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 40_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};
const ankara = { ...ankaraFromMusa, supplierMention: undefined };

describe("a payment channel after the stored supplier's payment (Codex on #449 at bcf6754)", () => {
  it.each([
    'No, 12 not 10. I paid Musa 40k cash',
    'No, 12 not 10. I paid Musa 40k by transfer',
    'No, 12 not 10. I paid Musa ₦40,000 via Opay.',
    'No, 12 not 10. I sent Musa 40k in cash, thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, 12 not 10. I paid Musa 40k cash for rice',
    'No, 12 not 10. I paid Musa 40k cash and bought rice for 3k',
    'No, 12 not 10. I paid Musa 40k cash. Rent 5k',
    'No, 12 not 10. I paid Ade 40k cash',
    'No, 12 not 10. I paid Musa Bello 40k cash',
  ])('another payee or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe("the record's own payment after a labelled quantity correction (Codex on #449 at bcf6754)", () => {
  it.each([
    'No, bought 12 ankara not 10. I paid 40k cash',
    'No, quantity bought was 12 not 10. I paid 40k cash',
    'No, quantity bought was 12 not 10. I paid 40k',
    'No, quantity bought was 12 not 10. Paid in cash',
    'No, quantity bought was 12 not 10. I paid by transfer. Thanks',
    'No, quantity bought was 12 not 10. Price unchanged. I paid 40k cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(false);
  });
  it.each([
    'No, quantity bought was 12 not 10. I paid 40k cash for rice',
    'No, quantity bought was 12 not 10. I paid 40k cash. Rent 5k',
    'No, quantity bought was 12 not 10. I paid 40k cash and bought rice',
    'No, quantity bought was 12 not 10. Paid in cash, also bought rice',
    'No, quantity bought was 12 not 10. Ade paid 40k cash',
    'No, quantity bought was 12 not 10. She paid 40k cash',
    'No, quantity bought was 12 not 10. I paid Ade 40k cash',
  ])('another payer or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});
