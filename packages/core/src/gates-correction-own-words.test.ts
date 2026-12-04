/**
 * A correction in the waiting record's own words is that record, not another (OD-79, OWN-102(2)).
 * The Codex rounds on #449 from 69d4cec on; the earlier cases are in
 * `gates-correction-other-record.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

/* Codex on #449 at 69d4cec: the waiting expense's own description may stand between the verb and
 * the corrected figure ("bought fuel for 6k" beside "fuel for generator"); a party or a purpose the
 * draft does not hold may not. */
describe("the waiting record's own description before the corrected figure (OD-79)", () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const tenRedCaps = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'red caps',
  };
  it.each([
    ['the held description and "for"', fuel5k, 'No, bought fuel for 6k not 5k'],
    ['the held description alone', fuel5k, 'No, paid fuel 6k not 5k'],
    ['the held product words and "for"', tenRedCaps, 'No, bought red caps for 60k not 50k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    ['a purpose the draft does not hold', fuel5k, 'No, bought diesel for 6k not 5k'],
    ['a payee among the held words', fuel5k, 'No, paid Musa fuel for 6k not 5k'],
    ['a party after the held words', fuel5k, 'No, bought fuel for Musa 6k not 5k'],
    ['another product', tenRedCaps, 'No, bought blue caps for 60k not 50k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at e08ad4a: a measuring unit after the figure, and a denial of the waiting record
 * ("I didn't buy 10 ankara"), are the corrected record's own. */
describe('a unit after the figure and a denial of the waiting record (OD-79)', () => {
  const tenRice = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'rice',
  };
  const tenAnkara = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
  };
  it.each([
    ['a quantity in kg', tenRice, 'No, bought 12 kg not 10 kg'],
    ['a quantity in pcs', tenRice, 'No, bought 12 pcs not 10'],
    [
      'a denial and the record restated',
      tenAnkara,
      "No, I didn't buy 10 ankara, I bought 12 ankara",
    ],
    ['"did not"', tenAnkara, 'I did not buy 10 ankara. I bought 12 ankara'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      'a denial and two records',
      tenAnkara,
      "I didn't buy 10 ankara, I bought 12 ankara and sold 3 caps",
    ],
    [
      'a denial of figures the draft does not hold',
      tenAnkara,
      "I didn't buy 8 ankara, I bought 12 ankara",
    ],
    ['a denial with another verb', tenAnkara, "I didn't sell 10 ankara, I bought 12 ankara"],
    ['a unit beside a name', tenRice, 'No, bought 12 kg Ada not 10 kg'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at b01e9ee: the waiting sale's own second line, a stock adjustment's own verb, a
 * hyphenated product name, the currency word in a restated sale's payment, and "I" before a restated
 * purchase belong to the corrected record. */
describe("the waiting record's own lines, verbs and wording (OD-79)", () => {
  const capsAndBags = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [
      { name: 'caps', quantity: 3, unitPrice: 50_000 },
      { name: 'bags', quantity: 2, unitPrice: 5_000 },
    ],
  };
  const usedThreeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: -3 };
  const tShirts = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 't-shirts', quantity: 3, unitPrice: 40_000 }],
  };
  const capsPaid = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const ankaraPaid40k = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
    reportedPayment: 40_000,
  };
  it.each([
    [
      'the sale\'s own second line after "and"',
      capsAndBags,
      'No, sold 3 caps at 50k and 2 bags at 10k not 5k to Bola',
    ],
    ["a stock adjustment's own verb", usedThreeCaps, 'No, used 4 caps not 3'],
    ['a hyphenated product name', tShirts, 'No, sold 3 t-shirts at 50k not 40k to Bola'],
    [
      "the currency word in the sale's own payment",
      capsPaid,
      'Sorry, sold 4 caps at 40k to Bola, she paid 40000 naira',
    ],
    [
      '"I" before a restated purchase',
      ankaraPaid40k,
      'Sorry, I bought 10 ankara for 50k, paid 50k not 40k',
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      'a second line the draft does not hold',
      capsAndBags,
      'No, sold 3 caps at 50k and 4 shoes at 10k not 5k to Bola',
    ],
    ['a sale beside a stock adjustment', usedThreeCaps, 'No, sold 4 caps not 3'],
    ['another hyphenated product', tShirts, 'No, sold 3 tank-tops at 50k not 40k to Bola'],
    [
      '"I" before another purchase',
      ankaraPaid40k,
      'Sorry, I bought 12 shoes for 50k, paid 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at 7930836: the payer before the corrected payment ("I paid 50k not 40k") belongs to
 * that payment's correction head, not to the restated record before it. Only the payer the draft's
 * money direction allows: the merchant on a purchase, the customer on a sale. */
describe("the payer before the waiting record's corrected payment (OD-79)", () => {
  const ankaraPaid40k = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
    reportedPayment: 40_000,
  };
  const wigsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    [
      '"I" before a purchase\'s payment',
      ankaraPaid40k,
      'Sorry, bought 10 ankara for 50k, I paid 50k not 40k',
    ],
    [
      '"we" before a purchase\'s payment',
      ankaraPaid40k,
      'Sorry, bought 10 ankara for 50k, we paid 50k not 40k',
    ],
    [
      '"she" before a sale\'s payment',
      wigsPaid40k,
      'Sorry, sold 3 wigs at 30k, she paid 50k not 40k',
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      '"she" before a purchase\'s payment',
      ankaraPaid40k,
      'Sorry, bought 10 ankara for 50k, she paid 50k not 40k',
    ],
    [
      "a name before a purchase's payment",
      ankaraPaid40k,
      'Sorry, bought 10 ankara for 50k, Musa paid 50k not 40k',
    ],
    [
      '"I" before another purchase\'s payment',
      ankaraPaid40k,
      'Sorry, bought 12 shoes for 50k, I paid 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at 9100718: the sale's own customer may be named again in a sale restated before its
 * corrected payment; a receipt with someone else as its recipient is another record. */
describe("the held customer and a receipt's recipient (OD-79)", () => {
  const wigsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  const capsPaid50k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 2, unitPrice: 50_000 }],
    reportedPayment: 50_000,
  };
  it.each([
    [
      'the held customer in a sale restated before its payment',
      wigsPaid40k,
      'Sorry, sold 3 wigs at 30k to Bola, she paid 50k not 40k',
    ],
    [
      'the merchant receiving',
      capsPaid50k,
      'Sorry, sold 3 caps at 50k to Bola, I received 50k cash',
    ],
    [
      'the merchant having collected',
      capsPaid50k,
      'Sorry, sold 3 caps at 50k to Bola, we have collected 50k cash',
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      'another customer in a sale restated before its payment',
      wigsPaid40k,
      'Sorry, sold 3 wigs at 30k to Ada, she paid 50k not 40k',
    ],
    [
      'someone else receiving',
      capsPaid50k,
      'Sorry, sold 3 caps at 50k to Bola, Ada received 50k cash',
    ],
    [
      'someone else collecting',
      capsPaid50k,
      'Sorry, sold 3 caps at 50k to Bola, Ada collected 50k',
    ],
    [
      'someone else having received',
      capsPaid50k,
      'Sorry, sold 3 caps at 50k to Bola, Ada has received 50k cash',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at 35f24f9: an auxiliary between the payer and the corrected payment ("I have paid
 * 50k not 40k") belongs to that payment's head too. */
describe("an auxiliary before the waiting record's corrected payment (OD-79)", () => {
  const ankaraPaid40k = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
    reportedPayment: 40_000,
  };
  const wigsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    ['"I have"', ankaraPaid40k, 'Sorry, bought 10 ankara for 50k, I have paid 50k not 40k'],
    ['"we already"', ankaraPaid40k, 'Sorry, bought 10 ankara for 50k, we already paid 50k not 40k'],
    ['"she has"', wigsPaid40k, 'Sorry, sold 3 wigs at 30k, she has paid 50k not 40k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      '"Musa has" beside a purchase',
      ankaraPaid40k,
      'Sorry, bought 10 ankara for 50k, Musa has paid 50k not 40k',
    ],
    [
      '"she has" beside a purchase',
      ankaraPaid40k,
      'Sorry, bought 10 ankara for 50k, she has paid 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at 995b13d: the merchant may receive a sale's corrected payment ("I received 50k not
 * 40k"), and "delivery charge" names the sale's own fee, not a charge of its own. */
describe("the merchant's receipt and the sale's delivery charge (OD-79)", () => {
  const wigsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  const capsDelivery = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
    deliveryFee: 5_000,
  };
  it.each([
    ['"I received"', wigsPaid40k, 'Sorry, sold 3 wigs at 30k to Bola, I received 50k not 40k'],
    [
      '"we have collected"',
      wigsPaid40k,
      'Sorry, sold 3 wigs at 30k to Bola, we have collected 50k not 40k',
    ],
    ['the delivery charge', capsDelivery, 'Sorry, sold 4 caps at 50k to Bola, delivery charge 5k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    ['"Ada received"', wigsPaid40k, 'Sorry, sold 3 wigs at 30k to Bola, Ada received 50k not 40k'],
    ['a charge of its own', capsDelivery, 'Sorry, sold 4 caps at 50k to Bola, charged Ada 5k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at dc533e9: the sale's own customer as the payer of its corrected payment, and a
 * denial of the waiting record before a correcting phrase, are the corrected record's own. */
describe('the held customer paying and a denial before a correction (OD-79)', () => {
  const wigsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  const tenAnkara = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
  };
  it.each([
    [
      'the held customer paying',
      wigsPaid40k,
      'Sorry, sold 3 wigs at 30k to Bola, Bola paid 50k not 40k',
    ],
    [
      'the held customer having paid',
      wigsPaid40k,
      'Sorry, sold 3 wigs at 30k to Bola, Bola has paid 50k not 40k',
    ],
    [
      'a denial before the correction',
      tenAnkara,
      "No, I didn't buy 10 ankara. I bought 12 ankara not 10",
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    ['another payer', wigsPaid40k, 'Sorry, sold 3 wigs at 30k to Bola, Ada paid 50k not 40k'],
    [
      'a denial of figures the draft does not hold',
      tenAnkara,
      "No, I didn't buy 7 ankara. I bought 12 ankara not 10",
    ],
    [
      'a record before the correction',
      tenAnkara,
      'No, I bought 5 shoes. I bought 12 ankara not 10',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* CodeRabbit on #449 at dcaab48 (three Majors, each failing open): a record verb at the start of a new
 * line, a second payment after the corrected record's own, and a head with another subject are each
 * another record. */
describe('a new line, a second payment and another subject (OD-79)', () => {
  const tenAnkara = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const wigs = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    [
      'a verb at the start of a new line',
      tenAnkara,
      'Sorry, bought 10 ankara for 60000\nOrdered 10 ankara',
    ],
    ['a second payment', fuel5k, 'No, 6k not 5k. Paid 6k cash, then paid 6k cash'],
    [
      'another subject before a later head',
      tenAnkara,
      'No, 12 not 10. Ada bought 12 ankara, not 10',
    ],
    ['another subject before the first head', tenAnkara, 'No, Ada bought 12 ankara not 10'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['an item description on the same line', tenAnkara, 'Sorry, bought 10 used ankara for 50k'],
    ['one payment after the correction', fuel5k, 'No, 6k not 5k. Paid 6k cash'],
    ['"I" before a later head', tenAnkara, 'No, 12 not 10. I bought 12 ankara, not 10'],
    ['the held customer before a later head', wigs, 'No, 4 not 3. Bola paid 50k not 40k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});
