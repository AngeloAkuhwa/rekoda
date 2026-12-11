/**
 * The open Codex threads on #449 at 0c3d668 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 50_000,
  productMention: 'ankara',
  quantity: 10,
};
const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};

describe('a transfer to the stored supplier is the purchase payment (Codex on #449 at 0c3d668)', () => {
  it.each([
    'No, bought 12 ankara not 10. Sent 50k to Musa',
    'No, bought 12 ankara not 10. Transferred 50k to Musa',
    'No, bought 12 ankara not 10. I sent 50k to Musa',
    'No, bought 12 ankara not 10. I transferred 50,000 to Musa.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, bought 12 ankara not 10. Sent 50k to Tunde',
    'No, bought 12 ankara not 10. Sent 50k to Musa Bello',
    'No, bought 12 ankara not 10. Sent 50k to Musa and bought rice for 5k',
    'No, bought 12 ankara not 10. Transferred 50k to Musa. Rent 5k',
    'No, bought 12 ankara not 10. Will send 50k to Musa',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe('a compound passive restatement with no correcting pair (Codex on #449 at 0c3d668)', () => {
  it.each([
    'Sorry, 6k has been spent on fuel',
    'Sorry, 6k had been spent on fuel.',
    'Sorry, 6k was already spent on fuel',
    'Sorry, 6k has been spent on the fuel',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'Sorry, 6k has been spent on fuel and bought rice',
    'Sorry, 6k has been spent on fuel and 3k on rent',
    'Sorry, 6k has been spent on fuel to Ada',
    'Sorry, 6k has been spent on fuel. Rent 5k',
    'Sorry, 6k has been spent on fuel, also bought rice',
    'Sorry, 6k has been spent on fuel then sold caps',
    'Sorry, 6k and 3k has been spent on fuel',
    'Sorry, 6k has been spent',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('an unpaired field of the sale after a comma-led method (Codex on #449 at 0c3d668)', () => {
  it.each([
    'No, Bola paid 50k, cash, discount 5k',
    'No, Bola paid 50k, cash, discount 5k.',
    'No, Bola paid 50k, by transfer, discount: 5k',
    'No, Bola paid 50k, cash, and discount 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 50k, cash, rent 5k',
    'No, Bola paid 50k, cash, discount 5k and bought rice',
    'No, Bola paid 50k, cash, discount 5k. Tunde paid 30k',
    'No, Bola paid 50k, cash, discount 5k for Tunde',
    'No, Bola paid 50k, cash, discount 5k 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});
