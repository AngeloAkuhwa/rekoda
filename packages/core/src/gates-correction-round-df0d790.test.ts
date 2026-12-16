/**
 * The open Codex threads on #449 at df0d790 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Both failed closed: a single-record correction was asked about as
 * though it carried another record. They are now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fixes cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const customers = [
  { kind: 'mention', mention: 'Bola' },
  { kind: 'token', token: 'tok_customer_1' },
] as const;
const paymentFrom = (customer: unknown) => ({ intent: 'RecordPayment', customer, amount: 40_000 });
const capsTo = (customer: unknown) => ({
  intent: 'RecordSale',
  customer,
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
});

describe('a contracted denial of the replaced amount (Codex on #449 at df0d790)', () => {
  for (const customer of customers) {
    it.each([
      "No, it wasn't 40k. Bola paid 50k",
      'No, it wasn’t 40k. Bola paid 50k',
      'No, it wasnt 40k. Bola paid 50k',
      "No, it isn't 40k, Bola paid 50k",
      'No, it was not 40k. Bola paid 50k',
    ])(`%s is one correction (${customer.kind})`, (text) => {
      expect(correctionCarriesAnotherRecord(text, paymentFrom(customer), ['Bola'])).toBe(false);
    });
    it.each([
      "No, it wasn't 40k. Bola paid 50k. Ada paid 10k",
      "No, it wasn't 40k. Bola paid 50k. Rent 5k",
      "No, it wasn't 40k. Ada paid 50k",
      "No, it wasn't 40k. Bola paid 50k and I spent 6k on fuel",
    ])(`another payment or record is still asked about: %s (${customer.kind})`, (text) => {
      expect(correctionCarriesAnotherRecord(text, paymentFrom(customer), ['Bola'])).toBe(true);
    });
  }
});

describe("the merchant as the seller of the held customer's purchase (Codex on #449 at df0d790)", () => {
  for (const customer of customers) {
    it.each([
      'No, Bola bought 4 caps from me not 3',
      'No, Bola bought 4 caps from us not 3',
      'No, Bola took 4 caps from me not 3',
      'No, Bola bought 4 caps not 3',
    ])(`%s is one correction (${customer.kind})`, (text) => {
      expect(correctionCarriesAnotherRecord(text, capsTo(customer), ['Bola'])).toBe(false);
    });
    it.each([
      'No, Bola bought 4 caps from me not 3. Rent 5k',
      'No, Bola bought 4 caps from me not 3 and Ada bought 2 hats',
      'No, Bola bought 4 caps from Tunde not 3',
      'No, Ada bought 4 caps from me not 3',
      'No, I bought 4 caps from me not 3',
      'No, Bola bought 4 hats from me not 3',
    ])(
      `another seller, buyer, item or record is still asked about: %s (${customer.kind})`,
      (text) => {
        expect(correctionCarriesAnotherRecord(text, capsTo(customer), ['Bola'])).toBe(true);
      },
    );
  }
});

/* Independent review of a345316 (MINOR, pre-existing fail-open closed for parity with "not"): a
 * contracted denial followed by "and" and another figure still carries that figure. */
describe('a contracted denial followed by another figure (independent review of #449 at a345316)', () => {
  const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
  const ankara = {
    intent: 'RecordPurchase',
    supplierMention: 'Musa',
    description: 'ankara',
    amount: 30_000,
    productMention: 'ankara',
    quantity: 10,
  };
  for (const customer of customers) {
    it.each(["No, Bola paid 50k wasn't 40k and 10k", 'No, 50k isn’t 40k & 10k'])(
      `%s is asked about beside a payment (${customer.kind})`,
      (text) => {
        expect(correctionCarriesAnotherRecord(text, paymentFrom(customer), ['Bola'])).toBe(true);
      },
    );
    it(`a sale's count followed by another is asked about (${customer.kind})`, () => {
      const text = "No, Bola bought 4 caps wasn't 3 and 6";
      expect(correctionCarriesAnotherRecord(text, capsTo(customer), ['Bola'])).toBe(true);
    });
  }
  it.each([
    ["No, fuel 6k isn't 5k and 2k", fuel],
    ["No, bought 12 ankara wasn't 10 plus 3", ankara],
  ] as const)('%s is asked about', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, [])).toBe(true);
  });
});
