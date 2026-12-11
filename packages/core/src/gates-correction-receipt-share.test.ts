/**
 * A bare share after a receiving verb ("I received balance from Ada") and a settling verb on a
 * sale's own corrected payment ("No, Bola settled 50k not 40k") (OD-79, OWN-102(2)). Codex on #449
 * at d951051; the earlier bare-share cases are in `gates-correction-bare-share.test.ts` and
 * `gates-correction-bare-payee.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a bare share after a receiving verb (OD-79, Codex on #449 at d951051)', () => {
  const fuel = { intent: 'RecordExpense', amount: 5_000, description: 'fuel' };
  it.each([
    ['received balance', 'No, 6k not 5k. I received balance from Ada'],
    ['collected remainder', 'No, 6k not 5k. I collected remainder from Ada'],
    ['receive balance', 'No, 6k not 5k. We receive balance from Ada'],
    ['received the balance (already caught)', 'No, 6k not 5k. I received the balance from Ada'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel, [])).toBe(true);
  });
  it('a plain expense correction is still one correction', () => {
    expect(correctionCarriesAnotherRecord('No, 6k not 5k', fuel, [])).toBe(false);
  });
});

describe("a settling verb on a sale's own corrected payment (OD-79, Codex on #449 at d951051)", () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    ['settled', 'No, Bola settled 50k not 40k'],
    ['cleared', 'No, Bola cleared 50k not 40k'],
    ['she settled', 'No, she settled 50k not 40k'],
    ['paid (already accepted)', 'No, Bola paid 50k not 40k'],
  ])('the held customer %s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    ['the merchant settling', 'No, I settled 50k not 40k'],
    ['the merchant paying', 'No, I paid 50k not 40k'],
    ['someone else settling', 'No, Ada settled 50k not 40k'],
    ['settled to someone else', 'No, Bola settled 50k to Ada not 40k'],
    /* A settled head is the sale's one payment, as a paid head is (Codex on #449 at 637ad46). */
    ['a payment after a settled head', 'No, Bola settled 50k not 40k. Bola paid 40k cash'],
    ['a payment after a cleared head', 'No, Bola cleared 50k not 40k. She paid 40k'],
    [
      'a payment after a paid head (already caught)',
      'No, Bola paid 50k not 40k. Bola paid 40k cash',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});
