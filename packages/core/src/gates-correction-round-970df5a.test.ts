/**
 * The three Codex threads on #449 at 970df5a (OD-79, OWN-102(2)). All three failed closed: a single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot fail
 * open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelExpense = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};

describe('a full-amount qualifier in a corrected payment head (Codex on #449 at 970df5a)', () => {
  it.each(['No, I paid the full 6k not 5k', 'No, I paid a full 6k not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
    },
  );
  it.each(['No, I paid Musa the full 6k not 5k', 'No, I paid the full 6k not 5k for diesel'])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
    },
  );
});

describe("'now' as when the record's own payment was made (Codex on #449 at 970df5a)", () => {
  it.each(['No, fuel was 6k not 5k. I paid 6k now', 'No, fuel was 6k not 5k. I paid 6k cash now'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
    },
  );
  it.each([
    'No, fuel was 6k not 5k. I paid 6k now for diesel',
    'No, fuel was 6k not 5k. Paid Musa 6k now',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('an own-purpose correction followed by its own payment (Codex on #449 at 970df5a)', () => {
  it.each([
    'No, I spent 6k on fuel not 5k. I paid 6k cash',
    'No, I spent 6k on fuel not 5k. Paid 6k by transfer',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    'No, I spent 6k on diesel not 5k. I paid 6k cash',
    'No, I spent 6k on fuel not 5k. I paid 6k for diesel',
    'No, I spent 6k on fuel not 5k. Bought diesel 2k',
    'No, I spent 6k on fuel not 5k. I paid Musa 2k',
    'No, I spent 6k on fuel not 5k and 2k on diesel',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});
