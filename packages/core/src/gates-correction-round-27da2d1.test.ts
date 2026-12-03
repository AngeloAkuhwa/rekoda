/**
 * A full payment worded with "fully" made to someone else (OD-79, OWN-102(2)). Codex on #449 at
 * 27da2d1.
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

describe('OD-79, Codex on #449 at 27da2d1', () => {
  it.each([
    ['"fully paid to Ada"', 'No, sold 3 caps at 50k not 40k. Bola fully paid to Ada'],
    ['"paid fully to Ada"', 'No, sold 3 caps at 50k not 40k. Bola paid fully to Ada'],
    ['"paid Ada fully"', 'No, sold 3 caps at 50k not 40k. Bola paid Ada fully'],
  ])('the held customer paying in full %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['"fully paid"', 'No, sold 3 caps at 50k not 40k. Bola fully paid'],
    ['"paid me fully"', 'No, sold 3 caps at 50k not 40k. Bola paid me fully'],
    ['"fully paid to me"', 'No, sold 3 caps at 50k not 40k. Bola fully paid to me'],
  ])('the held customer paying in full %s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
