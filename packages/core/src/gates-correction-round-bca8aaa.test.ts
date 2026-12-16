/**
 * Codex on #449 at bca8aaa (OD-79, OWN-102(2)): three phrasings that each carried another record
 * past the gate (failing open, the other record would have been dropped by the replacement):
 * a comma-labelled pronoun receiver of a numeric receipt, a number word whose neighbour comes from a
 * different held item, and a demonstrative that introduces a different bill.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const sevenUpAndCapsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [
    { name: 'Seven Up', quantity: 3, unitPrice: 500 },
    { name: 'caps', quantity: 2, unitPrice: 4_000 },
  ],
};
const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at bca8aaa', () => {
  it.each([
    ['"She," with a figure', 'No, Bola bought 4 caps not 3. She, received 40k cash'],
    ['"He," with a figure', 'No, Bola bought 4 caps not 3. He, received 40k'],
    ['"They," with a figure', 'No, Bola bought 4 caps not 3. They, received 40k by transfer'],
  ])('a numeric receipt by a comma-labelled pronoun, %s, is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('"I received 40k cash" stays the merchant\'s own receipt (control)', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. I received 40k cash',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });

  it('a number word whose neighbour belongs to a different held item is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 2. Ordered seven caps for Ada',
        sevenUpAndCapsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it('the held product name "Seven Up" itself stays the draft\'s own words (control)', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 Seven Up not 3', sevenUpAndCapsToBola, [
        'Bola',
      ]),
    ).toBe(false);
  });

  it.each([
    [
      '"for this month\'s electricity"',
      "No, 6k not 5k. I paid the balance for this month's electricity",
    ],
    ['"for those repairs"', 'No, 6k not 5k. I paid the balance for those repairs'],
    ['"for this generator"', 'No, 6k not 5k. I paid the balance for this generator'],
    ['"on this generator"', 'No, 6k not 5k. I paid the rest on this generator'],
  ])('a demonstrative introducing a different bill, %s, is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    ['"for this"', 'No, 6k not 5k. I paid the balance for this'],
    ['"for that"', 'No, 6k not 5k. I paid the balance for that'],
    ['"for it"', 'No, 6k not 5k. I paid the balance for it'],
    ['"on that"', 'No, 6k not 5k. I paid the rest on that'],
    ['"for those items"', 'No, 6k not 5k. I paid the balance for those items'],
  ])('a standalone backward reference, %s, stays one correction (control)', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
});
