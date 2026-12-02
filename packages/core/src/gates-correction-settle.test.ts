/**
 * A dash-labelled payer of a share, settling verbs in every form, a customer named in number words
 * and a share beside a record with no payment of its own (OD-79, OWN-102(2)). Codex on #449 at
 * ff81774; the earlier cases are in `gates-correction-direction.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a labelled payer, settling verbs, a number-word name and no own payment (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bola40k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  };
  const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: -3 };
  const fourSeasons40k = {
    intent: 'RecordPayment',
    customer: { kind: 'token', token: 'CUSTOMER_4S1' },
    amount: 40_000,
  };
  it.each([
    ['a dash-labelled customer paying the rest', fuel5k, 'No, 6k not 5k. Customer — paid the rest'],
    [
      'a dash-labelled customer paying the rest (hyphen)',
      fuel5k,
      'No, 6k not 5k. Customer - paid the rest',
    ],
    [
      'someone else clearing the balance ("clears")',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Ada clears the balance',
    ],
    [
      'someone else clearing the balance ("clear")',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Ada will clear the balance',
    ],
    [
      'someone else settling the balance ("settle")',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Ada will settle the balance',
    ],
    [
      'a customer paying the rest beside a stock adjustment',
      removeCaps,
      'No, remove 4 caps from stock not 3. Customer paid the rest',
    ],
    [
      'the merchant receiving the rest beside a stock adjustment',
      removeCaps,
      'No, remove 4 caps from stock not 3. I received the balance',
    ],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it("the held customer named in number words is the payment's own", () => {
    expect(
      correctionCarriesAnotherRecord('No, Four Seasons paid 50k not 40k', fourSeasons40k, [
        'Four Seasons',
      ]),
    ).toBe(false);
  });
  it.each([
    [
      'the held customer clearing the balance',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Bola clears the balance',
    ],
    [
      'the held customer paying the rest',
      bola40k,
      'No, sold 3 caps at 50k not 40k. Bola paid the rest',
    ],
    ['a plain stock correction', removeCaps, 'No, remove 4 caps from stock not 3'],
  ])('%s is no other record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

/* Codex on #449 at ce02569: only the merchant receives, whatever the held customer's name holds. */
describe('a receipt by a held customer named with a digit (OD-79)', () => {
  const sale = (mention: string) => ({
    intent: 'RecordSale',
    customer: { kind: 'mention', mention },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  });
  it.each(['Shop 3', 'Ada3', 'Bola'])('%s receiving money is another record', (name) => {
    expect(
      correctionCarriesAnotherRecord(
        `No, sold 3 caps at 50k not 40k. ${name} received 50k not 40k`,
        sale(name),
      ),
    ).toBe(true);
  });
  it.each(['Shop 3', 'Ada3'])("%s paying is the sale's own payment", (name) => {
    expect(
      correctionCarriesAnotherRecord(
        `No, sold 3 caps at 50k not 40k. ${name} paid 50k not 40k`,
        sale(name),
      ),
    ).toBe(false);
  });
});
