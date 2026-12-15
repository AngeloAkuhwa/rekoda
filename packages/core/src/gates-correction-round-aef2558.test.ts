/**
 * The open Codex threads on #449 at aef2558 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Both failed closed: a single correction was asked about as though
 * it carried another record. Each is now one correction, and the neighbouring shapes that do carry
 * another record are pinned beside them so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const generatorFuel = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };

describe("an account type on the payer's own payment source (Codex on #449 at aef2558)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. She paid 40k from her savings account',
    'No, Bola bought 4 caps not 3. She paid 40k from her current account',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    "No, Bola bought 4 caps not 3. She paid 40k from Ada's savings account",
    'No, Bola bought 4 caps not 3. She paid 40k from his savings account',
    'No, Bola bought 4 caps not 3. She paid 40k from her savings account. Rent 5k',
  ])('another payer or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe("a money-worth phrase for the expense's own goods (Codex on #449 at aef2558)", () => {
  it.each(['No, I bought 6k worth of fuel not 5k', 'No, I spent 6k worth of fuel not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
    },
  );
  it.each([
    'No, I bought 6k worth of rice not 5k',
    'No, I bought 6k of fuel not 5k',
    'No, I bought 6k worth of fuel not 5k and rent 5k',
    'No, I bought 6k worth of fuel not 5k. Paid 2k for transport',
  ])('other goods or another record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
});
