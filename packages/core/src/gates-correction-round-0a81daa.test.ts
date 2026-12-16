/**
 * A payment into someone else's account (OD-79, OWN-102(2)). Codex on #449 at 0a81daa.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const paidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 0a81daa', () => {
  it.each([
    [
      'the balance paid into another account',
      "No, sold 3 caps at 50k not 40k. Bola paid the balance into Ada's account",
    ],
    [
      'a full payment into another account',
      "No, sold 3 caps at 50k not 40k. Bola fully paid into Ada's account",
    ],
    ['a corrected payment into another account', "No, Bola paid 50k not 40k into Ada's account"],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the balance paid into my account',
      'No, sold 3 caps at 50k not 40k. Bola paid the balance into my account',
    ],
    [
      'a full payment into our account',
      'No, sold 3 caps at 50k not 40k. Bola fully paid into our account',
    ],
    ['a corrected payment into my account', 'No, Bola paid 50k not 40k into my account'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
});
