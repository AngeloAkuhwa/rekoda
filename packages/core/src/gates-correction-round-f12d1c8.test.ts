/**
 * The three Codex threads on #449 at f12d1c8 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). All three failed closed: a single correction was asked about as
 * though it carried another record. Each is now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelExpense = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const capsToBolaPaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: { amount: 40_000 },
};
const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: -3 };
const addCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: 3 };

describe('a decimal point inside a figure is no clause boundary (Codex on #449 at f12d1c8)', () => {
  it.each(['No, I paid 6.5k for fuel not 5k', 'No, I spent 6.5k on fuel not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(false);
    },
  );
  it.each([
    'No, I paid 6.5k for diesel not 5k',
    'No, I paid 6.5k for fuel not 5k. Paid 2.5k for diesel',
  ])('another purpose is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(true);
  });
});

describe("a conversational closing after the record's own payment (Codex on #449 at f12d1c8)", () => {
  it.each([
    'No, 4 not 3. Bola paid 40k. Thanks',
    'No, 4 not 3. Bola paid 40k. Thank you',
    'No, 4 not 3. Bola paid 40k please',
    'No, 4 not 3. Bola paid 40k abeg',
    'No, 4 not 3. Bola paid 40k o',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 not 3. Bola paid 40k. Thanks. Paid 6k for diesel',
    'No, 4 not 3. Bola paid 40k thanks, Ada paid 20k',
    'No, 4 not 3. Ada paid 40k. Thanks',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(true);
  });
});

describe("a stock adjustment's progressive verbs are its own (Codex on #449 at f12d1c8)", () => {
  it.each([
    'No, I was using 4 caps not 3',
    'No, I was taking 4 caps not 3',
    'No, I was removing 4 caps not 3',
  ])('%s corrects a removal', (text) => {
    expect(correctionCarriesAnotherRecord(text, removeCaps)).toBe(false);
  });
  it.each(['No, I was adding 4 caps not 3', 'No, I was restocking 4 caps not 3'])(
    '%s corrects an addition',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, addCaps)).toBe(false);
    },
  );
  it.each([
    ['No, I was adding 4 caps not 3', removeCaps],
    ['No, I was restocking 4 caps not 3', removeCaps],
    ['No, I was using 4 caps not 3', addCaps],
    ['No, I was removing 4 caps not 3', addCaps],
  ])('the opposite direction is still another record: %s', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft)).toBe(true);
  });
});

/* The two Codex threads on #449 at 5b42f43, also failing closed. */
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const fuelExpenseLong = { ...fuelExpense, description: 'fuel for generator' };
const capsWithDiscount = { ...capsToBola, discount: 4_000 };

describe('a comma before the negated figure (Codex on #449 at 5b42f43)', () => {
  it.each([
    ['No, sold 4 caps to Bola, not 3', capsToBola],
    ['No, I spent 6k on fuel, not 5k', fuelExpenseLong],
    ['No, I paid 6k for fuel, not 5k', fuelExpense],
  ])('%s is one correction', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    ['No, sold 4 caps to Ada, not 3', capsToBola],
    ['No, sold 4 caps to Bola, 2 hats to Ada, not 3', capsToBola],
    ['No, I spent 6k on diesel, not 5k', fuelExpenseLong],
    ['No, I spent 6k on fuel, 2k on diesel, not 5k', fuelExpenseLong],
  ])('another record is still another record: %s', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});

describe("a progressive 'giving' states the sale's own discount (Codex on #449 at 5b42f43)", () => {
  it.each(['No, I am giving her a 5k discount not 4k', 'No, giving her 5k discount not 4k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsWithDiscount, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, I am giving Ada a 5k discount not 4k',
    'No, I am giving her a 5k discount not 4k. Giving Ada 2 hats at 5k',
    'No, I am giving her 5k not 4k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsWithDiscount, ['Bola'])).toBe(true);
  });
});

/* The Codex thread on #449 at 1a8f588, also failing closed. */
describe('a conversational closing after a sole correction (Codex on #449 at 1a8f588)', () => {
  it.each([
    ['No, I spent 6k on fuel not 5k. Thanks', fuelExpenseLong],
    ['No, I spent 6k on fuel not 5k, please', fuelExpenseLong],
    ['No, I spent 6k on fuel not 5k abeg', fuelExpenseLong],
    ['No, sold 4 caps to Bola not 3. Thank you', capsToBola],
  ])('%s is one correction', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    ['No, I spent 6k on fuel not 5k. Thanks. Paid 2k for diesel', fuelExpenseLong],
    ['No, I spent 6k on diesel not 5k. Thanks', fuelExpenseLong],
    ['No, sold 4 caps to Bola not 3. Thanks. Ada 2 hats at 5k', capsToBola],
    ['No, sold 4 caps to Ada not 3, please', capsToBola],
  ])('another record is still another record: %s', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});

/* The three Codex threads on #449 at 16a35b1, also failing closed. */
const capsToBolaPaid40 = { ...capsToBola, reportedPayment: { amount: 40_000 } };
describe('a thousands separator and a written amount in a sole correction (Codex on #449 at 16a35b1)', () => {
  it.each([
    'No, I spent 6,000 on fuel not 5,000',
    'No, I spent 6k on fuel not five thousand',
    'No, I spent six thousand on fuel not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpenseLong)).toBe(false);
  });
  it.each([
    'No, I spent 6,000 on diesel not 5,000',
    'No, I spent 6,000 on fuel, 2,000 on diesel not 5,000',
    'No, I spent 6k on diesel not five thousand',
  ])('another purpose is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpenseLong)).toBe(true);
  });
});

describe("a when or how after the merchant's own destination (Codex on #449 at 16a35b1)", () => {
  it.each([
    'No, 4 not 3. Bola paid 40k into my account yesterday',
    'No, 4 not 3. Bola paid 40k to me by transfer',
    'No, 4 not 3. Bola paid 40k into my account by transfer yesterday. Thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40, ['Bola'])).toBe(false);
  });
  it.each([
    'No, 4 not 3. Ada paid 40k into my account yesterday',
    'No, 4 not 3. Bola paid 40k into my account yesterday for diesel',
    'No, 4 not 3. Bola paid 40k to me by transfer. Ada paid 20k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40, ['Bola'])).toBe(true);
  });
  it('money into the account beside an expense is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, 6k not 5k. Bola paid 40k into my account yesterday',
        fuelExpenseLong,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

/* The independent review of e35626b: written amounts joined by "and" stay two figures for the
 * single-correction check. */
describe('two written amounts joined by "and" (independent review of #449 at e35626b)', () => {
  it.each([
    'No, I spent six thousand and two thousand on fuel not 5k',
    'No, I spent six thousand and two thousand on fuel not five thousand',
  ])('%s still asks', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpenseLong)).toBe(true);
  });
});
