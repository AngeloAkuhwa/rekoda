/**
 * Codex on #449 at a372066 (OD-79, OWN-102(2)). Four findings, each failing open: a correction that
 * also states another record was read as one correction, so superseding the draft would drop the
 * other record. Each is now asked about; the neighbouring single corrections are pinned beside them
 * so the fix cannot fail closed where it did not before.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'token', token: 'tok_customer_1' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsToBolaAde = { ...capsToBola };

describe('a punctuated corrected name beside the replaced customer paying (Codex on #449 at a372066)', () => {
  it.each([
    ['hyphenated', 'No, customer is Bola-Marie. Bola Ade paid 40k cash'],
    ['apostrophised', 'No, customer is Bola’Marie. Bola Ade paid 40k cash'],
  ])('a %s corrected name is another customer', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaAde, ['Bola Ade'])).toBe(true);
  });
  it('control: the spaced corrected name is another customer', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, customer is Bola Marie. Bola Ade paid 40k cash',
        capsToBolaAde,
        ['Bola Ade'],
      ),
    ).toBe(true);
  });
  it('the held customer named again stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, customer is Bola Ade. Bola Ade paid 40k cash',
        capsToBolaAde,
        ['Bola Ade'],
      ),
    ).toBe(false);
  });
});

describe('a progressive transfer verb after a correction (Codex on #449 at a372066)', () => {
  it.each([
    ['transferring', 'No, 6k not 5k. I was transferring 6k to Musa'],
    ['sending', 'No, 6k not 5k. I was sending 6k to Musa'],
  ])('%s to someone else is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(true);
  });
  it('control: transferred to someone else is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, 6k not 5k. I transferred 6k to Musa', transport),
    ).toBe(true);
  });
  it.each([
    ['transferring', 'No, I was transferring 6k not 5k'],
    ['paying', 'No, I was paying 6k not 5k'],
  ])('%s the expense’s own corrected figure stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(false);
  });
});

describe('an amount-first verbless record after a correction (Codex on #449 at a372066)', () => {
  it.each([
    ['6k diesel', 'No, 6k not 5k. 6k diesel'],
    ['3k diesel cash', 'No, 6k not 5k. 3k diesel cash'],
    ['₦3,000 diesel', 'No, 6k not 5k. ₦3,000 diesel'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(true);
  });
  it.each([
    ['the draft’s own description', 'No, 6k not 5k. 6k transport'],
    ['a payment channel', 'No, 6k not 5k. 6k cash'],
    ['by transfer', 'No, 6k not 5k. 6k by transfer'],
    ['a time', 'No, 6k not 5k. 6k today'],
  ])('%s after the amount stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(false);
  });
});

describe('an outgoing share stated with giving or lending (Codex on #449 at a372066)', () => {
  it.each([
    ['gave', 'No, Bola bought 4 caps not 3. Gave Musa the balance'],
    ['lent', 'No, Bola bought 4 caps not 3. Lent Musa the balance'],
    ['I gave', 'No, Bola bought 4 caps not 3. I gave Musa the rest'],
  ])('%s someone else a share is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('control: sent someone else the balance is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Sent Musa the balance',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it('a plain quantity correction stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 caps not 3', capsToBola, ['Bola']),
    ).toBe(false);
  });
});
