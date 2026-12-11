/**
 * The three Codex threads on #449 at 1ee8850 (OD-79, OWN-102(2)). All three failed closed: a single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot fail
 * open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelExpense = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};

describe("an amount qualifier in the record's own payment (Codex on #449 at 1ee8850)", () => {
  it.each([
    'No, fuel was 6k not 5k. I paid exactly 6k',
    'No, fuel was 6k not 5k. I paid just 6k',
    'No, fuel was 6k not 5k. I paid only 6k',
    'No, fuel was 6k not 5k. I paid a total of 6k',
    'No, fuel was 6k not 5k. I paid the full 6k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    'No, fuel was 6k not 5k. I paid exactly 6k for diesel',
    'No, fuel was 6k not 5k. I paid Musa just 6k',
    'No, fuel was 6k not 5k. I paid only 6k as well',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('a subordinate purpose verb inside the correction head (Codex on #449 at 1ee8850)', () => {
  it.each([
    'No, I spent 6k buying fuel not 5k',
    'No, I paid 6k to buy fuel not 5k',
    'No, I spent 6k to buy fuel not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    'No, I spent 6k buying fuel not 5k. Paid 2k for diesel as well',
    'No, I spent 6k buying fuel not 5k and bought diesel 2k',
    'No, I spent 6k on fuel and 2k buying diesel not 5k',
    'No, I spent 6k buying diesel not 5k',
    'No, I paid 6k to buy diesel not 5k',
    'No, I paid 6k to Musa to buy fuel not 5k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('a contracted pronoun before the payment verb (Codex on #449 at 1ee8850)', () => {
  it.each([
    "No, fuel was 6k not 5k. I've paid 6k",
    'No, fuel was 6k not 5k. I’ve paid 6k',
    "No, fuel was 6k not 5k. We've paid 6k",
    "No, fuel was 6k not 5k. I'd paid 6k",
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    "No, fuel was 6k not 5k. I've paid 6k for diesel",
    "No, fuel was 6k not 5k. Musa's paid 6k",
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});
