/**
 * The payee, "then" and "also" before a head, a later passive record, and stock locations in a
 * correction (OD-79, OWN-102(2)). CodeRabbit on #449 at 77c1e6d; the earlier cases are in
 * `gates-correction-heads.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('the payee, connectors, a later passive record and stock locations (OD-79)', () => {
  const capsPaid45k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 45_000,
  };
  const tenAnkara = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 10,
    productMention: 'ankara',
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const usedThreeCaps = {
    intent: 'AdjustInventory',
    productMention: 'caps',
    quantityDelta: -3,
    reason: 'used',
  };
  it.each([
    [
      'a payment to someone else after a correction',
      capsPaid45k,
      'No, sold 3 caps at 50k not 40k, Bola paid him 45k cash',
    ],
    [
      'a payment to someone else at a head',
      capsPaid45k,
      'No, sold 3 caps at 50k not 40k, Bola paid him 50k not 45k',
    ],
    [
      'another subject before "then"',
      tenAnkara,
      'No, 12 not 10. Ada then bought 12 ankara, not 10',
    ],
    ['"also" before a later head', tenAnkara, 'No, 12 not 10. Also, I bought 12 ankara, not 10'],
    ['a later passive record', fuel5k, 'No, fuel was 6k. 6k was spent on diesel'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ["the sale's own payment", capsPaid45k, 'No, sold 3 caps at 50k not 40k, Bola paid 45k cash'],
    [
      'the sale\'s own payment to "me"',
      capsPaid45k,
      'No, sold 3 caps at 50k not 40k, Bola paid me 45k cash',
    ],
    ['"me" at a head', capsPaid45k, 'No, sold 3 caps at 50k not 40k, Bola paid me 50k not 45k'],
    ['"I then" before a later head', tenAnkara, 'No, 12 not 10. I then bought 12 ankara, not 10'],
    ['a later head without "also"', tenAnkara, 'No, 12 not 10. I bought 12 ankara, not 10'],
    ['a shelf location', usedThreeCaps, 'No, remove 4 caps from the shelf not 3'],
    ['a warehouse location', usedThreeCaps, 'No, remove 4 caps from the warehouse not 3'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at 46023f2: a waiting payment corrected by a leading clause with no correcting
 * phrase is itself the record's one payment, and a participle after a bare amount keeps its verb
 * when it carries its own amount or recipient. */
describe('a leading payment correction and a participle with its own amount (OD-79)', () => {
  const bolaPaid50k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 50_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
  const usedPhones = {
    intent: 'RecordPurchase',
    amount: 50_000,
    quantity: 3,
    productMention: 'phones',
  };
  it.each([
    [
      'a payment after a leading payment correction',
      bolaPaid50k,
      'Sorry, amount was 60k. Bola paid 50k cash',
    ],
    [
      'a refund with its own amount after an unpunctuated figure',
      fuel5k,
      'Sorry, bought fuel for 6000 refunded 6000 to Ada',
    ],
    [
      'a refund to its own recipient and amount after an unpunctuated figure',
      fuel5k,
      'Sorry, bought fuel for 6000 refunded to Ada 6000',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['a leading payment correction alone', bolaPaid50k, 'Sorry, amount was 60k'],
    ['a payment restated whole', bolaPaid50k, 'Sorry, Bola paid 60k cash'],
    ['a participle describing the item', usedPhones, 'Sorry, bought 3 used phones for 50k'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* CodeRabbit on #449 at 46023f2: a stock adjustment has no payment of its own, so a payment beside
 * its correction is another record; a kind that owns a payment keeps its allowance. */
describe('a payment beside a stock adjustment (OD-79)', () => {
  const usedThreeThousand = {
    intent: 'AdjustInventory',
    productMention: 'caps',
    quantityDelta: -3000,
    reason: 'used',
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it('a payment beside a stock correction is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, quantity was 4000. Paid 3000 cash', usedThreeThousand),
    ).toBe(true);
  });
  it("an expense's own payment after its correction is no other record", () => {
    expect(correctionCarriesAnotherRecord('No, fuel was 6k. Paid 6k cash', fuel5k)).toBe(false);
  });
});

/* Codex on #449 at 86ebafa: a payment the message calls separate or additional is never the corrected
 * record's own. */
describe('a payment called separate (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['"Separately"', 'No, 6k not 5k. Separately, I paid 6k cash'],
    ['"also"', 'No, 6k not 5k, I also paid 6k cash'],
    ['"Separately" on a line of its own', 'No, 6k not 5k\nSeparately\nI paid 6k cash'],
    ['"Separately." as a sentence of its own', 'No, 6k not 5k. Separately. I paid 6k cash'],
    ['"Also." as a sentence of its own', 'No, 6k not 5k. Also. Paid 6k cash'],
  ])('%s before the payment is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
  it.each([
    ['the payment alone', 'No, 6k not 5k. I paid 6k cash'],
    ['a sentence without a marker between', 'No, 6k not 5k. Sorry. I paid 6k cash'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
});

/* Codex on #449 at 24c82a1: a stock adjustment's own verbs follow its direction, and the held
 * customer's whole name may be any length in a restatement. */
describe("a stock adjustment's direction and a long customer name (OD-79)", () => {
  const removedThreeCaps = {
    intent: 'AdjustInventory',
    productMention: 'caps',
    quantityDelta: -3,
    reason: 'used',
  };
  const wigsBolaAhmedIge = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola Ahmed Ige' },
    items: [{ name: 'wigs', quantity: 3, unitPrice: 30_000 }],
    reportedPayment: 40_000,
  };
  it('an addition after a removal correction is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, remove 4 caps from stock not 3 pcs. Add 4 caps to stock not 3 pcs',
        removedThreeCaps,
      ),
    ).toBe(true);
  });
  it.each([
    ['a removal corrected', removedThreeCaps, 'No, remove 4 caps from stock not 3'],
    [
      'a three-word held customer restated',
      wigsBolaAhmedIge,
      'Sorry, sold 3 wigs at 30k to Bola Ahmed Ige, she paid 50k not 40k',
    ],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});
