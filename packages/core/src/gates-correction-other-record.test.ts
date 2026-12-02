/**
 * A correction that also states another record (OD-79; owner ruling OWN-102(2): a correction mixed
 * with another instruction is asked about). The replacement would show only the corrected record,
 * so the other one would be dropped without the merchant seeing it.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a correction that also states another record (OD-79)', () => {
  it.each([
    [
      'an anonymous expense with another expense of the same figure',
      'No, 6k not 5k. Paid 6k for diesel as well',
    ],
    ['a sale with another sale to a named customer', 'No, 4 not 3. Sold 4 caps at 50k to Bola'],
    ['another record after a comma', 'No, 4 not 3, sold 2 bags at 10k'],
    ['another record after an "and"', 'No, 60k not 50k and bought rice for 20k'],
    ['another record on its own line', 'No, 6k not 5k\nspent 6k on diesel'],
    ['thousands separators in both records', 'No, 50,000 not 40,000. Paid 50,000 for diesel'],
    ['another order', 'No, 4 not 3. Ordered 4 caps for 50k'],
    ['two records restated after an apology', 'Sorry, bought fuel for 6k. Paid 6k for diesel'],
    /* Independent review of #449 at af4d7b6: punctuation, case and verbs. */
    ['no space after the full stop', 'No, 4 not 3.Sold 4 caps at 50k to Bola'],
    ['no punctuation at all', 'No 4 not 3 sold 4 caps at 50k to Bola'],
    ['a dash', 'No, 4 not 3 - sold 4 caps at 50k to Bola'],
    ['a colon', 'No, 4 not 3: sold 4 caps at 50k to Bola'],
    ['an ampersand', 'No, 4 not 3 & sold 4 caps at 50k to Bola'],
    ['capitals', 'NO, 4 NOT 3 AND SOLD 4 CAPS AT 50K TO BOLA'],
    ['a capital And', 'No, 4 not 3 And sold 4 caps at 50k to Bola'],
    ['transferred', 'No, 6k not 5k. Bola transferred 6k'],
    ['sent', 'No, 6k not 5k. Ada sent 6k'],
    ['took', 'No, 4 not 3. Bola took 4 caps for 50k'],
    ['purchased', 'No, 4 not 3. Purchased 4 cartons for 50k'],
    ['gave', 'No, 6k not 5k. Gave the driver 6k'],
    ['a "not" inside the other record', 'No, 6k not 5k. Paid 6k for diesel not petrol'],
    [
      'a named party ruled out after the other record',
      'No, 4 not 3, sold 4 caps at 50k to Bola, not Ada',
    ],
    ['another record before the correction', 'Paid 6k for diesel. No, 6k not 5k'],
    ['two records restated with no punctuation', 'Sorry bought fuel for 6k paid 6k for diesel'],
    /* Codex on #449 at a90eef3: a verb before the next correcting phrase is that correction's own,
     * unless it states its own purpose or more figures than one replacement. */
    [
      'another expense for its own purpose before a second "not"',
      'No, 6k not 5k. Paid 6k for diesel, not 5k',
    ],
    [
      'another sale with its own figures before a second "not"',
      'No, 4 not 3. Sold 4 caps at 50k to Bola, not 3',
    ],
    /* Independent review of #449 at f7445d1: a purpose not written with "for", and a record earlier
     * in the correction's own sentence. */
    [
      'another expense "on" its purpose before a second "not"',
      'No, 6k not 5k. Paid 6k on diesel, not 5k',
    ],
    ['spent "on" before a second "not"', 'No, 6k not 5k. Spent 6k on diesel, not 5k'],
    ['another sale "to" a name before a second "not"', 'No, 4 not 3. Sold 4 caps to Bola, not 3'],
    [
      "another record earlier in the correction's sentence",
      'Sorry, paid 6k for diesel, the fuel was 6k not 5k',
    ],
    ["another sale earlier in the correction's sentence", 'sold 4 caps to Bola, it was 4 not 3'],
    [
      'another record between two corrections',
      'No, price 60k not 50k, bought rice for 20k, she paid 50k not 40k',
    ],
    /* Independent review of #449 at f7445d1. */
    [
      'a record before the correction in its sentence',
      'Sorry, I paid 6k for diesel and the fuel was 6k not 5k',
    ],
    ['a record before the correction after a comma', 'No, paid 6k for diesel, fuel 6k not 5k'],
    ['got', 'No, 6k not 5k. Got diesel for 6k as well'],
    ['used', 'No, 6k not 5k. Used 6k for diesel'],
    ['refunded', 'No, 6k not 5k. Refunded Ada 6k'],
    ['lent', 'No, 6k not 5k. Lent Ada 6k'],
    ['a payment to someone else', 'Sorry, bought fuel for 6k, paid the mechanic 6k'],
    ['a payment by someone else', 'Sorry, sold 3 wigs for 90k to Ada, Bola paid 90k'],
    ['a payment of its own after a correction', 'No, 6k not 5k. Paid 6k for diesel'],
    ['an added payment after a correction', 'No, 6k not 5k. Paid 6k as well'],
    [
      'another record after a leading negation and its replacement',
      'No, not 5k, she paid 6k. Paid 6k for diesel',
    ],
    [
      'a second payment after a leading negation',
      'No, not 5k, she paid 6k and paid the mechanic 6k',
    ],
    ['another party still paying', 'Sorry, sold 3 caps at 50k to Bola, Ada paid 50k cash'],
    ['used as a verb with money', 'No, 6k not 5k. Used 6k for diesel as well'],
    /* Kept asked about (Codex on #449 at b189a2a): a head with two figures may be another sale. */
    [
      'a restated sale with its price before a second "not"',
      'No, 4 not 3, sold 2 bags at 10k not 5k',
    ],
    /* Codex on #449 at a4fe7a4: a method or a balance does not hide a record after it. */
    [
      'another record after a payment by transfer',
      'Sorry, sold 3 caps at 50k, she paid 50k by transfer. Paid 6k for diesel',
    ],
    [
      'another record after a balance',
      'Sorry, sold 3 caps at 50k, she paid 50k cash, balance 100k, bought rice for 20k',
    ],
    [
      'a balance with a purpose of its own',
      'Sorry, sold 3 caps at 50k, she paid 50k, balance 100k for diesel',
    ],
    /* Independent review of #449 at d1734bc: a method word with no verb before it, and a second
     * payment after a balance. */
    ['a transfer to another party with no verb', 'No, 4 not 3, by transfer 20k to Ada for diesel'],
    ['a transfer straight after the correction', 'No, 4 not 3 by transfer 20k to Ada'],
    ['a transfer in its own sentence', 'Sorry, sold 3 wigs for 90k. With transfer 90k to Bola'],
    ['a second payment after a balance', 'No, 4 not 3. Paid 50k, balance 40k, paid 40k'],
    [
      'a second receipt after a balance',
      'Sorry, sold 3 wigs for 90k, she paid 50k, balance 40k, received 40k',
    ],
    /* Codex on #449 at 3b30f3a: "for the order" hides no record after it, and a real order is
     * still one. */
    [
      'another record after a payment for the order',
      'Sorry, sold 3 caps at 50k, she paid 50k for the order. Paid 6k for diesel',
    ],
    ['an order of its own', 'No, 4 not 3. Ada ordered 2 bags at 10k'],
    ['an order verb after "the"', 'No, 4 not 3, the customers order 5 caps at 50k'],
    /* Independent review of #449 at a8932dc: "for the order" with figures after it is no payment's
     * purpose. */
    ['figures after "for the order"', 'No, 4 not 3, waiting for the order 5 caps at 50k'],
    ['an order noun with its own items', 'No, 4 not 3. Thanks for the order 2 bags at 10k'],
    /* Codex on #449 at 6724386: neither an auxiliary nor "not fully paid" hides another record. */
    [
      'another payer before an auxiliary',
      'Sorry, sold 3 caps at 50k to Bola, Ada has paid 50k cash',
    ],
    [
      'a payment after "not fully paid"',
      'Sorry, sold 3 caps at 50k, not fully paid, I paid 6k for diesel',
    ],
    [
      'a record after the balance of a payment for the order',
      'Sorry, sold 3 caps at 50k, she paid 50k for the order, balance 100k, 2 bags at 10k',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text)).toBe(true);
  });

  it.each([
    ['a plain correction', 'No, 4 not 3'],
    ['a correction with its own verb', 'No, she paid 60k not 50k'],
    ['a correction with a thousands separator', 'No, she paid 60,000 not 50,000'],
    ['an expense correction naming its description', 'fuel was 6k not 5k'],
    ['a correction naming a buyer', 'No, it was Ada'],
    ['a clause with no figure', 'it was 60k not 50k, paid by transfer'],
    ['a payment state', 'No, 4 not 3, not paid yet'],
    ['make it', 'make it 5 wigs'],
    ['change the price to', 'No, change the price to 60k'],
    ['instead of', 'sorry, 5 wigs instead of 3'],
    ['a decimal figure', 'No, paid 2.5k not 2k'],
    ['one record restated after an apology (OWN-103(1))', 'Sorry, bought fuel for 6k cash'],
    ['a replacement and its comma-separated "not" (Codex on #449)', 'No, paid 6k, not 5k'],
    ['a sale restated with its payment', 'Sorry, sold 3 wigs for 90k, she paid 50k'],
    ['a sale restated with a transfer payment', 'Sorry, sold 2 bags for 20k, paid 20k transfer'],
    ['an expense restated with its payment', 'Sorry, bought fuel for 6k, paid 6k cash'],
    [
      'a sale restated with its payment for them',
      'Sorry, sold 3 wigs for 90k, she paid 90k for them',
    ],
    ['comma pairs with a verb', 'sorry, sold 4 wigs, not 3'],
    ['capital NOT', 'NO, SHE PAID 60K NOT 50K'],
    ['a replacement and its "and not"', 'she paid 60k and not 50k'],
    ['a replacement and its comma-separated "instead of"', 'No, sold 5, instead of 3'],
    [
      'a price and a payment corrected together (Codex on #449)',
      'No, price 60k not 50k, she paid 50k not 40k',
    ],
    ['a count and a payment corrected together', 'No, 4 not 3, she paid 50k not 40k'],
    ['a payment correction in its own sentence', 'No, 4 not 3. She paid 50k not 40k'],
    ['three fields corrected together', 'No, sold 4 not 3, price 60k not 50k, paid 50k not 40k'],
    /* Codex on #449 at f7445d1: a receipt for the sale is the sale's own. */
    ['received for the sale', 'Sorry, sold 3 caps at 50k to Bola, received 50k cash'],
    ['collected for the sale', 'Sorry, sold 3 caps at 50k, collected 50k transfer'],
    /* Independent review of #449 at f7445d1: the record's own payment after a correction (OD-76). */
    ['a payment named after a price correction', 'No, price 50k not 40k, she paid 50k'],
    ['a payment after a quantity correction', 'No, 4 not 3. I paid 50k'],
    ['a payment already made', 'No, 4 not 3, she paid 100k already'],
    ['the correction itself with its verb first', 'No, she paid 60k not 50k'],
    /* Codex on #449 at ac271a9: a payment method, and a replacement after its leading negation. */
    ['a method noun after the figure', 'No, paid 6k transfer, not 5k'],
    ['a method phrase after the figure', 'No, paid 6k in cash, not 5k'],
    ['a leading negation then its replacement', 'No, not 5k, she paid 6k'],
    ['instead of first, then its replacement', 'No, instead of 5k I paid 6k'],
    /* Codex on #449 at e307508: an item described with a verb form, and the sale's own customer paying. */
    ['used phones', 'Sorry, sold 3 used phones at 50k to Bola'],
    ['returned items resold', 'Sorry, sold 4 returned bags at 10k'],
    ['the named customer paying', 'Sorry, sold 3 caps at 50k to Bola, Bola paid 50k cash'],
    /* Codex on #449 at b189a2a. */
    ['a payment in cash for the sale', 'Sorry, sold 3 caps at 50k to Bola, she paid 50k in cash'],
    /* Codex on #449 at a4fe7a4: "by transfer" in the sale's own payment, and the balance it leaves. */
    [
      'a payment by transfer for the sale',
      'Sorry, sold 3 caps at 50k to Bola, she paid 50k by transfer',
    ],
    [
      'a payment by bank transfer for the sale',
      'Sorry, sold 3 caps at 50k, she paid 50k via bank transfer',
    ],
    ['by transfer before a correcting phrase', 'No, paid 6k by transfer, not 5k'],
    [
      "the balance the sale's own payment leaves",
      'Sorry, sold 3 caps at 50k to Bola, she paid 50k cash, balance 100k',
    ],
    ['the balance remaining', 'Sorry, sold 3 wigs for 90k, she paid 50k, remaining 40k'],
    /* Codex on #449 at 3b30f3a: "for the order" is the record's own payment, not an order verb. */
    ['a payment for the order', 'Sorry, sold 3 caps at 50k to Bola, she paid 50k for the order'],
    ['a payment for the orders', 'Sorry, sold 3 caps at 50k, she paid 50k for the orders'],
    /* Codex on #449 at 6724386: an auxiliary before the payment, and a sale not yet paid in full. */
    ['an auxiliary before the payment', 'Sorry, sold 3 caps at 50k to Bola, she has paid 50k cash'],
    ['not fully paid', 'Sorry, sold 3 caps at 50k to Bola, not fully paid, balance 50k'],
    ['not paid in full', 'Sorry, sold 3 caps at 50k to Bola, not paid in full, balance 50k'],
    ['not paid yet', 'Sorry, sold 3 caps at 50k to Bola, not paid yet'],
    /* Codex on #449 at 60ac4c1: the balance the payment for the order leaves. */
    [
      'the balance after a payment for the order',
      'Sorry, sold 3 caps at 50k to Bola, she paid 50k for the order, balance 100k',
    ],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text)).toBe(false);
  });
});

/* Codex on #449 at 48af8d5: a sale restated with the draft's own unchanged figures and one price
 * correction is that sale's correction, not another record. A figure the draft does not hold, or a
 * party between the figures, is still another record (fail closed). */
describe("a restated sale that keeps the draft's own figures (OD-79)", () => {
  const threeCapsAt40k = { items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }] };
  const threeBagsAt5k = { items: [{ name: 'bags', quantity: 3, unitPrice: 5_000 }] };
  const tenAnkara = { amount: 50_000, quantity: 10, productMention: 'ankara' };

  it.each([
    ['the price corrected inline', 'No, sold 3 caps at 50k not 40k'],
    ['the price corrected inline, with a comma', 'No, sold 3 caps at 50k, not 40k'],
    ['the price corrected with "instead of"', 'Sorry, sold 3 caps at 50k instead of 40k'],
    ['a total corrected inline', 'No, sold 3 caps for 150k not 120k'],
    ['the singular item word', 'No, sold 3 cap at 50k not 40k'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, threeCapsAt40k)).toBe(false);
  });

  it('a purchase restated with its own count is no other record', () => {
    expect(correctionCarriesAnotherRecord('No, bought 10 ankara for 60k not 50k', tenAnkara)).toBe(
      false,
    );
  });

  it.each([
    ['a count the draft does not hold', threeCapsAt40k, 'No, sold 5 caps at 50k not 40k'],
    ['a party between the figures', threeCapsAt40k, 'No, sold 3 caps to Bola at 50k not 40k'],
    [
      'another sale before a price correction',
      threeBagsAt5k,
      'No, 4 not 3, sold 2 bags at 10k not 5k',
    ],
    /* Independent review of #449 at af6baf7: another record whose figures happen to be the draft's. */
    [
      'a different item after the first correction',
      threeBagsAt5k,
      'No, 4 not 3, sold 3 shoes at 10k not 5k',
    ],
    [
      '"another" after the first correction',
      threeCapsAt40k,
      'No, 4 not 3, sold another 3 caps at 50k not 40k',
    ],
    [
      '"also" after the first correction',
      threeCapsAt40k,
      'No, 4 not 3. Also sold 3 caps at 50k not 40k',
    ],
    [
      'a party after the first correction',
      threeCapsAt40k,
      'No, 4 not 3, sold Ada 3 caps at 50k not 40k',
    ],
    [
      'the same sale stated twice',
      threeCapsAt40k,
      'Sold 3 caps at 50k not 40k and sold 3 caps at 50k not 40k',
    ],
    ['a different item restated', threeCapsAt40k, 'No, sold 3 shoes at 50k not 40k'],
    ['"also" before the restated sale', threeCapsAt40k, 'No, also sold 3 caps at 50k not 40k'],
    ['a party before the restated figures', threeCapsAt40k, 'No, sold Ada 3 caps at 50k not 40k'],
    [
      'another purchase of another product',
      tenAnkara,
      'No, 12 not 10. Also bought 10 lace for 60k not 50k',
    ],
    ['"another" purchase', tenAnkara, 'No, 12 not 10, bought another 10 for 60k not 50k'],
    [
      'a supplier before the purchase figures',
      tenAnkara,
      'No, 12 not 10, bought from Musa 10 ankara for 60k not 50k',
    ],
    [
      'another record before the restated sale',
      threeCapsAt40k,
      'Paid 6k for diesel. Sold 3 caps at 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });

  /* Independent review of #449 at 4185f07: a one-figure head is held to the same rules, so a payee
   * or a purpose before or after its figure is another record. */
  const fuel5k = {
    intent: 'RecordExpense',
    description: 'fuel for generator',
    amount: 5_000,
    category: 'utilities',
    paymentMethod: 'cash',
  };
  it.each([
    ['a payee after the verb, after a correction', 'No, 6k not 5k. Paid Musa 6k, not 5k'],
    ['a payee after "gave", after a correction', 'No, 6k not 5k. Gave Musa 6k, not 5k'],
    ['a purpose before the figure, after a correction', 'No, 6k not 5k. Paid diesel 6k, not 5k'],
    ['a purpose after the figure, after a correction', 'No, 6k not 5k. Paid 6k diesel, not 5k'],
    ['a purpose before the figure', 'No, paid diesel 6k not 5k'],
    ['a payee before the figure', 'No, paid Musa 6k not 5k'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });

  it.each([
    ['the payment restated', 'No, paid 6k not 5k'],
    ['the payment restated with its method', 'No, paid 6k cash, not 5k'],
    ['a pronoun before the figure', 'No, paid them 6k not 5k'],
    ['the expense restated by its own word', 'No, paid 6k fuel, not 5k'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });

  it.each([
    ['a name after the money figure', threeCapsAt40k, 'No, sold 3 caps at 50k Ada not 40k'],
    ['a party before a one-figure head', threeCapsAt40k, 'No, sold Ada 4 caps, not 3'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

it('"also" with a purpose after a one-figure head is another record (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  expect(correctionCarriesAnotherRecord('No, 6k not 5k, also paid 6k diesel, not 5k', fuel5k)).toBe(
    true,
  );
});

/* Codex on #449 at 4185f07: the waiting purchase restated whole, with its payment corrected. */
describe('a restated record whose payment is corrected (OD-79)', () => {
  const tenAnkaraPaid40k = {
    intent: 'RecordPurchase',
    amount: 50_000,
    reportedPayment: 40_000,
    quantity: 10,
    productMention: 'ankara',
  };
  it.each([
    [
      'the purchase restated, its payment corrected',
      'Sorry, bought 10 ankara for 50k, paid 50k not 40k',
    ],
    ['without the comma', 'No, bought 10 ankara for 50k paid 50k not 40k'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, tenAnkaraPaid40k)).toBe(false);
  });
  it.each([
    ['another product restated', 'Sorry, bought 10 lace for 50k, paid 50k not 40k'],
    ['another count restated', 'Sorry, bought 12 ankara for 50k, paid 50k not 40k'],
    ['another payer', 'Sorry, bought 10 ankara for 50k, Musa paid 50k not 40k'],
    ['"also"', 'Sorry, also bought 10 ankara for 50k, paid 50k not 40k'],
    ['in an earlier sentence', 'Bought 10 ankara for 50k. No, paid 50k not 40k'],
    [
      'a supplier in the restatement',
      'Sorry, bought 10 ankara from Musa for 50k, paid 50k not 40k',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, tenAnkaraPaid40k)).toBe(true);
  });
});

/* Independent review of #449 at 07bc563: a restatement or a head must use the draft's own verb. */
describe("a correction's verb belongs to the waiting record (OD-79)", () => {
  const tenAnkaraPaid40k = {
    intent: 'RecordPurchase',
    amount: 50_000,
    reportedPayment: 40_000,
    quantity: 10,
    productMention: 'ankara',
  };
  const threeCapsPaid40k = {
    intent: 'RecordSale',
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['a return restated', tenAnkaraPaid40k, 'Sorry, returned 10 ankara for 50k, paid 50k not 40k'],
    ['a loan', tenAnkaraPaid40k, 'Sorry, borrowed 50k, paid 50k not 40k'],
    ['money lent', tenAnkaraPaid40k, 'Sorry, lent 50k, paid 50k not 40k'],
    ['a refund', tenAnkaraPaid40k, 'Sorry, refunded 40k, paid 50k not 40k'],
    ['money received', tenAnkaraPaid40k, 'Sorry, received 40k, paid 50k not 40k'],
    ['money given', tenAnkaraPaid40k, 'Sorry, gave 40k, paid 50k not 40k'],
    [
      'a sale beside a purchase',
      tenAnkaraPaid40k,
      'Sorry, sold 10 ankara for 50k, paid 50k not 40k',
    ],
    [
      'an order beside a purchase',
      tenAnkaraPaid40k,
      'Sorry, ordered 10 ankara for 50k, paid 50k not 40k',
    ],
    ['a duplicate payment', tenAnkaraPaid40k, 'Sorry, paid 40k, paid 50k not 40k'],
    ['a purchase beside a sale', threeCapsPaid40k, 'No, bought 3 caps at 40k, paid 50k not 40k'],
    ['a sale beside an expense', fuel5k, 'Sorry, sold 5k fuel, paid 6k not 5k'],
    ['money received beside an expense', fuel5k, 'Sorry, received 5k, paid 6k not 5k'],
    ['a return as the head', tenAnkaraPaid40k, 'No, returned 10 ankara for 60k not 50k'],
    ['a return as a one-figure head', fuel5k, 'No, 6k not 5k, returned 6k, not 5k'],

    [
      'the same figures twice',
      tenAnkaraPaid40k,
      'Sorry, bought 10 ankara for 50k 10 ankara for 50k, paid 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'the purchase restated, its payment corrected',
      tenAnkaraPaid40k,
      'Sorry, bought 10 ankara for 50k, paid 50k not 40k',
    ],
    ['the purchase head', tenAnkaraPaid40k, 'No, bought 10 ankara for 60k not 50k'],
    ['the sale head', threeCapsPaid40k, 'No, sold 3 caps at 50k not 40k'],
    ['the sale payment head', threeCapsPaid40k, 'No, she paid 50k not 40k'],
    ['money received for the sale', threeCapsPaid40k, 'No, received 50k not 40k'],
    ['the expense head', fuel5k, 'No, spent 6k not 5k'],
    ['the expense payment head', fuel5k, 'No, paid them 6k not 5k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Independent review of #449 at a430bed: money coming in beside a purchase or an expense is
 * another record, wherever it stands; "paid me" is a sale's own payment. */
describe('a trailing payment belongs to the waiting record only in its own direction (OD-79)', () => {
  const tenAnkara = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const threeCaps = {
    intent: 'RecordSale',
    items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
    reportedPayment: 50_000,
  };
  it.each([
    ['money received after a purchase correction', tenAnkara, 'No, 12 not 10. Received 50k'],
    ['money collected after a purchase correction', tenAnkara, 'No, 12 not 10, collected 50k cash'],
    [
      'money received after a restated purchase',
      tenAnkara,
      'Sorry, bought 10 ankara for 50k, received 50k',
    ],
    ['money received after an expense correction', fuel5k, 'No, 6k not 5k, received 6k'],
    [
      'money paid to the merchant after an expense correction',
      fuel5k,
      'No, 6k not 5k. She paid me 6k',
    ],
    ['money received after a restated expense', fuel5k, 'Sorry, bought 5k fuel, received 5k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['a payment received for the sale', threeCaps, 'No, 4 not 3. Received 50k'],
    ['she paid me, as the sale head', threeCaps, 'No, she paid me 60k not 50k'],
    ['he paid us, as the sale head', threeCaps, 'No, he paid us 60k cash not 50k'],
    ['a payment after a purchase correction', tenAnkara, 'No, 12 not 10. I paid 50k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at a430bed: the currency word, an incoming payment's "me", and a held product name of
 * several words are the corrected record's own. */
describe("a correction head in the waiting record's own words (OD-79)", () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bolaPaid5k = {
    intent: 'RecordPayment',
    amount: 5_000,
    customer: { kind: 'mention', mention: 'Bola' },
  };
  const tenRedCaps = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'red caps',
  };
  it.each([
    ['the currency word after each figure', fuel5k, 'No, paid 6000 naira not 5000 naira'],
    ['"me" on an incoming payment', bolaPaid5k, 'No, Bola paid me 6k not 5k'],
    ['a held product name of two words', tenRedCaps, 'No, bought 10 red caps for 60k not 50k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      'a product name the draft does not hold',
      tenRedCaps,
      'No, bought 10 blue caps for 60k not 50k',
    ],
    ['a name among the product words', tenRedCaps, 'No, bought 10 red caps Ada for 60k not 50k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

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
