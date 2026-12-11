/**
 * A share paid "on" a purpose of its own, a customer change joined by "and", a payer called a
 * different customer and "one" as another record's quantity (OD-79, OWN-102(2)). Codex on #449 at
 * 7440a8c.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('purposes with "on", joined customer changes, other customers and "one" (OD-79, Codex on #449 at 7440a8c)', () => {
  const transport5k = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: -3 };
  it.each([
    ['a share paid on another purpose', transport5k, 'No, 6k not 5k. I paid the rest on diesel'],
    [
      'a customer change joined to another record by "and"',
      capsToBola,
      'Sorry, spent 40k on diesel and change customer to Ada',
    ],
    [
      'a customer change joined to another record by "then"',
      capsToBola,
      'Sorry, spent 40k on diesel then change customer to Ada',
    ],
    [
      'a payment by a different customer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. A different customer paid 40k cash',
    ],
    [
      'a payment by another customer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Another customer paid 40k cash',
    ],
    [
      'a share paid by a different customer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. A different customer paid the rest',
    ],
    [
      'an order of one beside a stock correction',
      removeCaps,
      'No, remove 4 caps from stock not 3. Bola ordered one cap',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored, ['Bola'])).toBe(true);
  });
  it.each([
    ['a plain share', transport5k, 'No, 6k not 5k. I paid the rest'],
    ['a share paid on time', transport5k, 'No, 6k not 5k. I paid the rest on time'],
    ['a plain customer change', capsToBola, 'No, change customer to Ada'],
    ['the customer paying', capsToBola, 'No, sold 3 caps at 50k not 40k. Customer paid 40k cash'],
    ['the stock correction alone', removeCaps, 'No, remove 4 caps from stock not 3'],
    ['"the one" in a correction', removeCaps, 'No, remove 4 caps not 3, the one I counted'],
  ])('%s is one correction', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored, ['Bola'])).toBe(false);
  });
});
