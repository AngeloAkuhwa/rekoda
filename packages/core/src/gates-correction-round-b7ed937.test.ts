/**
 * The open Codex threads on #449 at b7ed937 (OD-79, OWN-102(2)). Each over-asked: a single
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
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 30_000,
};
const capsCredit = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const paper = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'A4 paper', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};

describe("the replaced figure's own method after a comma-led method (Codex on #449 at b7ed937)", () => {
  it.each([
    'No, I paid 6k, cash, not 5k cash',
    'No, I paid 6k, cash, not 5k in cash',
    'No, I paid 6k, by transfer, not 5k by transfer.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I paid 6k, cash, not 5k cash and bought rice',
    'No, I paid 6k, cash, not 5k cash, 2k diesel',
    'No, I paid 6k, cash, not 5k cash rent 2k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a balance in words after a comma-led method (Codex on #449 at b7ed937)', () => {
  it.each([
    'No, 4 not 3. Bola paid 30k, cash, balance one hundred and thirty thousand',
    'No, 4 not 3. Bola paid 30k, cash, balance ninety thousand.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 not 3. Bola paid 30k, cash, balance one hundred and thirty thousand and bought rice',
    'No, 4 not 3. Bola paid 30k, cash, balance ninety thousand. Ada paid 5k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe("a held product name's own digits (Codex on #449 at b7ed937)", () => {
  it.each(['No, Bola bought 4 A4 paper not 3', 'No, I sold 4 A4 paper not 3'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, paper, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, Bola bought 4 A4 paper not 3 and 2 A5 paper',
    'No, I sold 4 A4 paper not 3, 5k fuel',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paper, ['Bola'])).toBe(true);
  });
});

describe("a credit sale's own 'on credit' in its corrected head (Codex on #449 at b7ed937)", () => {
  it.each(['No, I sold 4 caps on credit not 3', 'No, Bola bought 4 caps on credit not 3'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsCredit, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, I sold 4 caps on credit not 3 and bought rice',
    'No, I sold 4 caps on credit not 3, I owe 5k for diesel',
    'No, I sold 4 wigs on credit not 3',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsCredit, ['Bola'])).toBe(true);
  });
  it('a paid sale does not take "on credit" as its own', () => {
    expect(
      correctionCarriesAnotherRecord('No, I sold 4 caps on credit not 3', capsPaid, ['Bola']),
    ).toBe(true);
  });
});

describe("a held product name's digits never hide a trailing record (independent review of #449 at 6c67b82)", () => {
  const purchase = {
    intent: 'RecordPurchase',
    description: 'A4 paper',
    amount: 50_000,
    reportedPayment: null,
    productMention: 'A4 paper',
    quantity: 10,
  };
  it.each([
    'No, I sold 4 A4 paper not 3 and bought rice',
    'No, I sold 4 A4 paper not 3 on credit to Ada',
    'No, I sold 4 A4 paper not 3 and transport',
    'No, I sold 4 A4 paper not 3 and also sold pens to Ada',
    'No, I sold 4 A4 paper not 3 and Ada bought some',
    'No, Bola bought 4 A4 paper not 3 and bought rice',
    'No, I sold 4 A4 papers not 3 and bought rice',
    'Bought rice. No, I sold 4 A4 paper not 3',
    'I bought rice and sold 4 A4 paper not 3',
    'Rice, no, I sold 4 A4 paper not 3',
  ])('%s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paper, ['Bola'])).toBe(true);
  });
  it('a purchase: No, I bought 12 A4 paper not 10 and bought rice', () => {
    expect(
      correctionCarriesAnotherRecord('No, I bought 12 A4 paper not 10 and bought rice', purchase),
    ).toBe(true);
  });
  it('a purchase: No, I bought 12 A4 paper not 10 is one correction', () => {
    expect(correctionCarriesAnotherRecord('No, I bought 12 A4 paper not 10.', purchase)).toBe(
      false,
    );
  });
});
