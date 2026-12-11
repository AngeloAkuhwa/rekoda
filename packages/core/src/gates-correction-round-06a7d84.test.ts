/**
 * The open Codex threads on #449 at fa7b6d4, 856c572 and 06a7d84 (OD-79, OWN-102(2); owner
 * instruction of 4 Dec 2026, "fix all open comments on 449"). All four failed closed: a single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot fail
 * open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const fuel5k = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
const capsToBolaPaid50k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 50_000,
};
const riceBags = {
  intent: 'RecordPurchase',
  supplierMention: null,
  description: 'bags of rice',
  amount: 60_000,
  reportedPayment: null,
  productMention: 'rice',
  quantity: 3,
};
const ankaraFromMusaNig = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa (Nig) Ltd',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};

describe('a punctuated supplier named before the payment figure (Codex on #449 at fa7b6d4 and 06a7d84)', () => {
  it.each([
    ['No, I paid Musa (Nig) Ltd 50k not 40k', 'Musa (Nig) Ltd'],
    ['No, I paid Musa (Nig) Ltd. 50k not 40k', 'Musa (Nig) Ltd.'],
    ['No, I sent Musa & Sons (Nig) Ltd ₦50,000 not 40k', 'Musa & Sons (Nig) Ltd'],
  ])('%s offers the supplier as typed', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('never offers the figure as part of the name', () => {
    expect(supplierMentionsIn('No, I paid Musa (Nig) Ltd 50k not 40k')).not.toContain(
      'Musa (Nig) Ltd 50k',
    );
  });
  it('with the stored supplier recovered, the correction is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, I paid Musa (Nig) Ltd 50k not 40k', ankaraFromMusaNig),
    ).toBe(false);
  });
  it.each([
    'No, I paid Tunde (Nig) Ltd 50k not 40k',
    'No, I paid Musa (Nig) Ltd 50k not 40k. Paid Tunde (Nig) Ltd 20k',
    'No, I paid Musa (Nig) Ltd 50k not 40k and bought rice for 3k',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusaNig)).toBe(true);
  });
});

describe('a total qualifier after the corrected figure (Codex on #449 at 856c572)', () => {
  it.each([
    'No, I paid 6k in total not 5k',
    'No, I paid 6k total not 5k',
    'No, I paid 6k altogether not 5k',
    'No, I paid a total of 6k not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
  it.each([
    'No, I paid 6k in total not 5k. Rent 5k',
    'No, I paid 6k in total not 5k and bought rice for 3k',
    'No, I paid 6k in total not 5k for rent',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
});

describe("the purchase's own description in a corrected quantity (Codex on #449 at 06a7d84)", () => {
  it.each([
    'No, bought 4 bags of rice not 3',
    'No, I bought 4 bags of rice not 3',
    'No, 4 bags of rice not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, riceBags)).toBe(false);
  });
  it.each([
    'No, bought 4 bags of rice not 3. Bought 2 bags of beans',
    'No, bought 4 bags of rice not 3 and 2 bags of beans',
    'No, bought 4 bags of rice not 3. Paid 6k for diesel',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, riceBags)).toBe(true);
  });
});

describe("a labelled receipt of the sale's own payment (Codex on #449 at 06a7d84)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. Payment received is 50k',
    'No, Bola bought 4 caps not 3. Amount received was 50k',
    'No, Bola bought 4 caps not 3. Total received: 50k',
    'No, Bola bought 4 caps not 3. Received 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid50k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Payment received is 50k from Ada',
    'No, Bola bought 4 caps not 3. Payment received is 50k. Rent 5k',
    'No, Bola bought 4 caps not 3. Payment received is 50k and sold 2 hats to Ada',
    /* A figureless record before the label is never folded into the correction (independent
     * review of #449 at 4db60df). */
    'No, Bola bought 4 caps not 3. Sold hats to Ada. Payment received is 20k',
    'No, Bola bought 4 caps not 3. Ada bought hats. Payment received is 20k',
    'No, Bola bought 4 caps not 3. Sold hats to Ada, payment received is 20k',
    'No, Bola bought 4 caps not 3. Sold hats to Ada. Received: 20k',
    'No, Bola bought 4 caps not 3. Ada paid. Total received: 20k',
    'No, Bola bought 4 caps not 3. Transfer from Ada, amount received was 20k',
    'No, Bola bought 4 caps not 3. Hats sold, payment received is 20k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid50k, ['Bola'])).toBe(true);
  });
});

const capsToBola40k = { ...capsToBolaPaid50k, reportedPayment: 40_000 };

describe('a partitive count of the held goods (Codex on #449 at 4db60df)', () => {
  it.each([
    'No, I sold Bola 4 of the caps not 3',
    'No, I sold 4 of the caps not 3',
    'No, sold 4 of the caps to Bola not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid50k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, I sold Bola 4 of the hats not 3',
    "No, I sold Bola 4 of Ada's caps not 3",
    'No, I sold Bola 4 of the caps not 3. Sold 2 hats to Ada at 10k',
    /* A partitive after the correcting pair is never read as the held goods (independent review
     * of #449 at b5d740c). */
    'No, I sold Bola 4 of the caps not 3\nAda: 2 of the caps',
    'No, I sold Bola 4 of the caps not 3. Ada: 2 of the caps',
    /* The plain forms were missed before the partitive was read (pre-existing at 06a7d84). */
    'No, I sold Bola 4 caps not 3. Ada: 2 hats',
    'No, I sold Bola 4 caps not 3\nAda: 2 caps',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid50k, ['Bola'])).toBe(true);
  });
});

describe('a credit card is a payment channel, not a loan (Codex on #449 at 4db60df)', () => {
  it.each([
    'No, Bola gave me 50k not 40k by credit card',
    'No, Bola gave me 50k not 40k by debit card',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola gave me 50k not 40k on credit',
    'No, Bola gave me 50k not 40k as a loan',
    'No, Bola gave me 50k not 40k by credit card. Ada gave me 20k on credit',
  ])('a loan or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola40k, ['Bola'])).toBe(true);
  });
});
