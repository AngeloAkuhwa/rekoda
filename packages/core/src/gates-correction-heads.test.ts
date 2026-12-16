/**
 * A correction head and what follows it (OD-79, OWN-102(2)): the payment allowance carries across
 * heads, a receipt's subject is checked at a head too, and a figure before a passive verb states a
 * record. Codex on #449 at f61e3b6; the earlier cases are in `gates-correction-own-words.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a correction head, its payment and a passive record (OD-79)', () => {
  const capsPaid50k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 2, unitPrice: 50_000 }],
    reportedPayment: 50_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    [
      'a payment after a corrected payment head',
      capsPaid50k,
      'No, Bola paid 60k not 50k, then paid 50k cash',
    ],
    [
      'a payment after a corrected payment head, unnamed',
      capsPaid50k,
      'No, she paid 60k not 50k, then received 50k',
    ],
    ['the customer receiving at a head', capsPaid50k, 'No, Bola received 60k not 50k'],
    ['the customer collecting at a head', capsPaid50k, 'No, Bola collected 60k not 50k'],
    ['"she" receiving at a head', capsPaid50k, 'No, she received 60k not 50k'],
    ['a figure before a passive verb', fuel5k, 'No, 6k not 5k. 6k was spent on diesel as well.'],
    ['a figure before "were paid"', fuel5k, 'No, 6k not 5k. 3k were paid to Musa'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['the customer paying at a head', capsPaid50k, 'No, Bola paid 60k not 50k'],
    ['the merchant receiving at a head', capsPaid50k, 'No, I received 60k not 50k'],
    ['an unnamed receipt at a head', capsPaid50k, 'No, received 60k not 50k'],
    ['one payment after a price correction', capsPaid50k, 'No, price 60k not 50k, she paid 50k'],
    ['a figure correction alone', fuel5k, 'No, it was 6k not 5k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at 3cbdce6: a second corrected payment head, a stock addition or removal, and a
 * transfer opening a new line or carrying its own amount are each another record; the sale's own
 * customer paying after a correction is its payment. */
describe('a second payment head, stock verbs, transfers and the held payer (OD-79)', () => {
  const capsPaid50k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 50_000,
  };
  const capsPaid40k = { ...capsPaid50k, reportedPayment: 40_000 };
  const usedThreeCaps = {
    intent: 'AdjustInventory',
    productMention: 'caps',
    quantityDelta: -3,
    reason: 'used',
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    [
      'a second corrected payment head',
      capsPaid50k,
      'No, Bola paid 60k not 50k. Then paid 50k not 40k',
    ],
    ['a stock addition', usedThreeCaps, 'No, used 4 caps not 3. Then add 3 caps to stock'],
    ['a stock removal', usedThreeCaps, 'No, used 4 caps not 3. Then remove 3 caps from stock'],
    ['a transfer on a new line', fuel5k, 'Sorry, bought fuel for 6k\nTransfer 6k to Ada'],
    ['a transfer with its own amount', fuel5k, 'Sorry, bought fuel for 6k transfer 6k to Ada'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'the held customer paying after a correction',
      capsPaid40k,
      'No, sold 3 caps at 50k not 40k, Bola paid 40k',
    ],
    ['a transfer as the method', fuel5k, 'Sorry, bought fuel for 6k transfer'],
    ['removing the discount', capsPaid40k, 'No, remove the 2k discount'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at feaae82: a first payment stated as a record has no payment of its own to take a
 * second one, and the held customer must be named whole to be the payer. */
describe('a standalone payment and the whole customer name (OD-79)', () => {
  const bolaPaid50k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 50_000,
  };
  const capsBolaIge = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola Ige' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    ['a second standalone payment', bolaPaid50k, 'Sorry, Bola paid 60k cash. She paid 50k cash'],
    [
      'a payer sharing the surname',
      capsBolaIge,
      'No, sold 3 caps at 50k not 40k, Ada Ige paid 40k',
    ],
    ['a head payer sharing the surname', capsBolaIge, 'No, Ada Ige paid 50k not 40k'],
    [
      'a restated sale to a partial name',
      capsBolaIge,
      'Sorry, sold 3 caps at 40k to Ige, she paid 50k not 40k',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'the whole held name paying',
      capsBolaIge,
      'No, sold 3 caps at 50k not 40k, Bola Ige paid 40k',
    ],
    ['the whole held name at a head', capsBolaIge, 'No, Bola Ige paid 50k not 40k'],
    ['one standalone payment', bolaPaid50k, 'Sorry, Bola paid 60k cash'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at aeea6c2: a waiting payment has no payment of its own to take another, and money
 * the merchant pays out is never a sale's payment. */
describe("a waiting payment's allowance and the payment direction (OD-79)", () => {
  const bolaPaid50k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 50_000,
  };
  const capsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    [
      'a payment after a bare payment correction',
      bolaPaid50k,
      'No, 60k not 50k. Then she paid 50k cash',
    ],
    [
      'the merchant paying out after a sale correction',
      capsPaid40k,
      'No, sold 3 caps at 50k not 40k, I paid her 40k cash',
    ],
    ['"we sent" after a sale correction', capsPaid40k, 'No, 4 not 3, we sent 40k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['a bare payment correction', bolaPaid50k, 'No, 60k not 50k'],
    ['a corrected payment head', bolaPaid50k, 'No, Bola paid 60k not 50k'],
    [
      'the customer paying after a sale correction',
      capsPaid40k,
      'No, sold 3 caps at 50k not 40k, she paid 40k cash',
    ],
    ['the merchant receiving after a sale correction', capsPaid40k, 'No, 4 not 3, I received 40k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at a5a2c98: money the merchant pays out is never a sale's payment, at a correction
 * head too. */
describe('the payment direction at a correction head (OD-79)', () => {
  const capsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    [
      '"I paid her" at a later head',
      capsPaid40k,
      'No, sold 3 caps at 50k not 40k, I paid her 50k not 40k',
    ],
    ['"I paid" at the first head', capsPaid40k, 'No, I paid 50k not 40k'],
    ['"we sent" at the first head', capsPaid40k, 'No, we sent 50k not 40k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      '"she paid" at a later head',
      capsPaid40k,
      'No, sold 3 caps at 50k not 40k, she paid 50k not 40k',
    ],
    ['"I received" at the first head', capsPaid40k, 'No, I received 50k not 40k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at 1acad12: words between the passive auxiliary and its verb keep the figure the
 * clause's own. */
describe('a passive record with words before its verb (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['an adverb', 'No, 6k not 5k. 6k was separately spent on diesel.'],
    ['two words', 'No, 6k not 5k. 6k was also then spent on diesel.'],
  ])('%s before the passive verb is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
  it('a figure correction with no passive record is no other record', () => {
    expect(correctionCarriesAnotherRecord('No, it was 6k not 5k, paid by transfer', fuel5k)).toBe(
      false,
    );
  });
});

/* Codex on #449 at a903344: a leading negation then the replacement payment, a restated record in the
 * sentence before its corrected payment, a verbless correction beside another record, and a stock
 * location in an adjustment's head. */
describe('negation first, a sentence break, a verbless correction and a stock location (OD-79)', () => {
  const bolaPaid50k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 50_000,
  };
  const phonesPaid40k = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'phones',
    reportedPayment: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const usedThreeCaps = {
    intent: 'AdjustInventory',
    productMention: 'caps',
    quantityDelta: -3,
    reason: 'used',
  };
  it.each([
    ['the replacement payment after a leading negation', bolaPaid50k, 'No, not 50k, Bola paid 60k'],
    [
      'the restated record in the sentence before its payment',
      phonesPaid40k,
      'Sorry, bought 10 phones for 50k. Paid 50k not 40k',
    ],
    ['a stock location in the head', usedThreeCaps, 'No, remove 4 caps from stock not 3'],
    ['a verbless correction alone', fuel5k, 'No, fuel was 6k'],
    ['a whole record restated', fuel5k, 'Sorry, bought fuel for 6k cash'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    [
      'a verbless correction beside another record',
      fuel5k,
      'No, fuel was 6k. Paid 6k for diesel as well',
    ],
    [
      'a payment after a bare payment correction',
      bolaPaid50k,
      'No, 60k not 50k. Then she paid 50k cash',
    ],
    [
      'another record in the sentence before a payment',
      phonesPaid40k,
      'Sorry, bought 12 shoes for 50k. Paid 50k not 40k',
    ],
    ['another location word', usedThreeCaps, 'No, remove 4 caps from stock for Ada not 3'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* Codex on #449 at 77c1e6d: a leading verbless correction is a record its own payment may follow. */
describe('a leading verbless correction and its own payment (OD-79)', () => {
  const capsPaid40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ["the sale's own payment", capsPaid40k, 'No, price was 50k, Bola paid 40k cash'],
    ["the expense's own payment", fuel5k, 'No, fuel was 6k. Paid 6k cash'],
  ])('%s after it is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  it.each([
    ['a payment with its own purpose', fuel5k, 'No, fuel was 6k. Paid 6k for diesel'],
    ['two payments', capsPaid40k, 'No, price was 50k, Bola paid 40k cash, then paid 40k cash'],
  ])('%s after it is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
});

/* CI on #449 at 77c1e6d: in production the waiting draft's customer is a vault token, so the caller
 * passes the names this message gives that token; only those name the draft's own customer. */
describe("the draft's tokenised customer, by the names given for its token (OD-79)", () => {
  const adaPaid180k = {
    intent: 'RecordPayment',
    customer: { kind: 'token', token: 'CUSTOMER_7K2' },
    amount: 180_000,
  };
  it("the token's own name at a head is no other record", () => {
    expect(correctionCarriesAnotherRecord('no, Ada paid 150k not 180k', adaPaid180k, ['Ada'])).toBe(
      false,
    );
  });
  it.each([
    ['another name at a head', 'no, Musa paid 150k not 180k', ['Ada']],
    ['a name with no names given for the token', 'no, Ada paid 150k not 180k', []],
  ])('%s is another record', (_label, text, names) => {
    expect(correctionCarriesAnotherRecord(text, adaPaid180k, names)).toBe(true);
  });
});
