/**
 * Codex on #449 at a5aff5e and 9adb29c (OD-79, OWN-102(2)). Six findings failing open (a correction
 * that also states another record was read as one correction, so superseding the draft would drop
 * the other record) and one failing closed (a relative time after a corrected payment's source was
 * read as part of the source's name). The neighbouring single corrections are pinned beside each.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'token', token: 'tok_customer_1' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('a verbless record after a name-only correction (Codex on #449 at 9adb29c)', () => {
  it.each([
    ['diesel', 'No, it was Ada not Bola. Diesel 40k'],
    ['amount-first diesel', 'No, it was Ada not Bola. 40k diesel'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['the name alone', 'No, it was Ada not Bola'],
    ['the draft’s own goods', 'No, it was Ada not Bola. Caps 40k'],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});

describe('a conjunction before the corrected record (Codex on #449 at a5aff5e)', () => {
  it('diesel and the correction is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, diesel 40k and Bola bought 4 caps not 3', capsToBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
  it('the draft’s own goods and the correction stay one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, caps 40k and Bola bought 4 caps not 3', capsToBola, [
        'Bola',
      ]),
    ).toBe(false);
  });
});

describe('a relative time after a corrected payment’s source (Codex on #449 at 9adb29c)', () => {
  it.each([
    ['this morning', 'No, I received 50k not 40k from Bola this morning'],
    ['last night', 'No, I received 50k not 40k from Bola last night'],
    ['this afternoon', 'No, I received 50k not 40k from Bola this afternoon'],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it('another source with a relative time is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, I received 50k not 40k from Ada this morning',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('a decimal amount in a restated sale (Codex on #449 at 9adb29c)', () => {
  it('a decimal price restated to another customer, then the held customer paying, is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 40.5k not 40k to Ada. Bola paid 40k cash',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it('a decimal price restated to the held customer stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 40.5k not 40k to Bola. Bola paid 40k cash',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
});

describe('the remaining inflections of record verbs (Codex on #449 at 9adb29c)', () => {
  it.each([
    ['borrowing', 'No, Bola bought 4 caps not 3. I am borrowing 40k from Ada'],
    ['charges', 'No, Bola bought 4 caps not 3. Ada charges 40k for delivery'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('held goods with another recipient (Codex on #449 at 9adb29c)', () => {
  it('caps for Ada is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 caps not 3. Caps for Ada 40k', capsToBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
  it('caps for Bola stays one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Caps for Bola 40k',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
});

describe('a verbless record with a transfer-method suffix (Codex on #449 at 9adb29c)', () => {
  it.each([
    ['by transfer', 'No, Bola bought 4 caps not 3. Diesel 40k by transfer'],
    ['via transfer', 'No, Bola bought 4 caps not 3. Diesel 40k via transfer'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('the draft’s own goods by transfer stay one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Caps 40k by transfer',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
});
