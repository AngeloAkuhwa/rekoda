/**
 * The seven open Codex threads on #449 at 663efbf and 86de42f (OD-79, OWN-102(2)). All seven failed
 * closed: a single correction was asked about as though it carried another record. Each is now one
 * correction, and the neighbouring shapes that do carry another record are pinned beside them so
 * the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: { amount: 40_000 },
};
const bolaPaid50k = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 50_000,
};
const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};
const capsAndBags = {
  intent: 'RecordSale',
  items: [
    { name: 'caps', quantity: 3, unitPrice: 5_000 },
    { name: 'bags', quantity: 2, unitPrice: 10_000 },
  ],
};
const capsOrder = {
  intent: 'RecordOrder',
  customer: { kind: 'token', token: 'tok_customer_1' },
  items: [{ name: 'caps', quantity: 3 }],
};

describe("the expense's own purpose after a comma-led method (Codex on #449 at 663efbf)", () => {
  it.each(['No, I paid 6k, cash for fuel not 5k', 'No, I paid 6k cash for fuel not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
    },
  );
  it.each([
    'No, I paid 6k, cash for rent not 5k',
    'No, I paid 6k, cash for fuel not 5k. Rent 5k',
    'No, I paid 6k, cash for fuel not 5k, bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe("a customer pronoun as the receipt's own source (Codex on #449 at 663efbf)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. I received 40k from her',
    'No, Bola bought 4 caps not 3. I received 40k from him',
    'No, Bola bought 4 caps not 3. I received 40k from Bola',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. I received 40k from Ada',
    'No, Bola bought 4 caps not 3. I received 40k from her and 10k from Ada',
    'No, Bola bought 4 caps not 3. I received 40k from her. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a bare "Paid:" label on the sale\'s own payment (Codex on #449 at 663efbf)', () => {
  it.each([
    'No, Bola bought 4 caps not 3. Paid: 40k',
    'No, Bola bought 4 caps not 3. Paid 40k',
    'No, Bola bought 4 caps not 3. Amount paid: 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Paid: 40k. Rent 5k',
    'No, Bola bought 4 caps not 3. Paid: 40k, sold 2 bags to Ada for 10k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('an amount qualifier after the stored supplier (Codex on #449 at 86de42f)', () => {
  it.each([
    'No, I paid Musa exactly 50k not 40k',
    'No, I paid Musa the full 50k not 40k',
    'No, I paid Musa 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, I paid Ade exactly 50k not 40k',
    'No, I paid Musa exactly 50k not 40k. Rent 5k',
    'No, I paid Musa the full 50k not 40k, bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe('"gave me" as the customer\'s own payment (Codex on #449 at 86de42f)', () => {
  it.each(['No, Bola gave me 60k not 50k', 'No, Bola paid me 60k not 50k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, bolaPaid50k, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, Ada gave me 60k not 50k',
    'No, Bola gave me 60k not 50k. Ada gave me 10k',
    'No, Bola gave me 60k not 50k. I gave Ada 10k',
    'No, Bola gave me 60k not 50k and 2 bags',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, bolaPaid50k, ['Bola'])).toBe(true);
  });
});

describe('a held line stated as unchanged (Codex on #449 at 86de42f)', () => {
  it.each([
    'No, 4 caps not 3 and 2 bags unchanged',
    'No, 4 caps not 3; 2 bags unchanged',
    'No, 4 caps not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndBags)).toBe(false);
  });
  it.each([
    'No, 4 caps not 3 and 3 bags unchanged',
    'No, 4 caps not 3 and 2 shoes unchanged',
    'No, 4 caps not 3 and 2 bags',
    'No, 4 caps not 3 and 2 bags unchanged. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndBags)).toBe(true);
  });
});

describe('the order named without a determiner (Codex on #449 at 86de42f)', () => {
  it.each([
    'No, order was for 4 caps not 3',
    'No, the order was for 4 caps not 3',
    'No, order is 4 caps not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsOrder, [])).toBe(false);
  });
  it.each([
    'No, order was for 4 caps not 3. Order 2 bags',
    'No, order was for 4 caps not 3, sold 2 bags for 10k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsOrder, [])).toBe(true);
  });
});

/* Independent review of d1e098e: three fail-opens the fixes above opened, and one MINOR. */
const fuelDraft = fuel;
describe('independent review of #449 at d1e098e', () => {
  it.each([
    [
      'a label with no space',
      'No, Bola bought 4 caps not 3. paid=40k & rent 5k',
      capsToBolaPaid40k,
    ],
    [
      'a colon with no space',
      'No, Bola bought 4 caps not 3. paid:40k & rent 5k',
      capsToBolaPaid40k,
    ],
    ['a label beside an expense', 'No, fuel 6k not 5k. Paid:6k also rent 5k', fuel],
    [
      'a labelled total beside an expense',
      'No, fuel 6k not 5k. Total paid:6k also rent 5k',
      fuelDraft,
    ],
    [
      'another person came',
      'No, 4 caps not 3. My landlord came, I received 10k from him',
      capsToBolaPaid40k,
    ],
    [
      'a supplier delivered',
      'No, 4 caps not 3. Musa delivered rice, I received 40k from him',
      capsToBolaPaid40k,
    ],
    [
      'a relative visited',
      'No, 4 caps not 3. My brother visited and I received 40k from him',
      capsToBolaPaid40k,
    ],
    [
      'another customer came',
      'No, Bola bought 4 caps not 3. Ada came, I received 40k from her',
      capsToBolaPaid40k,
    ],
    [
      'another customer first',
      'Ada came. No, Bola bought 4 caps not 3. I received 40k from her',
      capsToBolaPaid40k,
    ],
    ['an order placed', 'No, 4 caps not 3. Order was placed for 2 bags', capsOrder],
    ['an order made', 'No, 4 caps not 3. Order was made for 5 shoes', capsOrder],
    ['an order taken', 'No, 4 caps not 3. Order was taken for Ada: 2 bags for 10k', capsOrder],
    ['an order for another customer', 'No, 4 caps not 3. Ada: order is 2 bags', capsOrder],
    ['a loan', 'No, Bola gave me 60k not 50k as loan', bolaPaid50k],
    ['a gift', 'No, Bola gave me 60k not 50k as a gift', bolaPaid50k],
    ['goods given too', 'No, Bola gave me 60k not 50k, gave me a phone', bolaPaid50k],
  ])('%s is asked about', (_label, text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});

/* Re-review of a9e902f: the bare-order opener must be read in linear time, and a pronoun after a
 * clause that brings in someone else ("Bola came with ada, …") stays asked about. */
describe('re-review of #449 at a9e902f', () => {
  it('a long run of "no" before a bare order noun is read in linear time', () => {
    const text = `${'no '.repeat(30)}x order was for 4 caps not 3`;
    const started = performance.now();
    correctionCarriesAnotherRecord(text, capsOrder, []);
    expect(performance.now() - started).toBeLessThan(500);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Bola came with ada, I received 40k from her',
    'No, Bola bought 4 caps not 3. Bola brought her mum, I received 10k from her',
    'No, Bola bought 4 caps not 3. Bola came with her husband. I got 40k from him',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

/* Review of 3fb113d: someone brought in after the correcting pair, in the same clause. */
describe('review of #449 at 3fb113d', () => {
  it.each([
    'No, Bola bought 4 caps not 3 for her husband who owes me 20k. I got 20k from him',
    'No, Bola bought 4 caps not 3 her husband came. I received 40k from him',
    'No, Bola bought 4 caps not 3 before my landlord came. I received 40k from him',
    'No, Bola bought 4 caps not 3 with tunde. I got 40k from him',
    'No, Bola bought 4 caps not 3 with her friend. I got 10k from them',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});
