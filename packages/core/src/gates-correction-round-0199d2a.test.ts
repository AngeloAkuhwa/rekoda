/**
 * The four open fail-closed Codex threads on #449 at 0199d2a (OD-79, OWN-102(2)). Each single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot
 * fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraPaid40k = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
  reportedPayment: 40_000,
};
const capsAnon = {
  intent: 'RecordSale',
  customer: { kind: 'none' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const capToBolaDiscount = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'cap', quantity: 1, unitPrice: 40_000 }],
  discount: 2_000,
  reportedPayment: 0,
};

describe('a deposit or advance on the corrected record’s own payment (Codex on #449 at 0199d2a)', () => {
  it.each([
    'No, 60k not 50k. I paid 40k deposit',
    'No, 60k not 50k. I paid 40k upfront',
    'No, 60k not 50k. I paid 40k in advance',
    'No, 60k not 50k. I paid 40k as deposit',
    'No, 60k not 50k. I paid a 40k deposit',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraPaid40k, [])).toBe(false);
  });
  it.each([
    'No, 60k not 50k. I paid 40k deposit to Musa',
    'No, 60k not 50k. I paid 40k deposit for lace',
    'No, 60k not 50k. I paid 40k deposit for rent',
    'No, 60k not 50k. I paid Musa 40k upfront',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraPaid40k, [])).toBe(true);
  });
});

describe('a passive restatement of the held goods (Codex on #449 at 0199d2a)', () => {
  it.each([
    'No, the caps sold were 4 not 3',
    'No, caps sold were 4 not 3',
    'No, the caps sold was 4 not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAnon, [])).toBe(false);
  });
  it.each([
    'No, the bags sold were 4 not 3',
    'No, the caps sold were 4 not 3. Sold 2 bags at 5k',
    'No, the caps sold to Ada were 4 not 3',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAnon, [])).toBe(true);
  });
});

describe('a customer change joined by and (Codex on #449 at 0199d2a)', () => {
  it.each([
    'No, sold 3 caps at 40k and change customer to Ada',
    'No, sold 3 caps at 40k. Change customer to Ada',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, sold 3 caps at 40k and change customer to Ada. Sold 2 bags at 5k',
    'No, sold 3 caps at 40k and sold 2 bags at 5k to Ada',
    'No, sold 3 caps at 40k and 2 bags to Ada',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a qualified head before another field correction (Codex on #449 at 0199d2a)', () => {
  it.each([
    'No, charged 50k to Bola not 40k. Discount 3k not 2k',
    'No, charged 50k not 40k. Discount 3k not 2k',
    'No, charged 50k to Bola not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capToBolaDiscount, ['Bola'])).toBe(false);
  });
  it.each([
    'No, charged 50k to Ada not 40k. Discount 3k not 2k',
    'No, charged 50k to Bola not 40k. Sold 2 bags at 5k',
    'No, charged 50k to Bola not 40k. Discount 3k not 2k. Charged Ada 10k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capToBolaDiscount, ['Bola'])).toBe(true);
  });
});

describe('a customer change that carries a record of its own (independent review of #449 at cc18a8a)', () => {
  const ankaraMusa = {
    intent: 'RecordPurchase',
    productMention: 'ankara',
    supplier: { kind: 'mention', mention: 'Musa' },
    quantity: 10,
    amount: 50_000,
  };
  it.each([
    'No, sold 3 caps at 40k and switch to Ada 2 caps for Musa',
    'No, sold 3 caps at 40k and change customer to Ada 2 bags at 5k',
    'No, sold 3 caps at 40k then change customer to Ada 2 bags at 5k',
    'No, sold 3 caps at 40k and customer is Ada with 2 bags at 5k',
    'No, sold 3 caps at 40k then customer was Ada for 2 bags at 5k',
    'No, sold 3 caps at 40k and 2 bags at 5k it was Ada',
    "No, sold 3 caps at 40k and that was Ada's 2 bags",
    'No, sold 3 caps at 40k and 2 bags to Ada not Bola',
    'No, sold 3 caps at 40k and change customer to Ada for diesel 5k',
    'No, sold 3 caps at 40k and change it to Ada 5k',
    'No, sold 3 caps at 40k. Switch to Ada 2 caps for Musa',
    'No, sold 3 caps at 40k. Change customer to Ada 2 bags at 5k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    'No, bought 10 ankara at 50k and change it to Ada 20 lace at 30k',
    'No, bought 10 ankara at 50k. Change it to Ada 20 lace at 30k',
  ])('another purchase is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraMusa, ['Musa'])).toBe(true);
  });
});
