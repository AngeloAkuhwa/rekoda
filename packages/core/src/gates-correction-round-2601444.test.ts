/**
 * The open Codex threads on #449 at 2601444 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record. Each "more after it" case keeps another record
 * asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const capsAt50k = {
  intent: 'RecordSale',
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};

describe("a comma before the record's own payment method (Codex on #449 at 2601444)", () => {
  it.each([
    'No, 6k not 5k. I paid 6k, cash',
    'No, 6k not 5k. I paid 6k, by transfer',
    'No, 6k not 5k. I paid 6k, using cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, 6k not 5k. I paid 6k, cash for diesel',
    'No, 6k not 5k. I paid Musa 6k, cash',
    'No, 6k not 5k. I paid 6k, cash, also bought rice for 2k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a closing after a second correcting pair (Codex on #449 at 2601444)', () => {
  it.each([
    'No, quantity 4 not 3 and 60k not 50k please',
    'No, quantity 4 not 3 and 60k not 50k. Thanks',
    'No, quantity 4 not 3 and 60k not 50k, thank you',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAt50k)).toBe(false);
  });
  it.each([
    'No, quantity 4 not 3 and 60k not 50k please, also sold 2 bags for 10k',
    'No, quantity 4 not 3 and 60k not 50k. Thanks. Bought rice for 2k',
    'No, quantity 4 not 3 and 60k not 50k from Ada please',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAt50k)).toBe(true);
  });
});

describe('a promised payment by the held customer (Codex on #449 at 2601444)', () => {
  it.each([
    'No, quantity 4 not 3. Bola will pay the balance tomorrow',
    'No, quantity 4 not 3. She will pay the rest next week',
    'No, quantity 4 not 3. Bola will pay later',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, quantity 4 not 3. Ada will pay the balance tomorrow',
    'No, quantity 4 not 3. Ada paid the balance',
    'No, quantity 4 not 3. Bola will pay the balance tomorrow, also sold 2 bags for 10k',
  ])('another party or a paid share is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a record with no figure after the new forms (independent review of #449 at 0afef4c)', () => {
  const purchaseFromMusa = {
    intent: 'RecordPurchase',
    supplier: { kind: 'mention', mention: 'Musa' },
    items: [{ name: 'ankara', quantity: 10, unitCost: 500 }],
    amount: 5_000,
  };
  it.each([
    'No, 6k not 5k. I paid 6k, cash and bought rice',
    'No, 6k not 5k. I paid 6k, by transfer and sold caps to Ada',
    'No, 6k not 5k. I paid 6k, via opay and paid Ada',
    'No, 6k not 5k. I paid 6k, pos and transfer to Ada',
  ])('beside an expense, %s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
  it('beside a purchase, a comma method then a figureless record is asked about', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, 6k not 5k. I paid 6k, cash and bought rice',
        purchaseFromMusa,
        ['Musa'],
      ),
    ).toBe(true);
  });
  it.each([
    'No, quantity 4 not 3. Bola will pay the balance then I bought rice',
    'No, quantity 4 not 3. Bola will pay the balance and I paid Musa',
    'No, quantity 4 not 3. Bola will pay the rest. I bought rice',
    'No, quantity 4 not 3. She will pay the balance, I bought rice',
    'No, quantity 4 not 3. Bola will pay the balance, cash and bought rice',
    'No, quantity 4 not 3. Bola will pay the balance and I sold caps to Ada',
  ])('after a promise, %s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    'No, quantity 4 not 3. Bola will pay the balance tomorrow. Thanks',
    'No, quantity 4 not 3. She will pay the rest next week please',
  ])('a promise with only a closing after it stays one correction: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 6k not 5k. I paid 6k, cash. Thanks',
    'No, 6k not 5k. I paid 6k, by transfer please',
  ])('a comma method with only a closing after it stays one correction: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
});
