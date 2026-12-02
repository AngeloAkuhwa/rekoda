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
    amountPaid: 50_000,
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
