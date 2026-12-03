/**
 * A share paid for a purpose of its own, a customer change after another record, a payment beside a
 * waiting order and a purchase's own description (OD-79, OWN-102(2)). Codex on #449 at 8510f8e.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('trailing corrections, shares with a purpose, orders and purchase descriptions (OD-79, Codex on #449 at 8510f8e)', () => {
  const transport5k = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const orderFromBola = {
    intent: 'RecordOrder',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 1_000, unitPrice: null }],
  };
  const ankaraPurchase = {
    intent: 'RecordPurchase',
    supplierMention: null,
    description: 'ankara',
    amount: 50_000,
    reportedPayment: null,
    productMention: null,
    quantity: null,
  };
  it.each([
    [
      'a share paid for another purpose',
      transport5k,
      'No, 6k not 5k. I paid the rest for diesel as well',
    ],
    [
      'a share paid for another purpose, no marker',
      transport5k,
      'No, 6k not 5k. I paid the rest for diesel',
    ],
    ['a share paid as well', transport5k, 'No, 6k not 5k. I paid the rest as well'],
    [
      'a customer change after another record',
      capsToBola,
      'Sorry, spent 40k on diesel. Change customer to Ada',
    ],
    [
      'a customer change after another record, same sentence',
      capsToBola,
      'Sorry, spent 40k on diesel, change customer to Ada',
    ],
    [
      'a payment beside a waiting order',
      orderFromBola,
      'No, 1200 caps not 1000. Bola paid 1000 cash',
    ],
    [
      'a payment beside a waiting order, no name',
      orderFromBola,
      'No, 1200 caps not 1000. She paid 50k cash',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    ['a plain customer change', capsToBola, 'No, change customer to Ada'],
    ['a plain share', transport5k, 'No, 6k not 5k. I paid the rest'],
    ['an order quantity alone', orderFromBola, 'No, 1200 caps not 1000'],
  ])('%s is one correction', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
  /* A purchase with no product is corrected by its description in a head before the first
   * correcting phrase, where its figures are still checked (Codex P2 at 8510f8e, deferred as MINOR,
   * fixed on the owner's instruction at 9ffd652). After a correcting phrase the description is not
   * the draft's own: "No, 60k not 50k. bought diesel 20k not 10k" stays another record (independent
   * review of #449 at 1228206; `gates-correction-direction.test.ts`). */
  it('a purchase corrected by its description alone is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, bought ankara for 60k not 50k', ankaraPurchase),
    ).toBe(false);
  });
});
