/**
 * The open Codex threads on #449 at 2fc95ee (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const purchaseFrom = (supplier: string) => ({
  intent: 'RecordPurchase',
  supplierMention: supplier,
  description: 'ankara',
  amount: 50_000,
  reportedPayment: null,
  productMention: 'ankara',
  quantity: 10,
});
const fuelForGenerator = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const capsPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 20_000,
};

describe('a punctuated held supplier name (Codex on #449 at 2fc95ee)', () => {
  it.each([
    ['Musa (Nig) Ltd', 'No, I bought 12 ankara from Musa (Nig) Ltd not 10'],
    ['Musa Trading Ltd.', 'No, I bought 12 ankara from Musa Trading Ltd. not 10'],
    ['Musa & Sons Nig. Ltd.', 'No, I bought 12 ankara from Musa & Sons Nig. Ltd. not 10'],
  ])('%s: %s is one correction', (supplier, text) => {
    expect(correctionCarriesAnotherRecord(text, purchaseFrom(supplier))).toBe(false);
  });
  it.each([
    ['Musa (Nig) Ltd', 'No, I bought 12 ankara from Tunde (Nig) Ltd not 10'],
    [
      'Musa Trading Ltd.',
      'No, I bought 12 ankara from Musa Trading Ltd. not 10, also bought rice for 2k',
    ],
    ['Musa Trading Ltd.', 'No, I bought 12 ankara from Musa Trading Ltd. not 10. Ada paid 5k'],
    /* The name's own stop never joins the next sentence to the correction (independent review of
     * #449 at 95d93b4). */
    ['Musa Ltd.', 'No, I bought 12 ankara not 10 from Musa Ltd. 5k transport'],
    ['Musa Ltd.', 'No, I bought 12 ankara not 10 from Musa Ltd. 3 caps to Ada 6k'],
    ['Musa Ltd.', 'No, I bought 12 ankara not 10 from Musa Ltd. I owe Tunde 5k'],
    ['Musa Co.', 'No, I bought 12 ankara not 10 from Musa Co. 5k from Ada'],
    ['Musa Trading Ltd.', 'No, I bought 12 ankara from Musa Trading Ltd. Rent 5k'],
    ['Musa Inc.', 'No, I bought 12 ankara from Musa Inc. Salary 20k'],
    /* A comma the stored name does not have is a list, not the name. */
    ['Musa Bello', 'No, I bought 12 ankara from Musa, Bello not 10'],
  ])('another supplier or record is still asked about: %s, %s', (supplier, text) => {
    expect(correctionCarriesAnotherRecord(text, purchaseFrom(supplier))).toBe(true);
  });
});

describe('a currency mark the figure grammar accepts, in a correction-ending figure (Codex on #449 at 2fc95ee)', () => {
  it.each([
    'No, I spent NGN 6000 on fuel not NGN 5000',
    'No, I spent ₦ 6000 on fuel not ₦ 5000',
    'No, I spent NGN6000 on fuel not NGN5000',
    'No, I spent ₦6,000 on fuel not ₦5,000',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelForGenerator)).toBe(false);
  });
  it.each([
    'No, I spent NGN 6000 on diesel not NGN 5000',
    'No, I spent NGN 6000 on fuel not NGN 5000 and NGN 2000 on rent',
  ])('another purpose or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelForGenerator)).toBe(true);
  });
});

describe('a part-payment noun before the corrected amount (Codex on #449 at 2fc95ee)', () => {
  it.each([
    'No, Bola paid a deposit of 30k not 20k',
    'No, Bola paid deposit of 30k not 20k',
    'No, Bola paid a part payment of 30k not 20k',
    'No, Bola paid a down payment of 30k not 20k',
    'No, Bola paid 30k as deposit not 20k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Ada paid a deposit of 30k not 20k',
    'No, Bola paid a deposit of 30k not 20k for rent',
    'No, Bola paid a deposit of 30k not 20k, also bought rice for 2k',
  ])('another party or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPaid, ['Bola'])).toBe(true);
  });
});
