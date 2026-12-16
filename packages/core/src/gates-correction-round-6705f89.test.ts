/**
 * The open Codex threads on #449 at 6705f89 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const charge = { intent: 'RecordExpense', description: 'bank charge', amount: 5_000 };
const ankaraFromMusaLtd = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa (Nig) Ltd',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 50_000,
  productMention: 'ankara',
  quantity: 10,
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};

describe('a method after a compound passive purpose (Codex on #449 at 6705f89)', () => {
  it.each([
    'Sorry, 6k has been spent on fuel by transfer',
    'Sorry, 6k has been spent on fuel in cash',
    'Sorry, 6k has been spent on fuel via transfer.',
    'Sorry, 6k has been spent on fuel cash',
    'Sorry, 6k has been spent on the fuel by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'Sorry, 6k has been spent on fuel by transfer to Ada',
    'Sorry, 6k has been spent on fuel by transfer and bought rice',
    'Sorry, 6k has been spent on fuel in cash. Rent 5k',
    'Sorry, 6k has been spent on fuel by Ada',
    'Sorry, 6k has been spent on fuel in Lagos and diesel',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a passive charge corrects the expense (Codex on #449 at 6705f89)', () => {
  it.each([
    'No, I was charged 6k not 5k',
    'No, I was charged 6k, not 5k',
    'Sorry, we were charged 6k not 5k',
    'No, I got charged 6k not 5k',
    'No, they charged me 6k not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, charge)).toBe(false);
  });
  it.each([
    'No, I was charged 6k not 5k and bought rice for 3k',
    'No, I was charged 6k not 5k. Sold 3 caps for 9k',
    'No, I was charged 6k not 5k. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, charge)).toBe(true);
  });
});

describe('a punctuated supplier as the payee (Codex on #449 at 6705f89)', () => {
  it.each([
    ['No, bought 12 ankara not 10. I paid 50k to Musa (Nig) Ltd', 'Musa (Nig) Ltd'],
    ['No, bought 12 ankara not 10. Sent 50k to Musa (Nig) Ltd.', 'Musa (Nig) Ltd'],
    ['No, bought 12 ankara not 10. Transferred 50,000 to Musa Trading Ltd.', 'Musa Trading Ltd.'],
  ])('%s offers the whole name', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it.each([
    'No, bought 12 ankara not 10. I paid 50k to Musa (Nig) Ltd',
    'No, bought 12 ankara not 10. Sent 50k to Musa (Nig) Ltd.',
  ])('%s is one correction beside that supplier', (text) => {
    const offered = supplierMentionsIn(text);
    expect(offered).toContain('Musa (Nig) Ltd');
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusaLtd)).toBe(false);
  });
  it.each([
    'No, bought 12 ankara not 10. I paid 50k to Musa (Nig) Ltd and bought rice for 5k',
    'No, bought 12 ankara not 10. I paid 50k to Tunde (Nig) Ltd',
    'No, bought 12 ankara not 10. Will send 50k to Musa (Nig) Ltd',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusaLtd)).toBe(true);
  });
  it('a promise offers no punctuated payee', () => {
    expect(
      supplierMentionsIn('No, bought 12 ankara not 10. Will pay 50k to Musa (Nig) Ltd'),
    ).not.toContain('Musa (Nig) Ltd');
  });
});

describe('the payer named through a relative clause (Codex on #449 at 6705f89)', () => {
  it.each([
    'No, it was Bola who paid 50k not 40k',
    'No, Bola is the one who paid 50k not 40k',
    'No, it was Bola that paid 50k not 40k',
    'No, Bola was the one who paid 50k, not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, it was Tunde who paid 50k not 40k',
    'No, Tunde is the one who paid 50k not 40k',
    'No, it was Bola who paid 50k not 40k. Tunde paid 30k',
    'No, it was Bola who paid 50k not 40k and bought rice for 5k',
  ])('another payer or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a subjectless passive charge keeps the compound passive checks (independent review of #449 at 3d8d79c)', () => {
  it.each([
    'Sorry, 6k has been charged, also bought rice',
    'Sorry, 6k has been charged, Ada paid me',
    'Sorry, 6k has been charged, Ada paid',
    'Sorry, 6k has been charged on sms and rent',
    'Sorry, 6k has been charged to Ada',
    'Sorry, 6k have been charged to Ada',
    'Sorry, 6k has been charged, Ada owes me',
    'Sorry 6k had been charged and diesel',
    'Sorry 6k have been charged diesel',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, charge)).toBe(true);
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});
