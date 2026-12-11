/**
 * The open Codex threads on #449 at 923c7fa (OD-79, OWN-102(2)). Two failed open: another record
 * after a correction was dropped ("… I paid Musa 40k cash, bought rice"; "… Sold one more cap to
 * Ada"). Two over-asked: the record's own payment, stated with a time or a label, was read as
 * another record. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const ankaraFromMusa = {
  intent: 'RecordPurchase',
  supplierMention: 'Musa',
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 40_000,
  productMention: 'ankara',
  quantity: 10,
};
const capsToBola = {
  intent: 'RecordSale',
  customerMention: 'Bola',
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};

describe('a figureless record after a comma, after the supplier-first payment (Codex on #449 at 923c7fa)', () => {
  it.each([
    'No, 12 not 10. I paid Musa 40k cash, bought rice',
    'No, 12 not 10. I paid Musa 40k by transfer, bought rice',
    'No, 12 not 10. I paid Musa 40k cash, paid Ade',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
  it.each(['No, 12 not 10. I paid Musa 40k cash', 'No, 12 not 10. I paid Musa 40k by transfer.'])(
    '%s is still one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
    },
  );
});

describe("a payment time after the purchase's own supplier (Codex on #449 at 923c7fa)", () => {
  it.each([
    'No, 12 not 10. I paid 40k to Musa yesterday',
    'No, 12 not 10. I paid 40k to Musa today',
    'No, 12 not 10. I paid Musa 40k yesterday',
    'No, 12 not 10. I paid 40k to Musa yesterday, thanks',
    'No, 12 not 10. I sent Musa 40k on Monday by transfer.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, 12 not 10. I paid 40k to Musa yesterday for rice',
    'No, 12 not 10. I paid 40k to Musa yesterday, bought rice',
    'No, 12 not 10. I paid 40k to Musa yesterday. Rent 5k',
    'No, 12 not 10. I paid 40k to Ade yesterday',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe("a labelled paid amount as the record's own payment (Codex on #449 at 923c7fa)", () => {
  it.each([
    'No, 12 not 10. Total paid is 40k',
    'No, 12 not 10. Amount paid was 40k',
    'No, 12 not 10. Amount paid is ₦40,000',
    'No, 12 not 10. Total amount paid: 40k',
    'No, 12 not 10. The total paid = 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(false);
  });
  it.each([
    'No, 12 not 10. Total paid is 40k for rice',
    'No, 12 not 10. Amount paid was 40k. Rent 5k',
    'No, 12 not 10. Amount paid was 40k, bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromMusa)).toBe(true);
  });
});

describe('"one more" as another sale\'s quantity (Codex on #449 at 923c7fa)', () => {
  it.each([
    'No, Bola bought 4 caps not 3. Sold one more cap to Ada',
    'No, Bola bought 4 caps not 3. Sold one more cap',
    'No, 4 not 3. Sold one more cap to Ada',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each(['No, Bola bought 4 caps not 3', 'No, 4 not 3. One more cap than I said'])(
    '%s is still one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
    },
  );
});

describe('the new readings stay linear (Codex on #449 at 923c7fa)', () => {
  function warmTime(check: () => void): number {
    check();
    const start = performance.now();
    check();
    return performance.now() - start;
  }
  it('long runs of space around a payee time and a paid label are read in linear time', () => {
    const elapsed = warmTime(() => {
      for (const gap of [' ', '\t']) {
        const g = gap.repeat(1_900);
        correctionCarriesAnotherRecord(
          `No, 12 not 10. I paid 40k to Musa yesterday${g}x`,
          ankaraFromMusa,
        );
        correctionCarriesAnotherRecord(
          `No, 12 not 10. I paid Musa 40k cash${g},${g}x`,
          ankaraFromMusa,
        );
        correctionCarriesAnotherRecord(`No, 12 not 10. Total${g}paid${g}is${g}x`, ankaraFromMusa);
        correctionCarriesAnotherRecord(`No, 4 not 3. Sold one${g}more${g}x`, capsToBola, ['Bola']);
      }
    });
    expect(elapsed).toBeLessThan(200);
  });
});
