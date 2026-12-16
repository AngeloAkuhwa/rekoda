/**
 * The four open Codex threads on #449 at fd28d25 and 6da75fd (OD-79, OWN-102(2)). All four failed
 * closed: a single correction was asked about as though it carried another record. Each is now one
 * correction, and the neighbouring shapes that do carry another record are pinned beside them so
 * the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: { amount: 40_000 },
};
const capsToBolaDiscount = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 1, unitPrice: 40_000 }],
  discount: 2_000,
};

describe("a progressive payer of the sale's own payment (Codex on #449 at fd28d25)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. She was paying 40k cash',
    'No, 4 caps not 3. Bola was paying 40k cash',
    'No, 4 caps not 3. Bola is paying 40k cash',
    'No, 4 caps not 3. Bola paid 40k cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 caps not 3. Ada was paying 40k cash',
    'No, 4 caps not 3. Ada is paying 40k cash',
    'No, 4 caps not 3. Bola was paying 40k cash. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('"instead of" and "rather than" in a customer correction (Codex on #449 at fd28d25)', () => {
  it.each([
    'No, it was Ada not Bola. Ada paid 40k cash',
    'No, it was Ada instead of Bola. Ada paid 40k cash',
    'No, it was Ada rather than Bola. Ada paid 40k cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, it was Ada instead of Bola. Tunde paid 40k cash',
    'No, it was Ada rather than Bola. Tunde paid 40k cash',
    'No, it was Ada instead of Bola. Ada paid 40k cash. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a payment-first restatement after a comma-led method (Codex on #449 at fd28d25)', () => {
  it.each([
    'Sorry, Bola paid 40k cash. Sold 4 caps at 40k to Bola',
    'Sorry, Bola paid 40k, cash. Sold 4 caps at 40k to Bola',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'Sorry, Bola paid 40k, cash. Sold 4 caps at 40k to Ada',
    'Sorry, Bola paid 40k, cash. Sold 4 caps at 40k to Bola. Rent 5k',
    'Sorry, Bola paid 40k, cash. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a decimal figure in an additive field correction (Codex on #449 at fd28d25)', () => {
  it.each([
    'No, Bola’s price 50k not 40k. Also discount 3500 not 2k',
    'No, Bola’s price 50k not 40k. Also discount 3.5k not 2k',
    'No, for Bola price 50k not 40k. Also discount 3.5k not 2k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaDiscount, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola’s price 50k not 40k. Also rent 3.5k',
    'No, Bola’s price 50k not 40k. Also discount 3.5k not 2k. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaDiscount, ['Bola'])).toBe(true);
  });
});

describe('the replaced customer paying, progressive or after "instead of" (independent review of #449 at 49713ef)', () => {
  it.each([
    'No it was Ada not Bola. Bola was paying 40k cash',
    'No it was Ada not Bola. Bola is paying 40k',
    'No, Ada not Bola. Bola has been paying 10k',
    'No, it was Ada instead of Bola. Bola was paying 40k cash',
    'No, it was Ada instead of Bola. Bola paid 40k cash',
    'No, it was Ada rather than Bola. Bola paid 40k cash',
    'No it was Ada not Bola. Bola paid 40k cash',
  ])('%s is still asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});
