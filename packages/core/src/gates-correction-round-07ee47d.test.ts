/**
 * Codex on #449 at 07ee47d (OD-79, OWN-102(2)). Failed open: a stock removal worded with "took" or
 * "used" and an indefinite quantity ("Took a cap from stock") was not counted, so the named-customer
 * correction replaced the held sale and the stock removal was dropped. "a"/"an" after every stock
 * verb the gate reads now counts as one, as it already did after "remove" and "add".
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};

describe('OD-79, Codex on #449 at 07ee47d', () => {
  it.each([
    ['"took a"', 'No, Bola bought 4 caps not 3. Took a cap from stock'],
    ['"take an"', 'No, Bola bought 4 caps not 3. Take an umbrella from stock'],
    ['"used a"', 'No, Bola bought 4 caps not 3. Used a cap for display'],
    ['"use a"', 'No, Bola bought 4 caps not 3. Use a cap from stock'],
  ])('a stock removal with %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['"one" after "took"', 'No, Bola bought 4 caps not 3. Took one cap from stock'],
    ['"a" after "remove"', 'No, Bola bought 4 caps not 3. Remove a cap from stock'],
  ])('control: %s is already another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a quantity-only correction', 'No, Bola bought 4 caps not 3'],
    ['a correction with no other verb', 'No, Bola bought 4 caps not 3, it took a while'],
  ])('control: %s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
