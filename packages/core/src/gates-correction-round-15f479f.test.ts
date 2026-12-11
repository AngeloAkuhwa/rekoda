/**
 * The open Codex threads on #449 at 15f479f (OD-79, OWN-102(2)). Each over-asked: a single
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
const caps = {
  intent: 'RecordSale',
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};

describe('a payment channel after the stored supplier named as payee (Codex on #449 at 15f479f)', () => {
  it.each([
    'No, 12 not 10. I paid 40k to Musa by transfer',
    'No, 12 not 10. I paid 40k to Musa cash',
    'No, 12 not 10. I paid ₦40,000 to Musa via Opay.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, 12 not 10. I paid 40k to Musa by transfer for rice',
    'No, 12 not 10. I paid 40k to Musa by transfer. Rent 5k',
    'No, 12 not 10. I paid 40k to Ade by transfer',
    'No, 12 not 10. I paid 40k to Musa Bello by transfer',
    /* A record with no figure after the method and a comma (independent review of 3b00748). */
    'No, 12 not 10. I paid 40k to Musa by transfer, bought rice',
    'No, 12 not 10. I paid 40k to Musa by transfer, paid Ade',
    'No, 12 not 10. I sent 40k to Musa through GTBank, bought rice',
    'No, price was 60k not 50k. Paid 40k to Musa by transfer, sold caps',
  ])('another payee or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe("a figure's own punctuation in the record's own payment after a labelled correction (Codex on #449 at 15f479f)", () => {
  it.each([
    'No, quantity bought was 12 not 10. I paid 40,000 cash',
    'No, quantity bought was 12 not 10. I paid 40000.00 cash',
    'No, quantity bought was 12 not 10. I paid ₦40,000.00 by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(false);
  });
  it.each([
    'No, quantity bought was 12 not 10. I paid 40,000 cash for rice',
    'No, quantity bought was 12 not 10. I paid 40,000 cash. Rent 5,000',
    'No, quantity bought was 12 not 10. I paid 40,000, bought rice for 3,000',
    'No, quantity bought was 12 not 10. Ade paid 40,000 cash',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});

describe("the customer's pronoun paying beside a sale (Codex on #449 at 15f479f)", () => {
  it.each([
    'No, quantity sold was 4 not 3. She paid 40k cash',
    'No, quantity sold was 4 not 3. He paid 40k by transfer',
    'No, quantity sold was 4 not 3. They paid 40k',
  ])('%s is one correction beside a sale', (text) => {
    expect(correctionCarriesAnotherRecord(text, caps)).toBe(false);
  });
  it.each([
    'No, quantity sold was 4 not 3. She paid 40k cash for rice',
    'No, quantity sold was 4 not 3. She paid 40k cash. Rent 5k',
    'No, quantity sold was 4 not 3. Ade paid 40k cash',
  ])('more is still asked about beside a sale: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, caps)).toBe(true);
  });
  it.each([
    'No, quantity bought was 12 not 10. She paid 40k cash',
    'No, quantity bought was 12 not 10. They paid 40k',
  ])('a third party paying beside a purchase is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});
