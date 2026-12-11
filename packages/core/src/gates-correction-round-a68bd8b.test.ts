/**
 * The open Codex threads on #449 at a68bd8b (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record. Each "more after it" case keeps another record
 * asked about, and a payment by a replaced customer whose name carries an apostrophe or a hyphen is
 * still not read as the corrected sale's own payment.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelForGenerator = {
  intent: 'RecordExpense',
  description: 'fuel for generator',
  amount: 5_000,
};
const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const capsTo = (name: string) => ({
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: name },
  items: [{ name: 'caps', quantity: 3, unitPrice: 10_000 }],
  reportedPayment: { amount: 30_000 },
});

describe('an article before the corrected item (Codex on #449 at a68bd8b)', () => {
  it.each([
    'No, I bought the fuel for 6k not 5k',
    'No, I bought the fuel for generator for 6k not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelForGenerator)).toBe(false);
  });
  it.each([
    'No, I bought the diesel for 6k not 5k',
    'No, I bought the fuel for 6k not 5k, also bought rice for 2k',
  ])('another item or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelForGenerator)).toBe(true);
  });
});

describe('"using" in the record\'s own payment after a correction (Codex on #449 at a68bd8b)', () => {
  it.each([
    'No, 6k not 5k. I paid 6k using cash',
    'No, 6k not 5k. I paid 6k using transfer',
    'No, 6k not 5k. I paid 6k with cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, 6k not 5k. I paid 6k using cash for diesel',
    'No, 6k not 5k. I paid Musa 6k using cash',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe("punctuation in the replaced customer's name (Codex on #449 at a68bd8b)", () => {
  it.each([
    ["O'Neil", "No, it was Ada not O'Neil. Ada paid 30k cash"],
    ['O’Neil', 'No, it was Ada not O’Neil. Ada paid 30k cash'],
    ['Ada-Marie', 'No, it was Ada not Ada-Marie. Ada paid 30k cash'],
    ['Bola-Ann', 'No, it was Ada not Bola-Ann. Ada paid 30k cash'],
  ])('%s: %s is one correction', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo(name), [name])).toBe(false);
  });
  it.each([
    ["O'Neil", "No, it was Ada not O'Neil. O'Neil paid 30k cash"],
    ['Ada-Marie', 'No, it was Ada not Ada-Marie. Ada-Marie paid 30k cash'],
    ['O’Neil', 'No, it was Ada not O’Neil. O’Neil paid 30k cash'],
    ["O'Neil", "No, it was Ada not O'Neil. I received 30k from O'Neil"],
    ["O'Neil", "No, it was Ada not O'Neil. I gave O'Neil 4k discount"],
    ["O'Neil", "No, customer is Ada. O'Neil paid 30k cash"],
    ["O'Neil", "No, it was Ada not O'Neil. Musa paid 30k cash"],
    ["O'Neil", "No, it was Ada not O'Brien. Ada paid 30k cash"],
  ])('%s: another payer is still asked about: %s', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo(name), [name])).toBe(true);
  });
});

describe("the replaced customer's other held name paying (independent review of #449 at 79ccce3)", () => {
  const adaMarie = capsTo('Ada-Marie');
  it.each([
    'No, it was Musa not Ada-Marie. Ada paid 30k cash',
    'No, it was Musa not Ada-Marie. I received 30k from Ada',
    'No, it was Musa not Ada-Marie. I gave Ada 4k discount',
    'Musa not Ada-Marie, Ada has paid 30k',
    'No, it was Musa not Ada Marie. Ada paid 30k cash',
  ])('%s is still asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, adaMarie, ['Ada-Marie', 'Ada'])).toBe(true);
  });
  it('the corrected customer paying stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, it was Musa not Ada-Marie. Musa paid 30k cash',
        adaMarie,
        ['Ada-Marie', 'Ada'],
      ),
    ).toBe(false);
  });
});
