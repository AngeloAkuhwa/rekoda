/**
 * A share paid to someone else, and collecting goods as a purchase's own wording, beside a correction
 * (OD-79, OWN-102(2)). Codex on #449 at dcde349; the earlier relative-payment cases are in
 * `gates-correction-subjects.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a share paid to someone else and goods collected (OD-79)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  const bolaPaid40k = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 40_000,
  };
  const ankara = {
    intent: 'RecordPurchase',
    productMention: 'ankara',
    quantity: 10,
    amount: 50_000,
  };
  it.each([
    [
      'the held customer paying the rest to someone else',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid him the rest',
    ],
    [
      'a pronoun paying the balance to someone else',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. She paid them the balance',
    ],
    [
      'the held customer paying the rest to someone else after it',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the rest to him',
    ],
    [
      'the held customer paying the balance to a relative',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the balance to my brother',
    ],
    [
      'the held customer paying a named payee the rest',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid Ada the rest',
    ],
    [
      'another payer clearing the balance',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Ada cleared the balance',
    ],
    [
      'another payer settling the rest',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Ada settled the rest',
    ],
    [
      'a separate verbless expense after a restated one',
      fuel5k,
      'Sorry, bought fuel for 6k. Separately, fuel 6k cash',
    ],
    ['a separate expense after a plain figure', fuel5k, 'No, it was 6k. Also, diesel 6k'],
    [
      'the held customer paying the rest after a corrected payment',
      bolaPaid40k,
      'No, Bola paid 50k not 40k. Bola paid the rest',
    ],
    [
      'the held customer receiving the balance',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola received the balance',
    ],
    [
      'a pronoun receiving the rest',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. She received the rest',
    ],
    [
      'a payment after the held customer paid the rest',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the rest. Bola paid 40k cash',
    ],
    [
      'the held customer as a dash-labelled receiver of the balance',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola \u2014 received the balance',
    ],
    [
      'the held customer as a hyphen-labelled receiver of the balance',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola - received the balance',
    ],
    ['money collected beside a purchase', ankara, 'No, 60k not 50k. Collected 60k not 50k'],
    ['other goods collected beside a purchase', ankara, 'No, collected 10 lace for 60k not 50k'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'the held customer paying the rest to the merchant',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid me the rest',
    ],
    [
      'the held customer paying the rest to the merchant after it',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the rest to me',
    ],
    [
      "the held customer paying the rest into the merchant's account",
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the rest to my account',
    ],
    [
      'the held customer paying the rest by transfer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the rest by transfer',
    ],
    [
      'the held customer clearing the balance',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola cleared the balance',
    ],
    [
      'the merchant receiving the balance',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received the balance',
    ],
    ['the restated expense alone', fuel5k, 'Sorry, bought fuel for 6k'],
    ['the held goods collected', ankara, 'No, collected 10 ankara for 60k not 50k'],
    ['the held goods bought', ankara, 'No, bought 10 ankara for 60k not 50k'],
    ['the held goods collected, restated', ankara, 'Sorry, collected 10 ankara for 60k'],
  ])('%s is one correction', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});
