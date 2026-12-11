/**
 * The two open fail-closed Codex threads on #449 at e9119bf (OD-79, OWN-102(2)). Each single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot
 * fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraOnCredit = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
  reportedPayment: 0,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('the purchase on credit in a corrected head (Codex on #449 at e9119bf)', () => {
  it.each([
    'No, bought 12 ankara on credit not 10',
    'No, I bought 12 ankara on credit not 10',
    'No, bought 12 ankara on credit, not 10',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraOnCredit, [])).toBe(false);
  });
  it.each([
    'No, bought 12 lace on credit not 10',
    'No, bought 12 ankara on credit not 10 and 2 lace on credit',
    'No, bought 12 ankara on credit from Musa not 10',
    'No, bought 12 ankara on credit for diesel not 10',
    /* Independent review of the fix: a later debt is another record. */
    'No, bought 12 ankara on credit not 10, I owe 5k for diesel',
    'No, bought 12 ankara on credit not 10, still owe Musa 5k from last week',
    'No, bought 12 ankara on credit not 10. I owe Musa 5k',
    'No, bought 12 ankara on credit not 10, Musa 5k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraOnCredit, [])).toBe(true);
  });
});

describe('a denied discount to the replaced customer (Codex on #449 at e9119bf)', () => {
  it.each([
    'No, it was Ada not Bola. I never gave Bola a discount',
    'No, it was Ada not Bola. I did not give Bola a discount',
    "No, it was Ada not Bola. I didn't give Bola any discount",
    'No, it was Ada not Bola. I gave Bola no discount',
    'No, it was Ada not Bola. I gave Bola nothing',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Ada', 'Bola'])).toBe(false);
  });
  it.each([
    'No, it was Ada not Bola. I gave Bola 4k discount',
    'No, it was Ada not Bola. I gave Bola a discount',
    'No, it was Ada not Bola. I never gave Bola a discount but I gave Bola 2k',
    'No, it was Ada not Bola. I did not give Bola a discount. I gave Bola 2 caps',
    'No, it was Ada not Bola. I gave Bola no discount, I gave Bola 2k',
    /* Independent review of the fix: a payment after the denial is still read. */
    'No, it was Ada not Bola. I gave Bola nothing, she paid me 2k',
    'No, it was Ada not Bola. I never gave Bola a discount, she paid 2k',
    'No, it was Ada not Bola. I gave Bola nothing. She paid 2k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Ada', 'Bola'])).toBe(true);
  });
});
