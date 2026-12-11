/**
 * The open Codex threads on #449 at cae5c5d (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const shopGenerator = {
  intent: 'RecordExpense',
  description: "fuel for the shop's generator",
  amount: 5_000,
  category: 'fuel',
};
const capsToBolaPart = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};
const capsToBolaUnpaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};

describe('the definite article in a corrected payment head (Codex on #449 at cae5c5d)', () => {
  it.each([
    'No, I paid the 6k not 5k',
    'No, I paid the ₦6,000 not ₦5,000',
    'No, we paid the 6k not 5k.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I paid the 6k not 5k and bought rice for 3k',
    'No, I paid the 6k not 5k. Rent 5k',
    'No, I paid the 6k not 5k. Sold 2 caps to Ada for 9k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a punctuated stored expense purpose (Codex on #449 at cae5c5d)', () => {
  it.each([
    "Sorry, 6k has been spent on fuel for the shop's generator",
    "Sorry, 6k has been spent on fuel for the shop's generator.",
    "Sorry, 6k has been spent on fuel for the shop's generator by transfer",
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, shopGenerator)).toBe(false);
  });
  it.each([
    "Sorry, 6k has been spent on fuel for the shop's generator and bought rice",
    "Sorry, 6k has been spent on fuel for the shop's generator. Rent 5k",
    "Sorry, 6k has been spent on fuel for the shop's generator to Ada",
    'Sorry, 6k has been spent on fuel for the shop s generator rice',
    "Sorry, 6k has been refunded for fuel for the shop's generator",
  ])('more, or another purpose, is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, shopGenerator)).toBe(true);
  });
});

describe('payment qualifiers before a restated sale (Codex on #449 at cae5c5d)', () => {
  it.each([
    'Sorry, Bola paid 40k yesterday. Sold 3 caps at 60k to Bola',
    'Sorry, Bola paid 40k via Opay. Sold 3 caps at 60k to Bola',
    'Sorry, Bola paid 40k in cash yesterday. Sold 3 caps at 60k to Bola',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPart, ['Bola'])).toBe(false);
  });
  it.each([
    'Sorry, Ada paid 40k yesterday. Sold 3 caps at 60k to Bola',
    'Sorry, Bola paid 40k yesterday for rice. Sold 3 caps at 60k to Bola',
    'Sorry, Bola paid 40k yesterday. Sold 3 caps at 60k to Bola. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPart, ['Bola'])).toBe(true);
  });
});

describe('a denied settlement figure (Codex on #449 at cae5c5d)', () => {
  it.each([
    "No, 4 not 3. Bola hasn't settled 50k yet",
    "No, 4 not 3. Bola hasn't cleared 50k yet",
    'No, 4 not 3. Bola has not settled the 50k yet',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(false);
  });
  it.each([
    "No, 4 not 3. Bola hasn't settled 50k yet. Ada paid 30k",
    "No, 4 not 3. Bola hasn't settled 50k yet. Rent 5k",
    "No, 4 not 3. Bola hasn't settled 50k yet and bought rice for 3k",
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
});

/* `customerNames` are the held customer's own names (the vault token's), so another party is a name
 * outside them. */
describe('another party denying, then paying (independent review of #449 at 07cad30)', () => {
  it.each([
    "No, 4 not 3. Ada hasn't settled 50k. Ada paid 3k",
    "No, 4 not 3. Ada hasn't settled 50k yet. Ada paid 30k",
    "No, 4 not 3. Ada hasn't cleared 50k. Ada paid 3k",
    "No, 4 not 3. Ada hasn't paid 50k. Ada paid 3k",
  ])("the other party's payment is still asked about: %s", (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
  it.each(["No, 4 not 3. Bola hasn't settled 50k. Bola paid 30k"])(
    'the held customer replacing the denied payment is one correction: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola', 'Ada'])).toBe(false);
    },
  );
});

describe('an over-long stored description (independent review of #449 at 07cad30)', () => {
  it('never throws and is asked about', () => {
    const long = { ...shopGenerator, description: 'a,'.repeat(10_000) };
    expect(
      correctionCarriesAnotherRecord(`Sorry, 6k has been spent on ${long.description}`, long),
    ).toBe(true);
  });
});
