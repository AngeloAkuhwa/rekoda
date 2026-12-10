/**
 * The five open fail-closed Codex threads on #449 at be7468b (OD-79, OWN-102(2)). Each single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot
 * fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const unpaidCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const paymentFromBola = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 40_000,
};
const fuelCash = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
  paymentMethod: 'cash',
};
const ankara = { intent: 'RecordPurchase', productMention: 'ankara', quantity: 10, amount: 50_000 };

describe('a denied receipt beside an unpaid sale (Codex on #449 at be7468b)', () => {
  it.each([
    'No, 4 not 3. I haven’t received 40k yet',
    "No, 4 not 3. I haven't received 40k yet",
    'No, 4 not 3. I have not received 40k',
    'No, 4 not 3. I never received 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, unpaidCapsToBola, [])).toBe(false);
  });
  it.each([
    'No, 4 not 3. I received 40k from Ada',
    'No, 4 not 3. I haven’t received 40k yet. Received 5k from Ada',
    'No, 4 not 3. I haven’t received 40k yet, I received 5k from Ada',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, unpaidCapsToBola, [])).toBe(true);
  });
});

describe('the invoice a payment is for (Codex on #449 at be7468b)', () => {
  it.each([
    'No, the invoice payment from Bola was 50k not 40k',
    'No, the payment for the invoice was 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, the payment from Bola was 50k not 40k. Invoice Ada 10k',
    'No, the payment from Bola was 50k not 40k and invoice Ada 10k',
    'No, the invoice payment from Bola was 50k not 40k. Invoice Ada for 10k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(true);
  });
});

describe('a payment-method follow-up inside the correcting sentence (Codex on #449 at be7468b)', () => {
  it.each([
    'No, I spent 6k on fuel not 5k and paid in cash',
    'No, I spent 6k on fuel not 5k, paid in cash',
    'No, I spent 6k on fuel not 5k and paid by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelCash, [])).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel not 5k and paid 2k in cash for diesel',
    'No, I spent 6k on fuel not 5k and paid Musa in cash',
    'No, I spent 6k on fuel not 5k, paid 2k in cash',
    'No, I spent 6k on fuel not 5k and paid in cash for diesel',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelCash, [])).toBe(true);
  });
});

describe('a purchase field label without an article (Codex on #449 at be7468b)', () => {
  it.each([
    'No, purchase amount was 60k not 50k',
    'No, the purchase amount was 60k not 50k',
    'No, purchase price was 60k not 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(false);
  });
  it.each([
    'No, purchase amount was 60k not 50k. Purchase 2 lace for 5k',
    'No, purchase amount was 60k not 50k and purchase 2 lace',
    'Purchase 2 lace for 5k. No, 60k not 50k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(true);
  });
});

describe('two paired corrections joined by and (Codex on #449 at be7468b)', () => {
  it.each([
    'No, quantity is 12 not 10 and 60k not 50k',
    'No, quantity is 12 not 10 and amount is 60k not 50k',
    'No, quantity is 12 not 10, 60k not 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(false);
  });
  it.each([
    'No, quantity is 12 not 10 and 60k for lace',
    'No, quantity is 12 not 10 and 2 lace at 5k',
    'No, quantity is 12 not 10 and 60k',
    'No, quantity is 12 not 10 and 60k not 50k and 2 lace',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(true);
  });
});

const invoiceToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};

describe('fail-opens around the be7468b fixes (independent review of #449 at fe9816f)', () => {
  it.each([
    'No, the invoice payment from Bola was 50k not 40k. The invoice payment from Ada was 10k',
    'No, invoice payment 50k not 40k, invoice payment 10k from Ada',
    'No, 50k not 40k. My invoice to Ada is 10k',
    'No, 50k not 40k. The invoice to Ada is 10k for 2 caps',
    'No, 50k not 40k. The invoice for lace is 10k',
    'No, 50k not 40k. This invoice payment is from Ada 10k',
  ])('another invoice or payment is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola', 'Ada'])).toBe(true);
    expect(correctionCarriesAnotherRecord(text, invoiceToBola, ['Bola', 'Ada'])).toBe(true);
  });
  it.each([
    'No, 50k not 40k. Purchase amount was 5k for lace from Musa',
    'No, 50k not 40k. Purchase price is 2k each for 2 lace',
    'No, the order was 4 not 3, purchase amount was 2k for lace',
  ])('another purchase is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(true);
  });
  it.each([
    'No, quantity is 12 not 10 and 5k not 4k from Ada',
    'No, quantity is 12 not 10 and 5k not 4k to Musa',
    'No, quantity is 12 not 10 and 5k not 4k paid by Ada',
    'No, quantity is 12 not 10 and 5k not 4k for diesel',
    'No, quantity is 12 not 10 and 60k not 50k for lace',
    'No, 12 not 10 and 2 not 1 lace',
  ])('a second pair with more of its own is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(true);
  });
});
