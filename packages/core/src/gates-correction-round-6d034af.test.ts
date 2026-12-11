/**
 * The open Codex threads on #449 at 6d034af (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). All three failed closed: a single correction was asked about as
 * though it carried another record. Each is now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fix cannot fail open. The fourth (Codex on #449
 * at b5980b6) is the same kind: the sale's own payment for its own goods named.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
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
const loafToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'loaf', quantity: 3, unitPrice: 1_000 }],
  reportedPayment: null,
};
const knifeToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'knife', quantity: 3, unitPrice: 2_000 }],
  reportedPayment: null,
};

describe("the held customer's own account as the source of the sale's payment (Codex on #449 at 6d034af)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. She paid 40k from her account',
    'No, Bola bought 4 caps not 3. Bola paid 40k from her account',
    'No, Bola bought 4 caps not 3. She paid 40k from her bank account',
    'No, Bola bought 4 caps not 3. She paid 40k from her account by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    /* Someone else's account, or another payer, is still asked about. */
    'No, Bola bought 4 caps not 3. She paid 40k from Ada account',
    "No, Bola bought 4 caps not 3. She paid 40k from Ada's account",
    'No, Bola bought 4 caps not 3. She paid 40k from his account',
    'No, Bola bought 4 caps not 3. Ada paid 40k from her account',
    'No, Bola bought 4 caps not 3. She paid 40k from her account. Rent 5k',
    'No, Bola bought 4 caps not 3. She paid 40k from her account and sold 2 hats to Ada',
  ])('another party or record is still asked about: %s', (text) => {
    /* Only the draft's own customer is known here: "Ada paid 40k" beside Bola's sale with Ada a known
     * customer is the PRE-EXISTING held case (docs/HANDOFF.md), unchanged by this round. */
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe("a total qualifier after the stored supplier's payment figure (Codex on #449 at 6d034af)", () => {
  it.each([
    'No, I paid Musa 50k in total not 40k',
    'No, I paid Musa 50k total not 40k',
    'No, I paid Musa 50k altogether not 40k',
    'No, I paid Musa 50k in all not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, I paid Tunde 50k in total not 40k',
    'No, I paid Musa 50k in total not 40k. Rent 5k',
    'No, I paid Musa 50k in total not 40k and bought rice for 3k',
    'No, I paid Musa 50k in total not 40k for rice',
    'No, I paid Musa 50k in total for rice not 40k',
  ])('another payee or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe('an irregular plural of the held goods (Codex on #449 at 6d034af)', () => {
  it.each([
    ['No, Bola bought 4 loaves not 3', loafToBola],
    ['No, Bola bought 4 loaf not 3', loafToBola],
    ['No, Bola bought 4 knives not 3', knifeToBola],
    ['No, I sold Bola 4 knives not 3', knifeToBola],
  ] as const)('%s is one correction', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    ['No, Bola bought 4 loaves not 3. Sold 2 knives to Ada', loafToBola],
    ['No, Bola bought 4 loaves not 3 and 2 cakes', loafToBola],
    ['No, Bola bought 4 knives not 3. Ada bought 2 forks for 3k', knifeToBola],
    ['No, Bola bought 4 wolves not 3', loafToBola],
  ] as const)('other goods or a record are still asked about: %s', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola', 'Ada'])).toBe(true);
  });
});

describe("the sale's own payment for its own goods named (Codex on #449 at b5980b6)", () => {
  const capToBolaPaid40k = {
    ...capsToBolaPaid40k,
    items: [{ name: 'cap', quantity: 3, unitPrice: 40_000 }],
  };
  it.each([
    ['No, 4 not 3. Bola paid 40k for the caps', capsToBolaPaid40k],
    ['No, 4 not 3. She paid 40k for the caps', capsToBolaPaid40k],
    ['No, 4 not 3. Bola paid 40k cash for the caps', capsToBolaPaid40k],
    ['No, 4 not 3. Bola paid 40k for those caps', capsToBolaPaid40k],
    ['No, 4 not 3. Bola paid 40k for the caps', capToBolaPaid40k],
    ['No, Bola bought 4 caps not 3. She paid 40k for the caps', capsToBolaPaid40k],
  ] as const)('%s is one correction', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 not 3. Bola paid 40k for the hats',
    'No, 4 not 3. Bola paid 40k for the caps and hats',
    'No, 4 not 3. Bola paid 40k for the caps. Rent 5k',
    'No, 4 not 3. I paid 40k for the caps',
    'No, 4 not 3. Ada paid 40k for the caps',
    "No, 4 not 3. Bola paid 40k for Ada's caps",
    'No, 4 not 3. Bola paid 40k for the caps and sold 2 hats to Ada',
  ])('another party, goods or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
  /* The held name inside a longer noun, or a payment with no payer named, may be the merchant's own
   * spending (independent review of #449 at 62153b3). */
  it.each([
    'No, 4 not 3. Paid 40k for the caps restock',
    'No, 4 not 3. Paid 40k for the caps restocking',
    'No, 4 not 3. Paid 40k for the caps restock yesterday',
    'No, 4 not 3. Paid 40k for the caps purchase',
    'No, 4 not 3. Paid 40k for the caps order',
    'No, 4 not 3. Bola paid 40k for the caps restock',
  ])('a longer noun is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
  const capsAndTransport = {
    ...capsToBolaPaid40k,
    items: [
      { name: 'caps', quantity: 3, unitPrice: 40_000 },
      { name: 'transport', quantity: 1, unitPrice: 2_000 },
    ],
  };
  it.each([
    'No, 4 not 3. Paid 2k for transport',
    'No, 4 not 3. Sent 2k for transport',
    'No, 4 not 3. Paid 40k for the caps',
  ])('with no payer named it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndTransport, ['Bola'])).toBe(true);
  });
});

describe('a purchasing verb in an expense correction (Codex on #449 at ce2ce1b)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
  it.each([
    'No, I purchased fuel for 6k not 5k',
    'No, I bought fuel for 6k not 5k',
    'No, purchased fuel for 6k not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
  it.each([
    'No, I purchased fuel for 6k not 5k. Purchased diesel for 3k',
    'No, I purchased fuel for 6k not 5k and purchased rice for 3k',
    'No, I purchased diesel for 6k not 5k',
    'No, I purchased fuel for 6k not 5k. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
});

describe('"still" before the held customer\'s payment verb (Codex on #449 at 86a3443)', () => {
  const capsToBolaPaid30k = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 30_000,
  };
  it.each([
    'No, price 50k not 40k. Bola still paid 30k',
    'No, price 50k not 40k. Bola has still paid 30k',
    'No, price 50k not 40k. She still paid 30k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid30k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, price 50k not 40k. Bola still paid 30k. Sold 2 hats to Ada',
    'No, price 50k not 40k. Bola still paid 30k and Ada paid 20k for 2 hats',
    'No, price 50k not 40k. Still sold 2 hats to Ada',
  ])('another record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid30k, ['Bola', 'Ada'])).toBe(true);
  });
  /* "Ada still paid 30k" beside Bola's sale, with Ada a known customer, reads as "Ada paid 30k",
   * which is the PRE-EXISTING held case (one correction at 86a3443 too); "still" adds no new
   * reading of its own. */
  it('"still" reads the same as the plain verb for another known customer', () => {
    for (const payer of ['Ada', 'Ada and Bola'])
      expect(
        correctionCarriesAnotherRecord(
          `No, price 50k not 40k. ${payer} still paid 30k`,
          capsToBolaPaid30k,
          ['Bola', 'Ada'],
        ),
      ).toBe(
        correctionCarriesAnotherRecord(
          `No, price 50k not 40k. ${payer} paid 30k`,
          capsToBolaPaid30k,
          ['Bola', 'Ada'],
        ),
      );
  });
});
