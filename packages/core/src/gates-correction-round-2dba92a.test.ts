/**
 * The open Codex threads on #449 at 2dba92a (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const capsPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 30_000,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 30_000,
};

describe("a payment method before the held expense's purpose (Codex on #449 at 2dba92a)", () => {
  it.each([
    'No, I paid 6k cash for fuel not 5k',
    'No, I paid 6k in cash for fuel not 5k',
    'No, I spent 6k by transfer on fuel not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I paid 6k cash for diesel not 5k',
    'No, I paid 6k cash for fuel not 5k and bought rice',
    'No, I paid 6k cash for fuel not 5k, rent 2k',
    'No, I paid 6k cash rice for fuel not 5k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe("a corrected deposit's own balance (Codex on #449 at 2dba92a)", () => {
  it.each([
    'No, Bola paid 40k deposit not 30k, balance 110k',
    'No, Bola paid 40k deposit not 30k cash, balance 110k.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k deposit not 30k, balance 110k and bought rice',
    'No, Bola paid 40k deposit not 30k, balance 110k. Ada paid 5k',
    'No, Bola paid 40k deposit not 30k, balance 110k, rent 2k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe('a corrected customer name of four words before "not" (Codex on #449 at 2dba92a)', () => {
  it.each([
    'No, it was Ada Ngozi Ige Okafor not Bola. Ada Ngozi Ige Okafor paid 30k cash',
    'No, it was Ada Ngozi Ige Okafor Bello not Bola. Ada Ngozi Ige Okafor Bello paid 30k cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, it was Ada Ngozi Ige Okafor not Bola. Musa Ngozi Ige Okafor paid 30k cash',
    'No, it was Ada Ngozi Ige Okafor not Bola. Ngozi Ige Okafor paid 30k cash',
    'No, it was Ada Ngozi Ige Okafor not Bola. Tunde paid 30k cash',
    'No, yesterday it was Ada Ngozi Ige Okafor not Bola. Tunde paid 30k cash',
  ])('another payer is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});
