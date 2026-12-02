/**
 * A labelled receiver, an explicit customer change and an amount in words beside a correction
 * (OD-79, OWN-102(2)). Codex on #449 at 9c01621; the earlier cases are in
 * `gates-correction-payee.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('labelled receivers, customer changes and amounts in words (OD-79)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    [
      'the held customer as a labelled receiver',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola: received 50k not 40k',
    ],
    [
      'an explicit customer change before an expense',
      capsToBola,
      'No, change customer to Ada. Spent 40k on diesel',
    ],
    [
      'an expense whose amount is written in words',
      fuel5k,
      'No, 6k not 5k. Spent six thousand naira on diesel',
    ],
    ['a payment written in words', fuel5k, 'No, 6k not 5k. Paid five thousand for diesel'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'a labelled payer of their own payment',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola: paid 50k not 40k',
    ],
    [
      'the merchant receiving',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k',
    ],
    ['a plain customer change', capsToBola, 'No, change customer to Ada'],
    [
      'a correction in words with no other record',
      fuel5k,
      'No, fuel was six thousand not five thousand',
    ],
    ['a correction in figures', fuel5k, 'No, 6k not 5k'],
    ['a time in words', capsToBola, 'No, 50k not 40k, paid by transfer two days ago'],
    ['days in words', capsToBola, 'No, 50k not 40k. She paid ten days ago'],
    ['minutes in words', fuel5k, 'No, 6k not 5k, paid ten minutes ago'],
    ['instalments in words', fuel5k, 'No, 6k not 5k, i paid it in two installments'],
    ['parts in words', fuel5k, 'No, it was 6k, paid in two parts'],
    ['transfers in words', fuel5k, 'No, 6k not 5k. Paid with two transfers'],
    ['half now, half later', fuel5k, 'No, 6k not 5k. I paid half now, half later'],
  ])('%s is one correction', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});
