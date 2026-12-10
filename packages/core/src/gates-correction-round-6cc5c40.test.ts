/**
 * The four open fail-closed Codex threads on #449 at 6cc5c40 (OD-79, OWN-102(2)). Each single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot
 * fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelCash = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
  paymentMethod: 'cash',
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsAndBagsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [
    { name: 'caps', quantity: 3, unitPrice: 40_000 },
    { name: 'bags', quantity: 2, unitPrice: 5_000 },
  ],
  reportedPayment: 40_000,
};

describe('a payment-method-only follow-up after a purpose correction (Codex on #449 at 6cc5c40)', () => {
  it.each([
    'No, I spent 6k on fuel not 5k. Paid in cash',
    'No, I spent 6k on fuel not 5k. I paid in cash',
    'No, I spent 6k on fuel not 5k. Paid by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelCash, [])).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel not 5k. Paid 2k in cash for diesel',
    'No, I spent 6k on fuel not 5k. Paid Musa in cash',
    'No, I spent 6k on fuel not 5k. Paid in cash for diesel',
    'No, I spent 6k on fuel not 5k. Paid 6k for diesel as well',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelCash, [])).toBe(true);
  });
});

describe('a clock time on the held customer’s payment (Codex on #449 at 6cc5c40)', () => {
  it.each([
    'No, sold 4 caps not 3. Bola paid 40k at noon',
    'No, sold 4 caps not 3. Bola paid 40k at midday',
    'No, sold 4 caps not 3. Bola paid 40k at midnight',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each([
    'No, sold 4 caps not 3. Ada paid 40k at noon',
    'No, sold 4 caps not 3. Bola paid 40k at noon for bags',
    'No, sold 4 caps not 3. Sold 2 bags to Ada at noon',
    /* A clock time in digits is not read as a time, so no digit is taken for anything but a
     * figure: it is still asked about (fails closed, nothing booked). */
    'No, sold 4 caps not 3. Bola paid 40k at 3pm',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('a denial of the held sale after the correction (Codex on #449 at 6cc5c40)', () => {
  it.each(['No, 4 not 3. I never sold 3 caps', 'No, 4 not 3. I did not sell 3 caps'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
    },
  );
  it.each([
    'No, 4 not 3. I never sold 3 caps. Sold 2 bags to Ada',
    'No, 4 not 3. I never sold 3 caps, I sold 2 bags to Ada',
    'No, 4 not 3. Sold 2 bags to Ada',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('the held sale lines joined by and in a payment correction (Codex on #449 at 6cc5c40)', () => {
  it.each([
    'Sorry, sold 3 caps at 40k and 2 bags at 5k to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k, 2 bags at 5k to Bola, she paid 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndBagsToBola, [])).toBe(false);
  });
  it.each([
    'Sorry, sold 3 caps at 40k and 2 hats at 5k to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k and 4 bags at 5k to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k and 2 bags at 5k to Ada, she paid 50k not 40k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndBagsToBola, [])).toBe(true);
  });
});

describe('fail-opens around the 6cc5c40 fixes (independent review of #449 at 1839929)', () => {
  it.each([
    'Sorry, sold 3 caps at 40k and 2 bags at 5k and 3 caps to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k and 2 bags at 5k and 2 bags to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k and 2 bags at 5k and 3 for 40k to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k and 2 bags at 5k and 3, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k, 2 bags at 5k and 3 caps to Bola, she paid 50k not 40k',
    'Sorry, sold 3 caps at 40k and 2 bags at 5k at 40k to Bola, she paid 50k not 40k',
  ])('a third group of the held goods is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndBagsToBola, [])).toBe(true);
  });
  it.each([
    'No, 4 not 3. I never sold 3 caps. 3 hats at 40k to Ada',
    'No, 4 not 3. I never sold 3 caps, just 3 hats at 40k',
    'No, 4 not 3. I never sold 3 caps, 3 hats at 40k instead',
  ])('a verbless sale after a denial is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
  it.each([
    'No, 4 caps not 3. I never sold 2 bags at 5k to Bola, 2 bags at 5k to Ada',
    'No, 4 caps not 3. Not sold 3 caps, 2 bags at 5k to Ada',
  ])('a verbless sale after a denial is another record (two lines): %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsAndBagsToBola, [])).toBe(true);
  });
});

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };

describe('a copula in a corrected payment head (Codex on #449 at 803c7eb)', () => {
  it.each([
    'No, the amount I paid was 6k not 5k',
    'No, what I paid was 6k not 5k',
    'No, the amount I paid is 6k not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel, [])).toBe(false);
  });
  it.each([
    'No, what I paid for diesel was 6k not 5k',
    'No, what I paid Musa was 6k not 5k',
    'No, the amount Ada paid was 6k not 5k',
    'No, the amount I paid was 6k not 5k. Paid 6k for diesel as well',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel, [])).toBe(true);
  });
});
