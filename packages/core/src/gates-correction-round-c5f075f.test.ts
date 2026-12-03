/**
 * Codex on #449 at c5f075f (OD-79, OWN-102(2)). Six findings, each failing closed: a single
 * correction was asked about as though it carried another record. Each is now one correction; the
 * neighbouring shapes that do carry another record are pinned beside them so the fix cannot fail
 * open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
const transport = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsWithDelivery = {
  intent: 'RecordSale',
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  deliveryFee: 5_000,
};
const capsNoDelivery = {
  intent: 'RecordSale',
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
};
const discountedCapsToBola = { ...capsToBola, discount: 4_000 };

describe('the progressive payment verb on a money-out correction (Codex on #449 at c5f075f)', () => {
  it.each([
    ['I was paying', 'No, I was paying 6k not 5k'],
    ['I was transferring', 'No, I was transferring 6k not 5k'],
  ])('%s is the expense’s own payment', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(false);
  });
  it('paying for something else is still another record', () => {
    expect(correctionCarriesAnotherRecord('No, 6k not 5k. I was paying 6k for diesel', fuel)).toBe(
      true,
    );
  });
});

describe('a weekday on the corrected payment (Codex on #449 at c5f075f)', () => {
  it.each([
    ['on Monday', 'No, 6k not 5k. I paid 6k on Monday'],
    ['by transfer on Friday', 'No, 6k not 5k. I paid 6k by transfer on Friday'],
    ['last Monday', 'No, 6k not 5k. I paid 6k last Monday'],
  ])('%s is the expense’s own payment', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    ['on diesel', 'No, 6k not 5k. I paid 6k on diesel'],
    ['on Monday for diesel', 'No, 6k not 5k. I paid 6k on Monday for diesel'],
  ])('%s is still another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('the sale’s own delivery fee after a correction (Codex on #449 at c5f075f)', () => {
  it.each([
    ['delivery fee', 'No, 4 not 3. Delivery fee 5k'],
    ['delivery', 'No, 4 not 3. Delivery 5k'],
    ['delivery charge', 'No, 4 not 3, delivery charge 5k'],
  ])('%s beside a sale that holds one is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsWithDelivery)).toBe(false);
  });
  it('a delivery fee beside an expense is still another record', () => {
    expect(correctionCarriesAnotherRecord('No, 6k not 5k. Delivery fee 5k', fuel)).toBe(true);
  });
  it('a delivery fee clause with another item is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, 4 not 3. Delivery fee 5k, lace 20k', capsWithDelivery),
    ).toBe(true);
  });
  it('the delivery words do not set aside a sale that holds no delivery fee', () => {
    /* Unchanged behaviour, pinned: without a held delivery fee the clause stays asked about. */
    expect(correctionCarriesAnotherRecord('No, 4 not 3. Delivery fee 5k', capsNoDelivery)).toBe(
      true,
    );
  });
});

describe('a denied payment before its correction (Codex on #449 at c5f075f)', () => {
  it.each([
    ["didn't pay", "No, I didn't pay 5k. I paid 6k"],
    ['did not pay', 'No, I did not pay 5k. I paid 6k'],
  ])('%s then the corrected payment is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(false);
  });
  /* "No, I didn't pay 5k. I paid 6k for diesel" states one record, as "No, I paid 6k for diesel"
   * does; the figure guards judge it. A second record after the corrected payment is still asked
   * about. */
  it.each([
    ['a verbless record', "No, I didn't pay 5k. I paid 6k. Diesel 6k"],
    ['a second payment', "No, I didn't pay 5k. I paid 6k, then paid 2k for diesel"],
    ['another payment as well', "No, I didn't pay 5k. I paid 6k. Paid 6k for diesel as well"],
    ['money coming in', "No, I didn't pay 5k. I paid 6k. Customer paid 6k"],
  ])('a denied payment, the corrected payment, then %s is still another record', (_l, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('punctuation inside a corrected customer’s name (Codex on #449 at c5f075f)', () => {
  it.each([
    ['a hyphenated name', 'No, it was Ada-Marie not Bola. Ada-Marie paid 40k cash'],
    ['an apostrophised name', 'No, it was O’Neil not Bola. O’Neil paid 40k cash'],
    ['a straight apostrophe', "No, it was O'Neil not Bola. O'Neil paid 40k cash"],
  ])('%s paying is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it('another hyphenated payer is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, it was Ada-Marie not Bola. Chi-Chi paid 40k cash',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('the sale’s own payment after its discount clause (Codex on #449 at c5f075f)', () => {
  it.each([
    ['after a comma', 'No, sold 3 caps at 50k not 40k. I gave her 4k discount, she paid 40k cash'],
    ['after "and"', 'No, sold 3 caps at 50k not 40k. I gave her 4k discount and she paid 40k cash'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, discountedCapsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    [
      'a figure for something else',
      'No, sold 3 caps at 50k not 40k. I gave her 4k discount, 2k transport',
    ],
    [
      'a payment for something else',
      'No, sold 3 caps at 50k not 40k. I gave her 4k discount, she paid 40k for diesel',
    ],
    [
      'a figure after the sale’s own payment',
      'No, sold 3 caps at 50k not 40k. I gave her 4k discount, she paid 40k, 2k transport',
    ],
    [
      'someone else paying',
      'No, sold 3 caps at 50k not 40k. I gave her 4k discount, Ada paid 40k cash',
    ],
  ])('%s after the discount is still another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, discountedCapsToBola, ['Bola'])).toBe(true);
  });
});
