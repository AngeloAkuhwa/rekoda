/**
 * Three phrasings that carried another record past the gate (OD-79, OWN-102(2)). Codex on
 * #449 at 4584dfe; each failed open, so the other record would have been dropped.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const sevenUpToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'Seven Up', quantity: 3, unitPrice: 500 }],
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 4584dfe', () => {
  it('a number word outside the held product name is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 Seven Up not 3. Ordered seven caps for Ada',
        sevenUpToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it('the held product name itself is still one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 Seven Up not 3', sevenUpToBola, ['Bola']),
    ).toBe(false);
  });
  it.each([
    ['a payer labelled with a comma', 'No, Bola bought 4 caps not 3. Ada, paid 40k cash'],
    ['a payer labelled with a colon', 'No, Bola bought 4 caps not 3. Ada: paid 40k cash'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the held customer labelled with a comma',
      'No, Bola bought 4 caps not 3. Bola, paid 40k cash',
    ],
    ['a filler word before the comma', 'No, Bola bought 4 caps not 3. Yes, paid 40k cash'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    ['half a bag', 'No, Bola bought 4 caps not 3. Sold half a bag of rice to Ada as well'],
    ['a half bag', 'No, Bola bought 4 caps not 3. Sold a half bag of rice to Ada'],
  ])('a sale counted with %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});
