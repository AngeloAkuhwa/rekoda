/**
 * The open Codex threads on #449 at 7290bf9 and d7da10c (OD-79, OWN-102(2)). Each over-asked: a
 * single correction was read as carrying another record, so the merchant was asked and the wrong
 * draft stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

describe('a punctuated supplier name is offered whole (Codex on #449 at 7290bf9 and d7da10c)', () => {
  /* A stored supplier's match key keeps its punctuation (`normaliseFacet('supplier_name')`), so
   * only the name as typed, punctuation and all, can match it. */
  it.each([
    ['No, I bought 12 ankara from Musa (Nig) Ltd not 10', 'Musa (Nig) Ltd'],
    ['No, I bought 12 ankara from Musa Trading Ltd. not 10', 'Musa Trading Ltd.'],
    ['No, I bought 12 ankara from Musa & Sons Nig. Ltd. not 10', 'Musa & Sons Nig. Ltd.'],
    ["No, I bought 12 ankara from O'Neil (Nig) Ltd not 10", "O'Neil (Nig) Ltd"],
    ['No, I bought 12 ankara from Musa, Bello & Co not 10', 'Musa, Bello & Co'],
  ])('%s offers %s', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('keeps the plain candidates as before and stays bounded', () => {
    expect(supplierMentionsIn('No, I bought 12 ankara from Musa not 10')).toEqual([
      'Musa',
      'Musa not',
    ]);
    const many = supplierMentionsIn(
      'from (a) b. c from (d) e. f from (g) h. i from (j) k. l from (m) n. o',
    );
    expect(many.length).toBeLessThanOrEqual(24);
    expect(supplierMentionsIn(`from ${'Ab.'.repeat(60)}`).every((n) => n.length <= 80)).toBe(true);
  });
  it("the whole candidate reaches the gate as the purchase's own supplier", () => {
    const purchase = {
      intent: 'RecordPurchase',
      supplierMention: 'Musa (Nig) Ltd',
      description: 'ankara',
      amount: 50_000,
      reportedPayment: null,
      productMention: 'ankara',
      quantity: 10,
    };
    const text = 'No, I bought 12 ankara from Musa (Nig) Ltd not 10';
    expect(supplierMentionsIn(text)).toContain(purchase.supplierMention);
    expect(correctionCarriesAnotherRecord(text, purchase)).toBe(false);
  });
});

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
  reportedPayment: 50_000,
};

describe('a comma-led payment method before the correcting pair (Codex on #449 at 7290bf9)', () => {
  it.each([
    'No, I paid 6k, cash, not 5k',
    'No, I paid 6k, cash not 5k',
    'No, I paid 6k, by transfer, not 5k.',
    'No, I paid 6k, cash, instead of 5k. Thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I paid 6k, cash, not 5k and bought rice',
    'No, I paid 6k, cash, not 5k, not 4k',
    'No, I paid 6k, cash, not 5k. Paid 2k for diesel',
    'No, I paid 6k, cash, rent 2k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe("a comma-led payment method before the payment's own balance (Codex on #449 at d7da10c)", () => {
  it.each([
    'No, 4 not 3. She paid 50k, cash, balance 110k',
    'No, 4 not 3. She paid 50k, cash, balance is 110k.',
    'No, 4 not 3. She paid 50k, by transfer; balance 110k thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 not 3. She paid 50k, cash, balance 110k and bought rice',
    'No, 4 not 3. She paid 50k, cash, balance 110k. Ada paid 5k',
    'No, 4 not 3. She paid 50k, cash, balance 110k, 20k transport',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});

describe('a comma-led method the trailing-record guard does not read stays asked about (independent review of #449 at dff4793)', () => {
  it.each([
    'No, I paid 6k,cash, not 5k and bought rice',
    'No, I paid 6k,cash not 5k and bought rice',
    'No, I paid 6k,cash, not 5k, 2k',
    'No, I paid 6k,cash, not 5k + 2k diesel',
    'No, I paid 6k,cash, not 5k & diesel 2k',
    'No, I paid 6k,cash not 5k 2k',
    'No, I paid six thousand, cash, not five thousand and bought rice',
    'No, I paid six thousand, cash, not five thousand, 2k',
  ])('%s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
  it('a sale: No, 4 not 3. She paid 50k,cash, not 5k and Bola owes 3k', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, 4 not 3. She paid 50k,cash, not 5k and Bola owes 3k',
        capsPaid,
        ['Bola'],
      ),
    ).toBe(true);
  });
});
