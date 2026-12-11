/**
 * The open Codex threads on #449 at 5edd5cc (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). All four failed closed: a single correction was asked about as
 * though it carried another record. Each is now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsToBolaLtd = {
  ...capsToBolaPaid40k,
  customer: { kind: 'mention', mention: 'Bola Ltd.' },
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

describe("a temporal adverb before the held customer's payment verb (Codex on #449 at 5edd5cc)", () => {
  it.each([
    'No, Bola recently paid 50k not 40k',
    'No, Bola finally paid 50k not 40k',
    'No, Bola later paid 50k not 40k',
    'No, Bola eventually paid 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Ada recently paid 50k not 40k',
    'No, Bola recently paid 50k not 40k. Ada finally paid 20k',
    'No, Bola finally paid 50k not 40k and rent 5k',
  ])('another payer or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe("a written old amount in the stored supplier's payment correction (Codex on #449 at 5edd5cc)", () => {
  it.each([
    'No, I paid Musa 50k not forty thousand',
    'No, I paid Musa 50k not forty thousand naira',
    'No, I paid 50k to Musa not forty thousand',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(false);
  });
  it.each([
    'No, I paid Tunde 50k not forty thousand',
    'No, I paid Musa 50k not forty thousand for rice',
    'No, I paid Musa 50k not forty thousand. Rent 5k',
  ])('another payee or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(true);
  });
});

describe('"earlier (today)" as the time of the sale\'s own payment (Codex on #449 at 5edd5cc)', () => {
  it.each([
    'No, Bola bought 4 caps not 3. She paid 40k earlier today',
    'No, Bola bought 4 caps not 3. She paid 40k earlier',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Ada paid 40k earlier today',
    'No, Bola bought 4 caps not 3. She paid 40k earlier today for rent',
    'No, Bola bought 4 caps not 3. She paid 40k earlier today. Rent 5k',
  ])('another payer, purpose or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe("the held customer's name with a full stop (Codex on #449 at 5edd5cc)", () => {
  it.each([
    'No, Bola Ltd. bought 4 caps not 3',
    'No, sold 4 caps not 3 to Bola Ltd.',
    'No, sold 4 caps to Bola Ltd. not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaLtd, ['Bola Ltd.'])).toBe(false);
  });
  it.each([
    'No, 4 not 3 to Bola Ltd. Sold 2 hats to Ada',
    'No, Bola Ltd. bought 4 caps not 3. Sold 2 hats to Ada',
    'No, Bola Ltd. bought 4 caps not 3 and rent 5k',
    'No, Ada Ltd. bought 4 caps not 3. Sold 2 hats to Bola Ltd.',
  ])('another record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaLtd, ['Bola Ltd.'])).toBe(true);
  });
});

describe('a held name with full stops and three or more words keeps a run-on record asked about (OD-79, independent review of #449 at 16064c7)', () => {
  it.each([
    ['B.O. Stores', 'No, sold 4 caps not 3 to B.O. Stores rent 5k'],
    ['B.O. Stores', 'No, 4 not 3 to B.O. Stores transport 5k'],
    ['B.O. Stores', 'no 4 not 3 to b.o. stores rent 5k'],
    ['A.B. Musa', 'No, 4 not 3 to A.B. Musa diesel 5k'],
    ['St. John Ltd.', 'No, 4 not 3 to St. John Ltd. not 3 rent 5k'],
  ] as const)('%s: %s', (name, text) => {
    const draft = { ...capsToBolaPaid40k, customer: { kind: 'mention', mention: name } };
    expect(correctionCarriesAnotherRecord(text, draft, [name])).toBe(true);
  });
});
