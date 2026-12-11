/**
 * Codex on #449 at 5650fa7 (OD-79, OWN-102(2)). Failed open: another record after a named-customer
 * correction was not counted, so the correction could replace the held sale and drop it: a recipient
 * introduced by "to" on held goods ("Caps to Ada 40k"), two verbless records joined by "then", an
 * amount-first expense paid "by transfer", and the progressive "using" and "taking".
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};

describe('OD-79, Codex on #449 at 5650fa7', () => {
  it.each([
    ['held goods "to" another customer', 'No, Bola bought 4 caps not 3. Caps to Ada 40k'],
    ['verbless records joined by "then"', 'No, Bola bought 4 caps not 3. Diesel 40k then fuel 40k'],
    [
      'an amount-first expense by transfer',
      'No, Bola bought 4 caps not 3. 40k for diesel by transfer',
    ],
    ['"using"', 'No, Bola bought 4 caps not 3. I am using 40k for diesel'],
    ['"taking"', 'No, Bola bought 4 caps not 3. I am taking 4 caps from stock'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['"using" a channel', 'No, Bola bought 4 caps not 3. Paid 6k using transfer for diesel'],
    [
      '"using" a channel, commas',
      'No, Bola bought 4 caps not 3. Paid 6k, using transfer, for diesel',
    ],
    ['"taking" a channel', 'No, Bola bought 4 caps not 3. Paid 6k taking cash for diesel'],
  ])(
    'a payment %s with a purpose is another record (independent review of e9065ff)',
    (_label, text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
    },
  );
  it.each([
    ['"him"', 'No, Bola bought 4 caps not 3. Caps to him 40k'],
    ['"customer"', 'No, Bola bought 4 caps not 3. Caps to customer 40k'],
    ['"them"', 'No, Bola bought 4 caps not 3. Caps to them 40k'],
  ])(
    'control: the held goods to %s stay one correction (independent review of e9065ff)',
    (_label, text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
    },
  );
  it.each([
    ['"I am using cash"', 'No, Bola bought 4 caps not 3. I am using cash 40k for diesel'],
    ['"Using cash"', 'No, Bola bought 4 caps not 3. Using cash 6k diesel'],
    ['"using card"', 'No, Bola bought 4 caps not 3. using card 6k on fuel'],
    ['"Taking bank"', 'No, Bola bought 4 caps not 3. Taking bank 40k for rent'],
    ['"Taking cash" from another party', 'No, Bola bought 4 caps not 3. Taking cash 40k from Ada'],
  ])('a record led by %s is another record (independent review of 2672e71)', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['held goods "for" another customer', 'No, Bola bought 4 caps not 3. Caps for Ada 40k'],
    ['an amount-first expense', 'No, Bola bought 4 caps not 3. 40k for diesel'],
    ['verbless records joined by "and"', 'No, Bola bought 4 caps not 3. Diesel 40k and fuel 40k'],
  ])('control: %s is already another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a quantity-only correction', 'No, Bola bought 4 caps not 3'],
    [
      'the held customer paying by transfer',
      'No, Bola bought 4 caps not 3. Bola paid 40k by transfer',
    ],
    ['the held goods given to the held customer', 'No, Bola bought 4 caps not 3. Caps to Bola 40k'],
  ])('control: %s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
