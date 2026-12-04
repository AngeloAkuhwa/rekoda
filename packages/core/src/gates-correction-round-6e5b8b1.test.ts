/**
 * Codex on #449 at 6e5b8b1 (OD-79, OWN-102(2)). Three findings failing open (a correction that also
 * states another record was read as one correction, so superseding the draft would drop the other
 * record) and one failing both ways (a restated sale's customer read without the digits of its name).
 * The neighbouring single corrections are pinned beside each.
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

describe('amount-first goods that share a qualifier with the held goods (Codex on #449 at 6e5b8b1)', () => {
  it('40k red shoes is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 red caps not 3. 40k red shoes',
        redCapsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it.each([
    ['40k red caps', 'No, Bola bought 4 red caps not 3. 40k red caps'],
    ['40k caps', 'No, Bola bought 4 red caps not 3. 40k caps'],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, redCapsToBola, ['Bola'])).toBe(false);
  });
});

describe('a verbless record before the correcting phrase (Codex on #449 at 6e5b8b1)', () => {
  it.each([
    ['diesel', 'No, diesel 40k. Bola bought 4 caps not 3'],
    ['diesel with a channel', 'Sorry, diesel 5k cash. Bola bought 4 caps not 3'],
  ])('%s before the correction is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['the draft’s own goods', 'No, caps 40k. Bola bought 4 caps not 3'],
    ['a channel', 'No, 40k cash. Bola bought 4 caps not 3'],
    ['the correction alone', 'No, Bola bought 4 caps not 3'],
  ])('%s before the correction stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});

describe('a progressive outgoing verb after a correction (Codex on #449 at 6e5b8b1)', () => {
  it.each([
    ['refunding', 'No, Bola bought 4 caps not 3. I am refunding Ada the balance'],
    ['giving', 'No, Bola bought 4 caps not 3. I am giving Musa the balance'],
    ['lending', 'No, Bola bought 4 caps not 3. I am lending Musa the rest'],
  ])('%s a share is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('control: refunded a share is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Refunded Ada the balance',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('a restated sale’s customer read with the digits of its name (Codex on #449 at 6e5b8b1)', () => {
  /* "No, sold 3 caps at 50k not 40k to Shop 3. Shop 3 paid 40k cash" beside Shop 3 is still asked
   * about (MINOR, failing closed, nothing is booked): the digit in the restated customer's name is
   * read as a figure by the figure readers, not by `restatedElsewhere`; held for the owner. */
  it('control: without the restated customer it stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k. Shop 3 paid 40k cash',
        capsToBola,
        ['Shop 3'],
      ),
    ).toBe(false);
  });
  it('Shop paying after a sale restated to Shop3 is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to Shop3. Shop paid 40k cash',
        capsToBola,
        ['Shop'],
      ),
    ).toBe(true);
  });
  it('a figure after the restated customer is no part of the name', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to Bola. Bola paid 40k cash',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
});

describe('the clause a trailing "not" corrects stays the correction’s own (CI on #449 at a5aff5e)', () => {
  const wigsToAda = {
    intent: 'RecordSale',
    customer: { kind: 'token', token: 'tok_customer_1' },
    items: [{ name: 'wig', quantity: 3, unitPrice: 50_000 }],
    reportedPayment: 100_000,
  };
  it.each([
    ['for the customer', 'No, 4 for Ada, not 3'],
    ['without the customer', 'No, 4 not 3'],
  ])('a corrected count %s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, wigsToAda, ['Ada'])).toBe(false);
  });
  it('a verbless record in a clause before it is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, diesel 40k, 4 for Ada, not 3', wigsToAda, ['Ada']),
    ).toBe(true);
  });
});
