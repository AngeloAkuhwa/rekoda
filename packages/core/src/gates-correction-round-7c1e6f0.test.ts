/**
 * Codex on #449 at 7c1e6f0 (OD-79, OWN-102(2)). Two findings, each failing open: a correction that
 * also states another record was read as one correction, so superseding the draft would drop the
 * other record. Each is now asked about; the neighbouring single corrections are pinned beside them
 * so the fix cannot fail closed where it did not before.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'token', token: 'tok_customer_1' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const redCapsToBola = {
  ...capsToBola,
  items: [{ name: 'red caps', quantity: 3, unitPrice: 40_000 }],
};
const ankaraToBola = {
  ...capsToBola,
  items: [{ name: 'ankara', quantity: 3, unitPrice: 40_000 }],
};
const riceToBola = {
  ...capsToBola,
  items: [{ name: 'bag of rice', quantity: 3, unitPrice: 40_000 }],
};

describe('a verbless record after a correction that restates its own record (Codex on #449 at 7c1e6f0)', () => {
  it.each([
    ['diesel', 'No, sold 4 caps at 40k to Bola. Diesel 40k'],
    ['diesel with a channel', 'No, sold 4 caps at 40k to Bola. Diesel 5k cash'],
    ['another good', 'Sorry, sold 4 caps at 40k to Bola, shoes 20k'],
  ])('a trailing %s record is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a delivery charge', 'Sorry, sold 4 caps at 50k to Bola, delivery charge 5k'],
    ['a payment channel', 'No, sold 4 caps at 40k to Bola. 40k cash'],
    ['the draft’s own goods', 'No, sold 4 caps at 40k to Bola. Caps 40k'],
    ['a discount', 'No, sold 4 caps at 40k to Bola. Discount 2k'],
  ])('%s after the restated record stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it('control: the restated record alone stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, sold 4 caps at 40k to Bola', capsToBola, ['Bola']),
    ).toBe(false);
  });
});

describe('unrelated goods that share a qualifier with the held goods (Codex on #449 at 7c1e6f0)', () => {
  it.each([
    ['red shoes', 'No, Bola bought 4 red caps not 3. Red shoes 40k'],
    ['red shoes with a channel', 'No, Bola bought 4 red caps not 3. Red shoes 40k cash'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, redCapsToBola, ['Bola'])).toBe(true);
  });
  it('control: shoes alone is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 red caps not 3. Shoes 40k', redCapsToBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
  it.each([
    ['the held name whole', 'No, Bola bought 4 red caps not 3. Red caps 40k'],
    ['the held goods alone', 'No, Bola bought 4 red caps not 3. Caps 40k'],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, redCapsToBola, ['Bola'])).toBe(false);
  });
  it('a qualifier added to the held goods stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 ankara not 3. Ankara fabric 40k',
        ankaraToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
  it('the goods of a measured name stay one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 bags of rice not 3. Rice 40k', riceToBola, [
        'Bola',
      ]),
    ).toBe(false);
  });
});
