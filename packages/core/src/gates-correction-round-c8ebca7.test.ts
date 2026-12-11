/**
 * The open Codex threads on #449 at c8ebca7 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const generatorFuel = {
  intent: 'RecordExpense',
  description: 'fuel for the office generator',
  amount: 5_000,
  category: 'fuel',
};
const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};

describe('the definite article before the record own payment (Codex on #449 at c8ebca7)', () => {
  it.each([
    'No, 4 not 3. Bola paid the ₦40,000 in cash',
    'No, 4 not 3. Bola paid the 40k',
    'No, 4 not 3. Bola paid the 40k cash.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 not 3. Ada paid the 40k in cash',
    'No, 4 not 3. Bola paid the 40k for rice',
    'No, 4 not 3. Bola paid the 40k and bought rice for 3k',
    'No, 4 not 3. Bola paid the 40k. Sold 2 caps to Ada for 9k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('the stored expense purpose of more than three words (Codex on #449 at c8ebca7)', () => {
  it.each([
    'Sorry, 6k has been spent on fuel for the office generator',
    'Sorry, 6k has been spent on fuel for the office generator.',
    'Sorry, 6k has been spent on fuel for the office generator by transfer',
    'Sorry, 6k has been spent on Fuel for the Office Generator in cash',
    'Sorry, 6k has been paid for fuel for the office generator',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel)).toBe(false);
  });
  it.each([
    'Sorry, 6k has been spent on fuel for the office generator and bought rice',
    'Sorry, 6k has been spent on fuel for the office generator to Ada',
    'Sorry, 6k has been spent on fuel for the office generator. Rent 5k',
    'Sorry, 6k has been spent on fuel for the office generator by transfer and diesel',
    'Sorry, 6k has been spent on fuel for the office generator Ada owes',
    'Sorry, 6k has been spent on fuel for the office generator rice',
    'Sorry, 6k has been spent on fuel for the office',
    'Sorry, 6k has been refunded for fuel for the office generator',
    'Sorry, 6k has been lent for fuel for the office generator',
    'Sorry, 6k has been received for fuel for the office generator',
  ])('more, or another purpose, is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel)).toBe(true);
  });
  it('a purpose of four words beside a shorter stored one is still asked about', () => {
    expect(
      correctionCarriesAnotherRecord(
        'Sorry, 6k has been spent on fuel for the office generator',
        fuel,
      ),
    ).toBe(true);
  });
});
