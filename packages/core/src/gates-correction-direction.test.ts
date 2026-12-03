/**
 * The direction of a payment beside a record that pays money out, and verbs that state a record
 * outside the core list (OD-79, OWN-102(2)). Independent review of #449 at 5f51a5f.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('money coming in beside an expense or a purchase (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const tenAnkara40k = {
    intent: 'RecordPurchase',
    amount: 40_000,
    quantity: 10,
    productMention: 'ankara',
  };
  it.each([
    ['the customer paying', fuel5k, 'No, 6k not 5k. Customer paid 6k'],
    ['the customer having paid', fuel5k, 'No, 6k not 5k. Customer has paid 6k'],
    ['"she paid"', fuel5k, 'No, 6k not 5k. She paid 6k'],
    ['"he sent"', fuel5k, 'No, 6k not 5k. He sent 6k'],
    ['"they transferred"', fuel5k, 'No, 6k not 5k, they transferred 6k'],
    ['after a restated expense', fuel5k, 'Sorry, spent 6k on fuel, customer paid 6k'],
    ['after a verbless correction', fuel5k, 'No, fuel was 6k. She paid 6k'],
    ['beside a purchase', tenAnkara40k, 'No, 50k not 40k. She paid 50k'],
    ['"she" at a head beside an expense', fuel5k, 'No, she paid 6k not 5k'],
    ['"customer" at a head beside an expense', fuel5k, 'No, customer paid 6k not 5k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['the merchant paying', fuel5k, 'No, 6k not 5k. I paid 6k cash'],
    ['no payer', fuel5k, 'No, 6k not 5k. Paid 6k cash'],
    ['"we" at a head', fuel5k, 'No, we paid 6k not 5k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

describe('verbs outside the core list (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const caps3 = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  };
  it.each([
    ['"spending"', fuel5k, 'No, 6k not 5k. Spending 6k on diesel'],
    ['"paying"', fuel5k, 'No, 6k not 5k. Paying mechanic 6k'],
    ['"settled"', caps3, 'No, 4 not 3. Ada settled 50k'],
    ['"cleared"', caps3, 'No, 4 not 3. Ada cleared 50k'],
    ['"supplied"', caps3, 'No, 4 not 3. Musa supplied 4 caps'],
    ['"restocked"', caps3, 'No, 4 not 3. Restocked 4 caps'],
  ])('%s after a correction is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* CodeRabbit on #449 at 7441d0d: only a participle that describes an item ("3 used phones") is read
 * as part of the item after a bare count; a refund to a named person after a figure is a record. */
describe('a participle after a bare count (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it('a refund to a named payee after a figure is another record', () => {
    expect(
      correctionCarriesAnotherRecord('Sorry, bought fuel for 6000 refunded Ada 5000', fuel5k),
    ).toBe(true);
  });
  it.each([
    ['"used"', 'Sorry, bought 3 used drums for 6k'],
    ['"returned"', 'Sorry, bought 3 returned drums for 6k'],
  ])('a %s item description is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
});

/* Independent review of #449 at c21c913: an item participle with a payee and its own amount after it
 * is a record. */
describe('an item participle with a payee and an amount (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it('money returned to a named payee after a figure is another record', () => {
    expect(
      correctionCarriesAnotherRecord('Sorry, bought fuel for 6000 returned Ada 5000', fuel5k),
    ).toBe(true);
  });
  it('a returned item described is no other record', () => {
    expect(correctionCarriesAnotherRecord('Sorry, bought 3 returned drums for 6k', fuel5k)).toBe(
      false,
    );
  });
});

/* CodeRabbit on #449 at 72b6057: "supplies" is the noun in ordinary expense wording. */
describe('"supplies" as a noun (OD-79)', () => {
  const supplies5k = { intent: 'RecordExpense', description: 'office supplies', amount: 5_000 };
  it('an expense correction naming supplies is no other record', () => {
    expect(correctionCarriesAnotherRecord('No, office supplies were 6k not 5k', supplies5k)).toBe(
      false,
    );
  });
  it('a supplier supplying after a correction is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, 6k not 5k. Musa supplied 4 cartons', supplies5k),
    ).toBe(true);
  });
});

/* Codex on #449 at 806223a: "transfer" after a figure is how a payment was made only when its clause
 * gives no recipient and amount of its own, in either order. */
describe('a transfer with its own recipient and amount (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['recipient before amount', 'Sorry, bought fuel for 6000 transfer to Ada 6000'],
    ['recipient before amount, no "to"', 'Sorry, bought fuel for 6000 transfer Ada 6000'],
    ['amount before recipient', 'Sorry, bought fuel for 6000 transfer 6000 to Ada'],
    ['a comma before the amount', 'Sorry, bought fuel for 6000 transfer to Ada, 6000'],
    ['a colon before the amount', 'Sorry, bought fuel for 6000 transfer to Ada: 6000'],
    ['a dash before the amount', 'Sorry, bought fuel for 6000 transfer to Ada - 6000'],
    ['a possessive recipient', "Sorry, bought fuel for 6000 transfer to Ada's account 6000"],
    ['a hyphenated recipient', 'Sorry, bought fuel for 6000 transfer to Chukwuemeka-Obi 6000'],
    ['a four-word recipient', 'Sorry, bought fuel for 6000 transfer to Ada Obi Musa Bello 6000'],
    ['the amount on the next line', 'Sorry, bought fuel for 6000 transfer to Ada\n6000'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
  it.each([
    ['a figure paid by transfer', 'Sorry, bought fuel for 6k transfer'],
    ['paid by transfer, corrected', 'No, paid 6k by transfer not 5k'],
    ['a transfer with a correcting figure', 'No, paid 6k transfer not 5k'],
    ['a transfer to a payee with no amount', 'Sorry, bought fuel for 6000 transfer to Ada'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
});

/* Codex and CodeRabbit on #449 at 25009bf. */
describe('review of #449 at 25009bf (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const diesel50k = {
    intent: 'RecordPurchase',
    description: 'diesel',
    productMention: null,
    quantity: null,
    amount: 50_000,
  };
  const tenAnkara40k = {
    intent: 'RecordPurchase',
    amount: 40_000,
    quantity: 10,
    productMention: 'ankara',
  };
  it.each([
    [
      'a separate payment opening the correction',
      fuel5k,
      'No, fuel was 6k. Separately, I paid 6k not 5k',
    ],
    [
      'a numbered customer paying beside a purchase',
      tenAnkara40k,
      'No, 12 not 10. Customer 10 paid 40k cash',
    ],
    [
      'a transfer with a bracketed note',
      fuel5k,
      'Sorry, bought fuel for 6000 transfer to Ada (supplier) 6000',
    ],
    [
      'a transfer to a long recipient',
      fuel5k,
      "Sorry, bought fuel for 6000 transfer to the diesel supplier's new business account 6000",
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  /* Independent review of #449 at 1228206: a purchase with no product keeps no description words,
   * so a second record beside it is never removed as the draft's own (fail closed). */
  it.each([
    [
      'transport beside a described purchase',
      diesel50k,
      'Sorry, bought diesel for 60k not 50k. Also transport 4k',
    ],
    [
      'more diesel beside a described purchase',
      diesel50k,
      'No, bought diesel for 60k not 50k. Also diesel for the truck 20k',
    ],
    ['a restated head with other figures', diesel50k, 'No, 60k not 50k. bought diesel 20k not 10k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  /* Any figure after a transfer is its own amount, whatever the recipient's
   * name looks like (independent review of #449 at 1228206). */
  it.each([
    ['an ampersand', 'Sorry, bought fuel for 6000 transfer to Musa & Sons 6000'],
    ['initials', 'Sorry, bought fuel for 6000 transfer to A.B. Musa 6000'],
    ['an abbreviation', 'Sorry, bought fuel for 6000 transfer to Musa Nig. Ltd 6000'],
    ['a slash', 'Sorry, bought fuel for 6000 transfer to Ada/supplier 6000'],
    [
      'nine recipient words',
      'Sorry, bought fuel for 6000 transfer to Ada Obi Musa Bello Okafor Eze Nwosu Ike Uche 6000',
    ],
  ])('a transfer recipient with %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
  /* Below the 2,000-character limit, so the transfer matching runs (CodeRabbit on #449 at
   * 92811e4); the early return above the limit is its own test below. */
  it('a long run of spaces after a transfer recipient is read in linear time', () => {
    /* Warm the gate's patterns first: the clock measures the input, not the first call. */
    correctionCarriesAnotherRecord('No, 6k not 5k', fuel5k);
    const start = performance.now();
    expect(
      correctionCarriesAnotherRecord(
        `Sorry, bought fuel for 6000 transfer to Ada${' '.repeat(1900)}x`,
        fuel5k,
      ),
    ).toBe(false);
    expect(
      correctionCarriesAnotherRecord(
        `Sorry, bought fuel for 6000 transfer to Ada${' '.repeat(1900)}6000`,
        fuel5k,
      ),
    ).toBe(true);
    expect(performance.now() - start).toBeLessThan(100);
  });
  it('a message over the limit is asked about at once', () => {
    const text = `Sorry, bought fuel for 6000 transfer to Ada${' '.repeat(4096)}x`;
    expect(text.length).toBeGreaterThan(2_000);
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
});

/* Independent review of #449 at ad95bbc: "figure transfer" is how a record was paid only inside that
 * record's own clause; opening a clause of its own it is a transfer of its own. */
describe('a transfer opening a clause of its own (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bola50k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 50_000,
  };
  it.each([
    ['a new sentence', fuel5k, 'No, paid 6k not 5k. 3k transfer to Musa'],
    ['after "and"', fuel5k, 'No, paid 6k not 5k, and 3k transfer to Musa for rent'],
    ['after a comma', fuel5k, 'No, paid 6k not 5k, 3k transfer to Musa'],
    ['after "then"', bola50k, 'No, Bola paid 60k not 50k, then 20k transfer to Musa for rent'],
    ['a figure before "paid"', fuel5k, 'No, paid 6k not 5k. 3k paid to Musa'],
    ['a figure before "sent"', fuel5k, 'No, paid 6k not 5k, and 3k sent to Musa'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['in the record clause', fuel5k, 'Sorry, bought fuel for 6k transfer'],
    ['corrected in the record clause', fuel5k, 'No, paid 6k transfer not 5k'],
    /* Independent review of #449 at 68fc3de: the correction's own leading figure. */
    ["the correction's own figure, transfer", fuel5k, 'No, 6k transfer not 5k'],
    ["the correction's own figure, transfer, no phrase", fuel5k, 'No, 6k transfer'],
    ["the correction's own figure, paid", fuel5k, 'No, 6k paid not 5k'],
    ["the correction's own figure, paid by transfer", fuel5k, 'Sorry, 6k paid by transfer'],
    ["the correction's own figure, sent", fuel5k, 'Sorry, 6k sent'],
    ["a payment's own figure, sent by transfer", bola50k, 'No, 60k sent by transfer'],
    ['a figure with thousands, transfer', fuel5k, 'No, 6,000 transfer'],
    ['a whole message, transfer', fuel5k, '6k transfer'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at 3444bd9. */
describe('review of #449 at 3444bd9 (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bolaCaps = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const bolaCaps50k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
    reportedPayment: 50_000,
  };
  it.each([
    [
      'a numbered payer beside a sale',
      bolaCaps,
      'No, sold 3 caps at 50k not 40k, Customer 3 paid 40k cash',
    ],
    [
      'a named-only correction, then an expense',
      bolaCaps50k,
      'No, it was Ada not Bola. Spent 50k on diesel',
    ],
    [
      'a payer labelled with a colon',
      bolaCaps,
      'No, sold 3 caps at 50k not 40k. Ada: paid 40k cash',
    ],
    ['a semicolon before a transfer', fuel5k, 'No, paid 6k not 5k; 6k transfer to Musa'],
    ['a colon before a payment', fuel5k, 'No, paid 6k not 5k: 3k paid to Musa'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['a customer corrected alone', bolaCaps50k, 'No, it was Ada not Bola'],
    [
      'a price corrected for the held payer',
      bolaCaps,
      'No, sold 3 caps at 50k not 40k, Bola paid 40k cash',
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it('a long run of spaces inside a correction head is read in linear time', () => {
    /* Warm the gate's patterns first: the clock measures the input, not the first call. */
    correctionCarriesAnotherRecord('No, 6k not 5k', fuel5k);
    const start = performance.now();
    expect(
      correctionCarriesAnotherRecord(`No, sold 3 caps${' '.repeat(1900)}_ 50k not 40k`, bolaCaps),
    ).toBe(true);
    expect(
      correctionCarriesAnotherRecord(`No, sold 3 caps${' '.repeat(1900)}at 50k not 40k`, bolaCaps),
    ).toBe(false);
    expect(performance.now() - start).toBeLessThan(100);
  });
});

/* Independent review of #449 at 3444bd9: the correction's own opening figure is only the message's
 * first figure, at its start, with no other figure after it; and the opener is read in linear time. */
describe("the correction's own opening figure (OD-79)", () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['on a new line after the correction', 'No, 6k not 5k\n3k paid to Musa'],
    ['after the correction, no punctuation', 'No, 6k not 5k 3k transfer to Musa'],
    ['before the correction, a sentence', '3k paid to Musa. No, 6k not 5k'],
    ['before the correction, a line', '3k paid to Musa\nNo, 6k not 5k'],
    ['with a thousands comma after "also"', 'No, 6k not 5k. Also 3,000 paid to Musa'],
    ["before another record's figure", '3k paid, and No, paid 6k'],
  ])('a figure %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
  it('a long run of openers is read in linear time', () => {
    /* Warm the gate's patterns first: the clock measures the input, not the first call. */
    correctionCarriesAnotherRecord('No, 6k not 5k', fuel5k);
    const start = performance.now();
    expect(correctionCarriesAnotherRecord(`${'no  '.repeat(16)}x, 3k paid`, fuel5k)).toBe(true);
    /* 450 openers stay below the 2,000-character limit, so the opener matching runs. */
    expect(correctionCarriesAnotherRecord(`${'no, '.repeat(450)}x, 3k paid`, fuel5k)).toBe(true);
    expect(correctionCarriesAnotherRecord(`${'no, '.repeat(450)}6k not 5k`, fuel5k)).toBe(false);
    expect(performance.now() - start).toBeLessThan(100);
  });
});

/* Differential against 68fc3de at the fix for the review of 3444bd9. */
describe('a figure beside a correction, more shapes (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const caps = { intent: 'RecordSale', items: [{ name: 'caps', quantity: 3, unitPrice: 5000 }] };
  it.each([
    ['after a dash', fuel5k, 'No, 60k not 50k - 3,000 paid to Musa'],
    ['after "&"', fuel5k, 'No, 60k not 50k & 3,000 transfer to Musa'],
    ['after "plus"', fuel5k, 'No, 6k not 5k plus 3k paid to Musa'],
    ['before a correction head', caps, '3k transfer to Musa, No, paid 6k not 5k'],
    ['before a correction head, then', caps, '3k transfer to Musa, then No, paid 6k not 5k'],
  ])('a figure %s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at 919da72. */
describe('review of #449 at 919da72 (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bola40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const bola50kPaid = { ...bola40k, reportedPayment: 50_000 };
  it.each([
    ['a separate amount opening its clause', fuel5k, 'No, 6k not 5k. Separately 6k sent to Musa'],
    [
      'a labelled payer correcting a payment',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Ada: paid 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'a balance after a payment by transfer',
      bola50kPaid,
      'No, sold 3 caps at 50k not 40k. Bola paid 50k by transfer, balance 100k',
    ],
    [
      'the held customer labelled',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Bola: paid 50k not 40k',
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at e6eb961. */
describe('review of #449 at e6eb961 (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bola40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: -3 };
  it.each([
    [
      'a numbered payer correcting a payment',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Customer 3 paid 50k not 40k',
    ],
    ['a labelled receiver', bola40k, 'No, sold 3 caps at 50k not 40k. Ada: received 40k cash'],
    [
      'a name corrected without the old one, then an expense',
      bola40k,
      'No, it was Ada. Spent 40k on diesel',
    ],
    [
      'a balance sent by transfer',
      fuel5k,
      'Sorry, bought fuel for 6000 transfer the balance of 6000 to Ada',
    ],
    [
      'stock added without a place',
      removeCaps,
      'No, remove 4 caps from stock not 3. Then add 3 caps',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'the held customer correcting a payment',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k',
    ],
    ['a name corrected alone', bola40k, 'No, it was Ada'],
    ['a discount removed', bola40k, 'No, sold 3 caps at 50k not 40k, remove the 2k discount'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Independent review of #449 at fc6b7c9: a correcting phrase over a long run of spaces. */
describe('a correcting phrase over a long run of spaces (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it('is read in linear time', () => {
    /* Warm the gate's patterns first: the clock measures the input, not the first call. */
    correctionCarriesAnotherRecord('No, 6k not 5k', fuel5k);
    const start = performance.now();
    expect(correctionCarriesAnotherRecord(`No, 6k transfer not${' '.repeat(1900)}x`, fuel5k)).toBe(
      false,
    );
    expect(correctionCarriesAnotherRecord(`6k paid not${' '.repeat(1900)}x`, fuel5k)).toBe(false);
    expect(correctionCarriesAnotherRecord(`No, 6k transfer not${' '.repeat(1900)}5k`, fuel5k)).toBe(
      false,
    );
    expect(performance.now() - start).toBeLessThan(100);
    /* Over the limit: asked about at once. */
    expect(correctionCarriesAnotherRecord(`No, 6k transfer not${' '.repeat(16000)}x`, fuel5k)).toBe(
      true,
    );
  });
});
