/**
 * The open Codex threads on #449 at 163ae42 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const capsTo = (name: string) => ({
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: name },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 30_000,
});
const ankara = {
  intent: 'RecordPurchase',
  supplierMention: null,
  description: 'ankara',
  amount: 50_000,
  reportedPayment: null,
  productMention: 'ankara',
  quantity: 10,
};

describe("the replaced figure's own method or time after a purpose (Codex on #449 at 163ae42)", () => {
  it.each([
    'No, I paid 6k for fuel not 5k cash',
    'No, I paid 6k for fuel not 5k yesterday',
    'No, I paid 6k for fuel not 5k by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I paid 6k for diesel not 5k cash',
    'No, I paid 6k for fuel not 5k cash and bought rice',
    'No, I paid 6k for fuel not 5k cash, rent 2k',
    'No, I paid 6k for fuel not 5k yesterday. Ada paid 5k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe("the held customer's full name as a payer label (Codex on #449 at 163ae42)", () => {
  it.each([
    ["O'Neil", "No, 4 not 3. O'Neil: paid 30k cash"],
    ['O’Neil', 'No, 4 not 3. O’Neil: paid 30k cash'],
    ['Ada-Marie', 'No, 4 not 3. Ada-Marie: paid 30k cash'],
    ["O'Neil", "No, 4 not 3. O'Neil - paid 30k cash"],
  ])('%s: %s is one correction', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo(name), [name])).toBe(false);
  });
  it.each([
    ["O'Neil", "No, 4 not 3. O'Brien: paid 30k cash"],
    ["O'Neil", 'No, 4 not 3. Neil: paid 30k cash'],
    ['Ada-Marie', 'No, 4 not 3. Ada-Kemi: paid 30k cash'],
    ['Ada-Marie', 'No, 4 not 3. Ada: paid 30k cash'],
    ["O'Neil", "No, 4 not 3. O'Neil: paid 30k cash and bought rice for 5k"],
  ])('%s: another payer or more is still asked about: %s', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo(name), [name])).toBe(true);
  });
});

describe('a "use <field>" directive on a held purchase (Codex on #449 at 163ae42)', () => {
  it.each([
    'No, use quantity 12 not 10',
    'No, use amount 60k not 50k',
    'No, use the amount 60k not 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(false);
  });
  it.each([
    'No, use 12 ankara not 10',
    'No, use quantity 12 not 10 and bought rice for 5k',
    'No, 12 not 10. Use quantity 5 for the fence',
    'No, use quantity 12 not 10. Use quantity 5 for the fence',
    'No, use amount 60k not 50k. I used 5 lace',
  ])('anything else is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});

describe('a stray hyphen or apostrophe before another payer label (independent review of #449 at 313fdb3)', () => {
  const fuel5k = fuel;
  it.each([
    'No, 4 not 3\n-Ada: paid 30k',
    'No, 4 not 3\n-Ada: paid 30k cash',
    'No, 4 not 3 -Ada: paid 30k',
    'No, 4 not 3-Ada: paid 30k',
    'No, 4 not 3, -Ada: paid 30k cash',
    "No, 4 not 3\n'Ada: paid 30k",
    "No, 4 not 3. 'Ada: paid 30k",
    'No, 4 not 3. Ada--Kemi: paid 30k',
    'No, 4 not 3-Okafor: paid 30k',
    "No, 4 not 3-O'Brien: paid 30k",
  ])('another payer is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo('Bola'), ['Bola'])).toBe(true);
  });
  it.each(['No, 6k not 5k\n-Tunde: paid 30k', 'No, 6k not 5k. -Ada: paid 30k'])(
    'beside an expense: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
    },
  );
  it.each(['No, 12 not 10\n-Tunde: paid 30k', "No, 12 not 10. 'Ada: paid 30k"])(
    'beside a purchase: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
    },
  );
});

describe('"use" in a later clause is still a record verb (independent review of #449 at 313fdb3)', () => {
  it.each([
    'No, 12 not 10. Use quantity 5 not 4 for the fence',
    'No, 12 not 10\nUse quantity 5 not 4 for the fence',
    'No, 12 not 10. I will use quantity 5 not 4 tomorrow',
  ])('%s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
});

describe('another payer labelled with a spaced colon, a trailing mark or "owes" (independent review of #449 at d61d07f)', () => {
  it.each([
    'No, 4 not 3\nAda : paid 30k',
    'No, 4 not 3\nAda-: paid 30k',
    "No, 4 not 3\nAda': paid 30k",
  ])('beside a sale: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo('Bola'), ['Bola'])).toBe(true);
  });
  it('beside an expense: No, 6k not 5k\\nAda : paid 30k', () => {
    expect(correctionCarriesAnotherRecord('No, 6k not 5k\nAda : paid 30k', fuel)).toBe(true);
  });
  it.each([
    'No, 12 not 10. Tunde : sent 20k',
    'No, 12 not 10\nAda: owes 5k',
    'No, 12 not 10\nTunde - owes 5k',
  ])('beside a purchase: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara)).toBe(true);
  });
  it.each(['No, 4 not 3\nBola : paid 30k cash'])(
    "the held customer is still the record's own: %s",
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsTo('Bola'), ['Bola'])).toBe(false);
    },
  );
});
