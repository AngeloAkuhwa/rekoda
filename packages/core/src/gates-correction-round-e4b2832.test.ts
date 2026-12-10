/**
 * The six open fail-closed Codex threads on #449 at e4b2832 (OD-79, OWN-102(2)). Each single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot
 * fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const ankara = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
};
const ankaraCash = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
  reportedPayment: 40_000,
  paymentMethod: 'cash',
};
const dozenCaps = {
  intent: 'RecordPurchase',
  productMention: 'caps',
  quantity: 12,
  amount: 50_000,
};

describe('a time of day on the record’s own payment (Codex on #449 at e4b2832)', () => {
  it.each([
    'No, 6k not 5k. I paid 6k in the morning',
    'No, 6k not 5k. I paid 6k in the evening',
    'No, 6k not 5k. I paid 6k on Friday evening',
    'No, 6k not 5k. I paid 6k last Monday morning',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel, [])).toBe(false);
  });
  it.each([
    'No, 6k not 5k. I paid 6k in the morning for diesel',
    'No, 6k not 5k. I paid 6k on Friday evening for diesel',
    'No, 6k not 5k. I paid the mechanic 6k in the morning',
    'No, 6k not 5k. Paid 6k for diesel as well',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel, [])).toBe(true);
  });
});

describe('a harmless follow-up after a qualified sale head (Codex on #449 at e4b2832)', () => {
  it.each([
    'No, sold 4 caps to Bola not 3. Price unchanged',
    'No, sold 4 caps to Bola not 3. Price is unchanged',
    'No, sold 4 caps to Bola not 3. Same price',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, sold 4 caps to Ada not 3. Price unchanged',
    'No, sold 4 caps to Bola not 3. Price unchanged. Ada 2 caps',
    'No, sold 4 caps to Bola not 3. Price unchanged, sold 2 caps to Ada',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a progressive auxiliary after the merchant as subject (Codex on #449 at e4b2832)', () => {
  it.each([
    'No, I am buying 12 ankara not 10',
    'No, we were buying 12 ankara not 10',
    'No, we are buying 12 ankara not 10',
    'No, I was buying 12 ankara not 10',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(false);
  });
  it.each([
    'No, Musa was buying 12 ankara not 10',
    'No, I am buying 12 lace not 10',
    'No, we were buying 12 ankara not 10 and 2 lace',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankara, [])).toBe(true);
  });
});

describe('a contracted auxiliary on the held customer’s name (Codex on #449 at e4b2832)', () => {
  it.each([
    'No, Bola’s paid 50k not 40k',
    "No, Bola's paid 50k not 40k",
    'No, Bola has paid 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each(["No, Ada's paid 50k not 40k", 'No, Bola’s paid 50k not 40k. Ada’s paid 20k'])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
    },
  );
});

describe('a payment method in a restated purchase (Codex on #449 at e4b2832)', () => {
  it.each([
    'Sorry, bought 10 ankara for 50k cash, I paid 50k not 40k',
    'Sorry, bought 10 ankara for 50k, I paid 50k not 40k',
    'Sorry, bought 10 ankara for 50k by transfer, I paid 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraCash, [])).toBe(false);
  });
  it.each([
    'Sorry, bought 10 lace for 50k cash, I paid 50k not 40k',
    'Sorry, bought 10 ankara for 50k cash for diesel, I paid 50k not 40k',
    'Sorry, bought 10 ankara for 50k cash from Musa, I paid 50k not 40k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraCash, [])).toBe(true);
  });
});

describe('a compound count with an article (Codex on #449 at e4b2832)', () => {
  it.each([
    'No, bought a dozen caps for 60k not 50k',
    'No, bought twelve caps for 60k not 50k',
    'No, bought 12 caps for 60k not 50k',
    'No, I bought a dozen caps for 60k not 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, dozenCaps, [])).toBe(false);
  });
  it.each([
    'No, bought a dozen lace for 60k not 50k',
    'No, bought a dozen caps for 60k not 50k and a bag',
    'No, bought 12 caps for 60k not 50k and a dozen lace',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, dozenCaps, [])).toBe(true);
  });
});

/* Independent review of 9cc1112: two fail-opens the fixes made reachable, each from an older hole. */
describe('a second counted group joined by "and" (independent review of #449 at 9cc1112)', () => {
  it.each([
    'Sorry, bought a dozen caps for 50k and a dozen caps for 50k, I paid 60k not 50k',
    'Sorry, bought a dozen caps for 50k and a dozen, I paid 60k not 50k',
    'Sorry, bought 12 caps for 50k and 12 for 50k, I paid 60k not 50k',
    'No, bought a dozen caps for 60k not 50k and half a dozen',
    'No, bought a dozen caps for 60k not 50k and a dozen',
    'No, bought 12 caps for 60k not 50k and 6',
    'No, bought 12 caps for 60k not 50k, and 12',
    'No, 60k not 50k and 6',
  ])('%s carries another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, dozenCaps, [])).toBe(true);
  });
  it.each([
    'No, bought a dozen caps for 60k not 50k',
    'Sorry, bought 12 caps for 50k, I paid 60k not 50k',
  ])('%s is still one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, dozenCaps, [])).toBe(false);
  });
});

describe('a named subject before a connector word (independent review of #449 at 9cc1112)', () => {
  it.each([
    ['No, Ada actually is paying 50k not 40k', capsToBola, ['Bola']],
    ['No, Ada actually paid 50k not 40k', capsToBola, ['Bola']],
    ['No, Ada is actually paying 50k not 40k', capsToBola, ['Bola']],
    ['No, Musa actually is buying 12 ankara not 10', ankara, []],
    ['No, Musa actually bought 12 ankara not 10', ankara, []],
    ['No, Musa actually is paying 6k not 5k', fuel, []],
  ] as const)('%s carries another record', (text, draft, names) => {
    expect(correctionCarriesAnotherRecord(text, draft, names)).toBe(true);
  });
  it.each([
    ['No, Bola actually paid 50k not 40k', capsToBola, ['Bola']],
    ['No, she actually paid 50k not 40k', capsToBola, ['Bola']],
    ['No, I actually bought 12 ankara not 10', ankara, []],
    ['No, actually bought 12 ankara not 10', ankara, []],
    ['No, it was 12 ankara not 10', ankara, []],
  ] as const)('%s is still one correction', (text, draft, names) => {
    expect(correctionCarriesAnotherRecord(text, draft, names)).toBe(false);
  });
});
