/**
 * The open Codex threads on #449 at 9ffd652 (OD-79, OWN-102(2)), addressed on the owner's
 * instruction (3 Dec 2026: address every comment and make the PR merge-ready).
 * - Failing open: a comma-labelled "I" paying beside a sale ("I, paid 50k not 40k") is the merchant
 *   paying out, as it is without the comma.
 * - Failing closed, each one correction of the waiting draft:
 *   a purchase's own description; a restated sale completed by a customer change; a held product
 *   name containing a verb; a goods or spending gerund; the expense's own description before a
 *   share; a time word before a payment's correcting phrase; a leading numeric payment by the held
 *   customer before a restated sale; the explicitly corrected customer paying.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsToBolaUnpaid = { ...capsToBola, reportedPayment: null };
const orderBooksToBola = {
  ...capsToBolaUnpaid,
  items: [{ name: 'order books', quantity: 3, unitPrice: 40_000 }],
};
const transferPaperToBola = {
  ...capsToBolaUnpaid,
  items: [{ name: 'transfer paper', quantity: 3, unitPrice: 40_000 }],
};
const returnLabelsToBola = {
  ...capsToBolaUnpaid,
  items: [{ name: 'return labels', quantity: 3, unitPrice: 40_000 }],
};
const ankaraByDescription = {
  intent: 'RecordPurchase',
  description: 'ankara',
  productMention: null,
  quantity: null,
  amount: 50_000,
};
const tenAnkara = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
};
const transport5k = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };
const bolaPaid40k = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 40_000,
};

describe('OD-79, open threads on #449 at 9ffd652', () => {
  it.each([
    [
      'a comma-labelled "I" paying beside a sale',
      capsToBola,
      'No, Bola bought 3 caps at 50k not 40k. I, paid 50k not 40k',
    ],
    [
      'control: "I" paying without the comma',
      capsToBola,
      'No, Bola bought 3 caps at 50k not 40k. I paid 50k not 40k',
    ],
    [
      'control: another customer paying after a customer change',
      capsToBola,
      'No, it was Ada not Bola. Musa paid 40k cash',
    ],
    [
      'control: a restated sale and another expense',
      capsToBolaUnpaid,
      'Sorry, sold 3 caps at 40k. Paid 5k for diesel',
    ],
    ['control: a different bill paid in full', transport5k, 'No, 6k not 5k. I paid diesel in full'],
    [
      'control: another customer paying before a restated sale',
      capsToBola,
      'Sorry, Ada paid 40k cash. Sold 3 caps at 50k to Bola',
    ],
    [
      'control: a real order beside a sale',
      orderBooksToBola,
      'No, sold 3 order books at 50k not 40k. Ada ordered 2 caps',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });

  it.each([
    ["the purchase's own description", ankaraByDescription, 'No, bought ankara for 60k not 50k'],
    [
      'a restated sale completed by a customer change',
      capsToBolaUnpaid,
      'Sorry, sold 3 caps at 40k. Change customer to Ada',
    ],
    [
      'a held product named with "order"',
      orderBooksToBola,
      'No, sold 3 order books at 50k not 40k',
    ],
    [
      'a held product named with "transfer"',
      transferPaperToBola,
      'No, sold 3 transfer paper at 50k not 40k',
    ],
    [
      'a held product named with "return"',
      returnLabelsToBola,
      'No, sold 3 return labels at 50k not 40k',
    ],
    ['a goods gerund', tenAnkara, 'No, I was buying 12 ankara not 10'],
    [
      "the expense's own description before a share",
      transport5k,
      'No, 6k not 5k. I paid transport in full',
    ],
    [
      'a time word before the correcting phrase',
      bolaPaid40k,
      'No, Bola paid 50k yesterday, not 40k',
    ],
    [
      'a leading numeric payment by the held customer before a restated sale',
      capsToBola,
      'Sorry, Bola paid 40k cash. Sold 3 caps at 50k to Bola',
    ],
    ['the corrected customer paying', capsToBola, 'No, it was Ada not Bola. Ada paid 40k cash'],
    [
      'control: a pronoun paying after a customer change',
      capsToBola,
      'No, it was Ada not Bola. She paid 40k cash',
    ],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });

  it("a spending gerund is the expense's own verb", () => {
    expect(
      correctionCarriesAnotherRecord('No, I was spending 6k not 5k on transport', transport5k, []),
    ).toBe(false);
  });
});

/* Independent review of #449 at 676c5ef (IMPORTANT, failing open): a verbless record of something
 * the draft does not hold, after the correcting phrase, whose figure is the corrected one, so no
 * figure guard sees it. */
describe('OD-79, a verbless other record after a correction', () => {
  const tenAnkara60k = {
    intent: 'RecordPurchase',
    productMention: 'ankara',
    quantity: 10,
    amount: 50_000,
  };
  it.each([
    [
      'beside a described purchase',
      ankaraByDescription,
      'No, bought ankara for 60k not 50k. Lace 60k',
    ],
    ['joined by "and"', ankaraByDescription, 'No, bought ankara for 60k not 50k and lace for 60k'],
    ['beside a counted purchase', tenAnkara60k, 'No, bought 10 ankara for 60k not 50k. Lace 60k'],
    ['after a bare correction', tenAnkara60k, 'No, 60k not 50k. Lace 60k'],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, [])).toBe(true);
  });
  it.each([
    ['the held item again', tenAnkara60k, 'No, 60k not 50k. Ankara 60k'],
    ['the total', tenAnkara60k, 'No, 60k not 50k. Total 60k'],
    ['paid in cash', tenAnkara60k, 'No, 60k not 50k. Cash 60k'],
    ['the description again', ankaraByDescription, 'No, 60k not 50k. Ankara for 60k'],
    ['a discount', capsToBolaUnpaid, 'No, sold 3 caps at 50k not 40k. Discount 4k'],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
});

/* Delta review of #449 at 1bfa2d4: the common shapes of a verbless other record, and the draft's own
 * words, customer and figure names that are no other record. */
describe('OD-79, verbless clause shapes', () => {
  const tenAnkara60k = {
    intent: 'RecordPurchase',
    productMention: 'ankara',
    quantity: 10,
    amount: 50_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['a payment word after the amount', tenAnkara60k, 'No, 60k not 50k. Lace 60k cash'],
    ['a label mark', tenAnkara60k, 'No, 60k not 50k. Lace: 60k'],
    ['a dash label', tenAnkara60k, 'No, 60k not 50k. Lace - 60k'],
    ['a leading count', tenAnkara60k, 'No, 60k not 50k. 10 lace for 60k'],
    ['beside an expense', fuel5k, 'No, 6k not 5k. Diesel 6k cash'],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    ["the draft's own customer", capsToBolaUnpaid, 'No, sold 3 caps at 50k not 40k. Bola 50k'],
    ['a filler word', tenAnkara60k, 'No, 60k not 50k. Abeg 60k'],
    ['a figure name', tenAnkara60k, 'No, 60k not 50k. Grand total 60k'],
    ['a balance word', capsToBolaUnpaid, 'No, sold 3 caps at 50k not 40k. Remaining 10k'],
    ['a payment channel', tenAnkara60k, 'No, 60k not 50k. Opay 60k'],
    ['a qualifier on the held item', tenAnkara60k, 'No, 60k not 50k. Ankara fabric 60k'],
    ["the expense's description", fuel5k, 'No, 6k not 5k. Fuel for generator 6k'],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
});

/* Final review of #449 at c763a51 (BLOCKING, failing open): only a content word of the draft's own
 * names, or its customer's whole name, makes a verbless clause the draft's own. */
describe("OD-79, the draft's own words in a verbless clause", () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const riceToMama = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Mama Ngozi' },
    items: [{ name: 'bag of rice', quantity: 1, unitPrice: 50_000 }],
    reportedPayment: null,
  };
  const shopGoods = {
    intent: 'RecordPurchase',
    description: 'goods for the shop',
    productMention: null,
    quantity: null,
    amount: 50_000,
  };
  it.each([
    ['a joining word of the description', fuel5k, 'No, 6k not 5k. Transport for 6k'],
    ['"of" in the item name', riceToMama, 'No, 60k not 50k. Crate of eggs 60k'],
    ["part of the customer's name", riceToMama, 'No, 60k not 50k. Mama Tunde 60k'],
    ['"the" in the description', shopGoods, 'No, 60k not 50k. Transport for 60k'],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, [])).toBe(true);
  });
  it.each([
    ["the customer's whole name", riceToMama, 'No, 60k not 50k. Mama Ngozi 60k'],
    ['the held item', riceToMama, 'No, 60k not 50k. Rice 60k'],
    ['the description', fuel5k, 'No, 6k not 5k. Fuel for generator 6k'],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, [])).toBe(false);
  });
});

/* Review of #449 at 9feb7ee: the customer's name does not make another item the draft's own (IMPORTANT,
 * failing open), and a held name of place words is still the draft's own (MINOR, failing closed). */
describe("OD-79, the customer's name beside another item", () => {
  const shelfToBola = {
    ...capsToBolaUnpaid,
    items: [{ name: 'shelf', quantity: 1, unitPrice: 50_000 }],
  };
  const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: -3 };
  it.each([
    ["the customer's name before another item", 'No, 60k not 50k. Bola wig 60k'],
    ["the customer's name after another item", 'No, 60k not 50k. Wig for Bola 60k'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
  it.each([
    ['the customer alone', capsToBolaUnpaid, 'No, 60k not 50k. Bola 60k'],
    ["the customer's possessive", capsToBolaUnpaid, "No, 60k not 50k. Bola's 60k"],
    ['the customer with a title', capsToBolaUnpaid, 'No, 60k not 50k. Mr Bola 60k'],
    ['the customer with "Aunty"', capsToBolaUnpaid, 'No, 60k not 50k. Aunty Bola 60k'],
    ['the held item for the customer', capsToBolaUnpaid, 'No, 60k not 50k. Caps for Bola 60k'],
    ['a held item named with a place word', shelfToBola, 'No, 60k not 50k. Shelf 60k'],
    ['a stock movement restated', removeCaps, 'No, 4 not 3. Stock 4'],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
});
