/**
 * A full payment with the adverb before the verb, made to a bare recipient (OD-79, OWN-102(2)).
 * Codex on #449 at 304aa52.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const paidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  discount: 4_000,
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 304aa52', () => {
  it.each([
    ['"has fully paid Ada"', 'No, sold 3 caps at 50k not 40k. Bola has fully paid Ada'],
    ['"fully paid Ada"', 'No, sold 3 caps at 50k not 40k. Bola fully paid Ada'],
    ['"completely paid Ada"', 'No, sold 3 caps at 50k not 40k. Bola completely paid Ada'],
    ['"fully paid my brother"', 'No, sold 3 caps at 50k not 40k. Bola fully paid my brother'],
  ])('the held customer paying in full %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['"has fully paid"', 'No, sold 3 caps at 50k not 40k. Bola has fully paid'],
    ['"fully paid me"', 'No, sold 3 caps at 50k not 40k. Bola fully paid me'],
    ['"fully paid us"', 'No, sold 3 caps at 50k not 40k. Bola has fully paid us'],
    ['"fully paid today"', 'No, sold 3 caps at 50k not 40k. Bola fully paid today'],
    ['"fully paid by transfer"', 'No, sold 3 caps at 50k not 40k. Bola fully paid by transfer'],
    ['"fully paid already"', 'No, sold 3 caps at 50k not 40k. Bola fully paid already'],
  ])('the held customer paying in full %s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
