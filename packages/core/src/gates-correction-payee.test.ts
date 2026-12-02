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
