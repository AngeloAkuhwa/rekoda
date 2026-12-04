/**
 * The three Codex threads on #449 at 2d806c4 (OD-79, OWN-102(2)). All three failed closed: a single
 * correction was asked about as though it carried another record. Each is now one correction, and
 * the neighbouring shapes that do carry another record are pinned beside them so the fix cannot fail
 * open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};
const capsToBolaPaid40k = { ...capsToBola, reportedPayment: 40_000 };

describe('a statement that a held field is unchanged (Codex on #449 at 2d806c4)', () => {
  it.each([
    'No, Bola bought 4 caps not 3. Price is still 50k',
    'No, Bola bought 4 caps not 3. Price still 50k',
    'No, Bola bought 4 caps not 3. Price remains 50k',
    'No, Bola bought 4 caps not 3. Same price 50k',
    'No, 4 not 3. Price is still 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Hats still 50k',
    'No, Bola bought 4 caps not 3. Lace is still 50k',
    'No, 4 not 3. Same hats 50k',
  ])('another item is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe("the held customer's other buying inflections (Codex on #449 at 2d806c4)", () => {
  it.each([
    'No, Bola purchased 4 caps not 3',
    'No, Bola purchases 4 caps not 3',
    'No, Bola finished buying 4 caps not 3',
    'No, Bola was buying 4 caps not 3',
    'No, Bola is purchasing 4 caps not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Ada purchases 4 caps not 3',
    'No, Ada was buying 4 caps not 3',
    'No, Bola purchased 4 caps not 3. Ada is purchasing 2 caps',
  ])('another buyer is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('the same named payer replacing a denied payment (Codex on #449 at 2d806c4)', () => {
  it.each(["No, Bola didn't pay 40k. Bola paid 50k", 'No, Bola did not pay 40k. Bola paid 50k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
    },
  );
  it.each([
    "No, Bola didn't pay 40k. Ada paid 50k",
    "No, Ada didn't pay 40k. Ada paid 50k",
    "No, Bola didn't pay 40k. Bola paid 50k. Ada paid 20k",
  ])('another payer is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});
