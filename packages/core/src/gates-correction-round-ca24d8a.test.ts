/**
 * The open Codex threads on #449 at 1b6f6fc and ca24d8a (OD-79, OWN-102(2)). Each over-asked: a
 * single correction was read as carrying another record, so the merchant was asked and the wrong
 * draft stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const paymentFromBola = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 40_000,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};
const capsPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 20_000,
};
const fuelForGenerator = {
  intent: 'RecordExpense',
  description: 'fuel for generator',
  amount: 5_000,
  category: 'fuel',
};
const purchaseFrom = (supplier: string) => ({
  intent: 'RecordPurchase',
  supplierMention: supplier,
  description: 'ankara',
  amount: 50_000,
  reportedPayment: null,
  productMention: 'ankara',
  quantity: 10,
});

describe('a payment noun in a corrected payment head (Codex on #449 at 1b6f6fc)', () => {
  it.each([
    'No, I received payment of 50k not 40k',
    'No, I received a payment of 50k not 40k',
    'No, she made a payment of 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, I received payment of 50k not 40k from Ada',
    'No, I received payment of 50k not 40k for rent',
    'No, I received payment of 50k not 40k, also bought rice for 2k',
  ])('another party or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(true);
  });
});

describe('a number word in the held supplier name (Codex on #449 at 1b6f6fc)', () => {
  it('No, I bought 12 ankara from Two Brothers not 10 is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, I bought 12 ankara from Two Brothers not 10',
        purchaseFrom('Two Brothers'),
      ),
    ).toBe(false);
  });
  it('another supplier is still asked about', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, I bought 12 ankara from Three Brothers not 10',
        purchaseFrom('Two Brothers'),
      ),
    ).toBe(true);
  });
});

describe('a promised numeric payment by the held customer (Codex on #449 at 1b6f6fc)', () => {
  it.each([
    'No, quantity 4 not 3. Bola will pay 50k tomorrow',
    'No, quantity 4 not 3. She will pay 50k next week',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, quantity 4 not 3. Ada will pay 50k tomorrow',
    'No, quantity 4 not 3. Bola will pay 50k tomorrow, also sold 2 bags for 10k',
    'No, quantity 4 not 3. Bola will pay 50k then I bought rice',
  ])('another party or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a leading "on" before the held description (Codex on #449 at ca24d8a)', () => {
  it.each([
    'No, I spent 6k on fuel for generator not 5k',
    'No, I spent 6k on the fuel for generator not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelForGenerator)).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel for the shop not 5k',
    'No, I spent 6k on diesel for generator not 5k',
  ])('another item is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelForGenerator)).toBe(true);
  });
});

describe('an ampersand in the held supplier name (Codex on #449 at ca24d8a)', () => {
  it('No, I bought 12 ankara from Musa & Sons not 10 is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, I bought 12 ankara from Musa & Sons not 10',
        purchaseFrom('Musa & Sons'),
      ),
    ).toBe(false);
  });
  it.each([
    'No, I bought 12 ankara from Musa & Daughters not 10',
    'No, I bought 12 ankara from Musa & Sons not 10 & 5 lace for 20k',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, purchaseFrom('Musa & Sons'))).toBe(true);
  });
});

describe('another field correction after a bare correcting pair (Codex on #449 at ca24d8a)', () => {
  it.each([
    'No, quantity 4 not 3 and 50k not 40k and paid 30k not 20k',
    'No, quantity 4 not 3 and 50k not 40k, paid 30k not 20k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, quantity 4 not 3 and 50k not 40k and paid 30k not 20k, also bought rice for 2k',
    'No, quantity 4 not 3 and 50k not 40k and Ada paid 30k',
    'No, quantity 4 not 3 and 50k not 40k and bought rice for 2k',
  ])('another record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe('the supplier names a message may give, with an ampersand (Codex on #449 at ca24d8a)', () => {
  it('offers the whole name and never one ending at its ampersand', () => {
    expect(supplierMentionsIn('No, I bought 12 ankara from Musa & Sons not 10')).toEqual([
      'Musa',
      'Musa & Sons',
      'Musa & Sons not',
    ]);
  });
});
