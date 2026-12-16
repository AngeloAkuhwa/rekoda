/**
 * The open Codex threads on #449 at 9fa85dc (OD-79, OWN-102(2)). One failed open: a deposit by
 * another payer after a corrected expense was dropped ("… Ada deposited 6k into my account"). Two
 * over-asked: a progressive auxiliary before the sale's own verb ("Bola is buying 4 caps not 3"),
 * and the purchase's own supplier inside a corrected payment head ("I paid Musa 50k not 40k").
 * Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
};
const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };

describe('a deposit by another payer after a correction (Codex on #449 at 9fa85dc)', () => {
  it.each([
    'No, 6k not 5k. Ada deposited 6k into my account',
    'No, 6k not 5k. Ada deposits 6k into my account',
    'No, 6k not 5k. Ada has deposited 6k',
    'No, 6k not 5k. Ada made a deposit of 6k',
    'No, 6k not 5k. Ada sent 6k into my account',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
  it.each(['No, 6k not 5k', 'No, it was 6k not 5k'])('%s is still one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
});

describe("a progressive auxiliary before the sale's own verb (Codex on #449 at 9fa85dc)", () => {
  it.each([
    'No, Bola is buying 4 caps not 3',
    'No, Bola was buying 4 caps not 3',
    'No, Bola has been buying 4 caps not 3',
    'No, Bola bought 4 caps not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Ada is buying 4 caps not 3',
    'No, Bola is buying 4 caps not 3. Tunde paid 30k',
    'No, Bola is buying 4 caps not 3, sold 2 bags to Ada for 10k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe("the purchase's own supplier in a corrected payment head (Codex on #449 at 9fa85dc)", () => {
  it.each([
    'No, I paid Musa 50k not 40k',
    'No, I paid 50k to Musa not 40k',
    'No, I paid 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, I paid Ade 50k not 40k',
    'No, I paid 50k to Ade not 40k',
    'No, I paid Musa 50k not 40k. Rent 5k',
    'No, I paid Musa 50k not 40k, bought rice for 3k',
    'No, I paid 50k to Musa not 40k for rice',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});
