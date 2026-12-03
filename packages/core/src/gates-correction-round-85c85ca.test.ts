/**
 * Codex on #449 at 85c85ca (OD-79, OWN-102(2)): a pronoun receiver labelled with a comma carried
 * another record past the gate (failing open, the receipt would have been dropped), and a completed
 * receipt ("I finished receiving 40k") was read as someone else's (failing closed).
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 85c85ca', () => {
  it.each([
    ['"she", comma-labelled', 'No, Bola bought 4 caps not 3. She, received the balance'],
    ['"he", comma-labelled', 'No, Bola bought 4 caps not 3. He, received the rest'],
    ['"they", comma-labelled', 'No, Bola bought 4 caps not 3. They, received the balance'],
    ['"customer", comma-labelled', 'No, Bola bought 4 caps not 3. Customer, received the balance'],
  ])('a receipt of the balance by %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a pronoun receiver with no comma', 'No, Bola bought 4 caps not 3. She received the balance'],
  ])('%s stays another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['"I finished receiving"', 'No, sold 3 caps at 50k not 40k. I finished receiving 40k cash'],
    ['"I completed receiving"', 'No, sold 3 caps at 50k not 40k. I completed receiving 40k cash'],
    ['"I received" (control)', 'No, sold 3 caps at 50k not 40k. I received 40k cash'],
    ['"Sorry, received" (control)', 'No, Bola bought 4 caps not 3. Sorry, received the balance'],
  ])('the merchant\'s own receipt, %s, is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
