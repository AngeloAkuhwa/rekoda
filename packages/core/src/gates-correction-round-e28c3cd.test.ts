/**
 * The open Codex threads on #449 at 5ac1f9e and e28c3cd (OD-79, OWN-102(2)). One fail-open: a
 * trailing instruction after "not the 30k" was not seen. The rest over-asked: a single correction
 * was read as carrying another record. Each "more after it" case keeps another record asked about.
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

describe('a trailing instruction after a pointing word (Codex on #449 at e28c3cd)', () => {
  it.each([
    'No, she paid 40k deposit not the 30k, also bought rice',
    'No, she paid 40k deposit instead of the 30k, also bought rice',
    'No, she paid 40k deposit not that 30k, also bought rice',
  ])('%s is still asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('the same correction with nothing after it stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, she paid 40k deposit not the 30k', capsToBola, ['Bola']),
    ).toBe(false);
  });
});

describe('a compound passive auxiliary (Codex on #449 at 5ac1f9e)', () => {
  it.each(['No, 6k has been paid not 5k', 'No, 6k was already paid not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
    },
  );
  it.each([
    'No, 6k has been paid not 5k. 3k was spent on diesel',
    'No, 6k and 3k has been paid not 5k',
    'No, 6k was already paid to Musa not 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('a deposit qualifier with a method or time (Codex on #449 at 5ac1f9e)', () => {
  it.each([
    'No, Bola paid 40k deposit by transfer not 30k',
    'No, Bola paid 40k upfront yesterday not 30k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola paid 40k deposit by transfer for rice not 30k',
    'No, Bola paid 40k upfront yesterday to Ada not 30k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe("a time on the replaced customer's payment denial (Codex on #449 at 5ac1f9e)", () => {
  it.each([
    'No, it was Ada not Bola. Bola paid nothing yesterday',
    'No, it was Ada not Bola. Bola paid nothing today',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, it was Ada not Bola. Bola paid nothing yesterday, Bola paid 20k today',
    'No, it was Ada not Bola. Bola paid 20k yesterday',
  ])('a payment by the replaced customer is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a passive payment of the record after its correction (Codex on #449 at e28c3cd)', () => {
  it.each(['No, 4 not 3. 30k was paid'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each(['No, 4 not 3. 30k was paid for rice', 'No, 4 not 3. 30k was paid. 20k was paid'])(
    'more is still asked about: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
    },
  );
});

describe('a supplier name longer than three words (Codex on #449 at e28c3cd)', () => {
  it('offers the whole name as a candidate', () => {
    expect(
      supplierMentionsIn('No, I bought 12 ankara from Musa Trading Company Limited not 10'),
    ).toContain('Musa Trading Company Limited');
  });
});

describe('the independent review of #449 at 352ba39: more after the new forms is still asked about', () => {
  it.each([
    'No, Bola paid 40k deposit not 30k, Ada has not paid 20k',
    'No, Bola paid 40k deposit by transfer not 30k, Ada has not paid 20k',
    'No, 4 not 3. 30k was paid, bought rice from Musa',
    'No, it was Ada not Bola. Bola paid nothing yesterday. Also bought fuel',
  ])('beside the sale: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    'No, 6k has been paid not 5k, Ada has not paid 20k',
    'No, 6k has been paid not 5k, also bought rice',
    'No, 6k has been paid not 5k to Ada',
    'No, 6k has been paid not 5k. Also bought fuel',
    'No, 6k has been paid not 5k and fuel',
    'No, 6k had been paid not 5k, bought rice from Musa',
    'No, 6k is already paid not 5k, also bought rice',
    'No, 6k was already paid not 5k, also bought rice',
  ])('beside the expense: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('the independent re-review of #449 at 2a7361b: a pair with another pointing word is asked about', () => {
  it.each([
    'No, she paid 40k deposit, not paid 30k, also bought rice',
    'No, she paid 40k deposit not it 30k, also bought rice',
    'No, she paid 40k deposit not was 30k and 20k',
    'No, 4 caps not paid 30k plus another 2k for rice',
  ])('beside the sale: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('beside the expense: No, 6k not paid 5k plus another 2k for rice', () => {
    expect(
      correctionCarriesAnotherRecord('No, 6k not paid 5k plus another 2k for rice', fuel),
    ).toBe(true);
  });
});
