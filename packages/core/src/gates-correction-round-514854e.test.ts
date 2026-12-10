/**
 * The open Codex threads on #449 at 514854e (OD-79, OWN-102(2)). The crash first: a customer change
 * whose name ends in a digit the ASCII guard does not see ("Ada٣") threw in the name-continuation
 * reader, so the inbound-message job failed instead of asking. Then three corrections asked about
 * although they state nothing else: a named field between a joined second figure and its correcting
 * phrase, a payment channel introduced by "using", and the held customer as a corrected receipt's
 * source.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const capsToBolaPaid = { ...capsToBola, reportedPayment: 30_000 };
const capsWithFees = { ...capsToBola, discount: 3_000, deliveryFee: 5_000 };
const paymentFromBola = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 30_000,
};

describe('a name change ending in a non-ASCII digit never throws (Codex on #449 at 514854e)', () => {
  it.each([
    'No, sold 3 caps at 40k. Change customer to Ada٣',
    'No, sold 3 caps at 40k. Change customer to Ada²',
    'No, sold 3 caps at 40k. Change customer to AdaⅣ',
  ])('%s is asked about, not a crash', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('a named field in a second joined correction (Codex on #449 at 514854e)', () => {
  it.each([
    'No, discount 4k not 3k and 6k delivery fee not 5k',
    'No, discount 4k not 3k and 6k delivery not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsWithFees, [])).toBe(false);
  });
  it.each([
    'No, discount 4k not 3k and 6k rice not 5k',
    'No, discount 4k not 3k and 6k delivery fee not 5k from Ada',
  ])('other goods or a party are still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsWithFees, [])).toBe(true);
  });
});

describe('a payment channel introduced by "using" (Codex on #449 at 514854e)', () => {
  it.each(['No, Bola paid 40k using cash not 30k', 'No, Bola paid 40k using transfer not 30k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(false);
    },
  );
});

describe('the held customer as a corrected receipt source (Codex on #449 at 514854e)', () => {
  it('No, I received 50k from Bola not 30k is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, I received 50k from Bola not 30k', paymentFromBola, [
        'Bola',
      ]),
    ).toBe(false);
  });
  it('another source is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, I received 50k from Ada not 30k', paymentFromBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
});

describe('another figure after the correction is another record (independent review of #449 at aae8dad)', () => {
  it.each([
    'No, I received 50k from Bola not 30k and another 20k from Bola',
    'No, I received 50k from Bola not 30k and another 20k from Bola yesterday',
    'No, I received 50k not 30k and another 20k from Bola',
    'No, I received 50k not 30k, plus an extra 20k from Bola',
  ])('%s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(true);
  });
  it.each([
    'No, 4 not 3 and another 20k from Bola',
    'No, she paid 40k not 30k and another 10k cash',
  ])('%s beside a sale', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(true);
  });
});
