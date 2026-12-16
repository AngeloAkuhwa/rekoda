/**
 * The six open Codex threads on #449 at 2c5b7a9 and c49d976 (OD-79, OWN-102(2)). Each over-asked:
 * a single correction was read as carrying another record, so the merchant was asked and the wrong
 * draft stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 30_000,
};
const capsToBolaUnpaid = { ...capsToBola, reportedPayment: null };

describe('a figure before a passive correction verb (Codex on #449 at 2c5b7a9)', () => {
  it.each(['No, 6k was paid not 5k', 'No, 6k was spent on fuel not 5k', 'No, 6k was spent not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
    },
  );
  it.each([
    'No, 6k was spent on diesel not 5k',
    'No, 6k was paid not 5k. 3k was spent on diesel',
    'No, 6k was paid to Musa not 5k',
    'No, 6k was paid not 5k and 2k was spent on rice',
  ])('another purpose or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a payment channel together with a time (Codex on #449 at 2c5b7a9)', () => {
  it.each([
    'No, I paid 6k via Opay yesterday not 5k',
    'No, I paid 6k by debit card yesterday not 5k',
    'No, I paid 6k yesterday via GTBank not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I paid 6k via Opay yesterday for diesel not 5k',
    'No, I paid 6k via Opay yesterday not 5k. Paid 3k for diesel',
    'No, I paid 6k via Opay yesterday to Musa not 5k',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a comma-separated payment denial (Codex on #449 at 2c5b7a9)', () => {
  it.each(["No, I didn't pay 5k, I paid 6k", 'No, I did not pay 5k, I paid 6k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
    },
  );
  it.each([
    "No, I didn't pay 5k, I paid 6k, I paid 3k for diesel",
    "No, I didn't pay 5k, I paid 6k for diesel",
    "No, I didn't pay 5k, Ada paid 6k",
    "No, I didn't pay 5k, I paid 6k and 2k",
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a payment time after a corrected deposit (Codex on #449 at c49d976)', () => {
  it.each([
    'No, Bola paid 40k upfront not 30k on Monday',
    'No, Bola paid 40k deposit not 30k yesterday',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k upfront not 30k on Monday for rice',
    'No, Bola paid 40k upfront not 30k on Monday, Ada paid 20k',
    'No, Bola paid 40k upfront not 30k on Monday to Ada',
  ])('more after it is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a per-item qualifier on a corrected unit price (Codex on #449 at c49d976)', () => {
  it.each(['No, sold 3 caps at 50k per cap not 40k', 'No, sold 3 caps at 50k per caps not 40k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, sold 3 caps at 50k per bag not 40k',
    'No, sold 3 caps at 50k per cap not 40k. Sold 2 bags at 5k',
    'No, sold 3 caps at 50k per cap to Ada not 40k',
  ])('another item or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
});

describe('the supplier names a message may give (Codex on #449 at c49d976)', () => {
  /* Up to three words until Codex on #449 at e28c3cd: a longer stored name was never offered. */
  it('reads each run of the words after each "from", at most twelve', () => {
    expect(supplierMentionsIn('No, I bought 12 ankara from Musa not 10')).toEqual([
      'Musa',
      'Musa not',
    ]);
    expect(supplierMentionsIn('bought from Musa Ventures Ltd today')).toEqual([
      'Musa',
      'Musa Ventures',
      'Musa Ventures Ltd',
      'Musa Ventures Ltd today',
    ]);
    expect(supplierMentionsIn('No, 4 not 3')).toEqual([]);
    expect(
      supplierMentionsIn('from a b c from d e f from g h i from j k l from m n o').length,
    ).toBe(12);
  });
});

describe('a passive head after another figure stays asked about (independent review of #449 at 0008d64)', () => {
  const sale = capsToBola;
  const tenAnkara = {
    intent: 'RecordPurchase',
    supplierMention: null,
    description: 'ankara',
    amount: 50_000,
    reportedPayment: 50_000,
    productMention: 'ankara',
    quantity: 10,
  };
  it.each([
    'No, 6k and 3k was paid not 5k',
    'No, 6k and 3k were paid not 5k',
    'No, 6k and 3k were spent not 5k',
    'No, 6k, 3k was paid not 5k',
    'No, 2k, 6k were paid not 5k',
    'No, 6k & 3k was paid not 5k',
    'No, 6k 3k was paid not 5k',
    'No, 6k then 3k was paid not 5k',
    'No, 6k and N3000 was paid not 5k',
    'No, 6k and 3,000 naira was paid not 5k',
    'No, 6k and 3k was paid via Opay not 5k',
    'No, 6k and 3k is paid not 5k',
  ])('beside the expense: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
  it('beside the sale: No, 40k and 20k was paid not 30k', () => {
    expect(correctionCarriesAnotherRecord('No, 40k and 20k was paid not 30k', sale, ['Bola'])).toBe(
      true,
    );
  });
  it('beside the purchase: No, 60k and 10k was paid not 50k', () => {
    expect(correctionCarriesAnotherRecord('No, 60k and 10k was paid not 50k', tenAnkara)).toBe(
      true,
    );
  });
});
