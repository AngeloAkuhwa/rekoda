/**
 * The open Codex threads on #449 at 961cbaa (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). All six failed closed: a single correction was asked about as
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
const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};

describe('a quantity unit after the replaced figure (Codex on #449 at 961cbaa)', () => {
  it.each([
    'No, I bought 12 ankara from Musa not 10 pieces',
    'No, I bought 12 ankara from Musa not 10 pcs',
    'No, I bought 12 ankara from Musa not 10 yards',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(false);
  });
  it.each([
    'No, I bought 12 ankara from Musa not 10 pieces. Rent 5k',
    'No, I bought 12 ankara from Musa not 10 pieces and 5 lace from Tunde',
    'No, I bought 12 ankara from Tunde not 10 pieces',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(true);
  });
});

describe("the held customer's promise to pay the balance (Codex on #449 at 961cbaa)", () => {
  it.each([
    'No, Bola paid 50k not 40k. She will pay the balance tomorrow',
    'No, Bola paid 50k not 40k. Bola will pay the balance next week',
    'No, Bola paid 50k not 40k. She will pay the rest tomorrow',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 50k not 40k. She paid the balance yesterday',
    'No, Bola paid 50k not 40k. Ada will pay the balance tomorrow',
    'No, Bola paid 50k not 40k. She will pay the balance tomorrow. Rent 5k',
    'No, Bola paid 50k not 40k. She paid 20k more',
  ])('another payment or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a time before the held payer (Codex on #449 at 961cbaa)', () => {
  it.each([
    'No, yesterday Bola paid 50k not 40k',
    'No, today Bola paid 50k not 40k',
    'No, this morning Bola paid 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, yesterday Ada paid 50k not 40k',
    'No, yesterday Bola paid 50k not 40k. Ada paid 20k',
    'No, yesterday Bola paid 50k not 40k and rent 5k',
  ])('another payer or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe("a written amount in the stored supplier's unchanged payment (Codex on #449 at 961cbaa)", () => {
  it.each([
    'No, 12 not 10. I paid forty thousand to Musa',
    'No, 12 not 10. I paid forty thousand naira to Musa',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(false);
  });
  it.each([
    'No, 12 not 10. I paid forty thousand to Tunde',
    'No, 12 not 10. I paid forty thousand to Musa for rice',
    'No, 12 not 10. I paid forty thousand to Musa. Rent 5k',
  ])('another payee or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(true);
  });
});

describe("the held customer's name then a pronoun across a denied payment (Codex on #449 at 961cbaa)", () => {
  it.each(["No, Bola didn't pay 40k. She paid 50k", 'No, Bola did not pay 40k. He paid 50k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
    },
  );
  it.each([
    "No, Bola didn't pay 40k. Ada paid 50k",
    "No, Ada didn't pay 40k. She paid 50k",
    "No, Bola didn't pay 40k. She paid 50k. Rent 5k",
  ])('another payer or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('receiving the held goods as the purchase correction (Codex on #449 at 961cbaa)', () => {
  it.each(['No, I received 12 ankara not 10', 'No, I received 12 pieces of ankara not 10'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(false);
    },
  );
  it.each([
    'No, I received 12 ankara not 10. Rent 5k',
    'No, I received 50k not 40k from Bola',
    'No, I received 12 ankara not 10 and 5 lace',
    'No, I received 12 lace not 10',
  ])('another payment, item or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(true);
  });
});

describe('another payer or record the round-961cbaa readings must not take in (independent review of #449 at 3f0a381)', () => {
  it.each([
    "No, Ada and Bola didn't pay 40k. They paid 50k",
    "No, Ada and Bola didn't pay 40k. She paid 50k",
    "No, Ada & Bola didn't pay 40k. They paid 50k",
    "No, Ada, Bola didn't pay 40k. They paid 50k",
    "No, Ada or Bola didn't pay 40k. She paid 50k",
    "No, Ada with Bola didn't pay 40k. They paid 50k",
    "No, Mama Bola didn't pay 40k. She paid 50k",
    "No, Ada's friend Bola didn't pay 40k. She paid 50k",
    "No, Bola didn't pay 40k. They paid 50k",
    'No, Bola paid 50k not 40k. Will paid the balance',
    'No, Bola paid 50k not 40k. Will settled the balance',
    'No, Bola paid 50k not 40k. Shall paid the balance',
    'No, Bola paid 50k not 40k. Go paid the balance',
  ])('a joint, other or past payer is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
  it.each([
    'No, 12 not 10. I paid 40k to Musa, bought rice',
    'No, 12 not 10. I paid Musa 40k, bought rice',
    'No, 12 not 10. I paid forty thousand to Musa, bought rice',
    'No, 12 not 10. I paid Musa forty thousand, bought rice',
  ])("a figureless record after the stored supplier's payment is still asked about: %s", (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa, [])).toBe(true);
  });
});
