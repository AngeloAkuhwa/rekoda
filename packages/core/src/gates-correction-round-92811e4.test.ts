/**
 * Codex on #449 at 92811e4 (OD-79, OWN-102(2)). Each failed closed: a single correction was asked
 * about.
 * - a corrected customer of two words ("it was Ada Ige not Bola. Ada Ige paid 40k cash") is the
 *   sale's payer, as a one-word name already is;
 * - a time word after the sale's own unchanged payment ("She paid 40k yesterday") keeps it the sale's;
 * - "restock" is a stock addition's own verb, as "add" is.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const addCaps = { intent: 'AdjustInventory', productMention: 'caps', quantityDelta: 3 };

describe('OD-79, Codex on #449 at 92811e4', () => {
  it.each([
    [
      'a corrected customer of two words paying',
      capsToBola,
      'No, it was Ada Ige not Bola. Ada Ige paid 40k cash',
    ],
    [
      'the sale\'s own payment with "yesterday"',
      capsToBola,
      'No, Bola bought 4 caps not 3. She paid 40k yesterday',
    ],
    [
      'the sale\'s own payment with "today"',
      capsToBola,
      'No, Bola bought 4 caps not 3. She paid 40k cash today',
    ],
    ['a restock corrected', addCaps, 'No, restock 4 caps not 3'],
    ['a restocked count corrected', addCaps, 'No, restocked 4 caps not 3'],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    [
      'someone else after a two-word correction',
      capsToBola,
      'No, it was Ada Ige not Bola. Musa Ige paid 40k cash',
    ],
    [
      'a payment for a purpose',
      capsToBola,
      'No, Bola bought 4 caps not 3. She paid 40k yesterday for diesel',
    ],
    [
      'another customer paying yesterday',
      capsToBola,
      'No, Bola bought 4 caps not 3. Ada paid 40k yesterday',
    ],
    ['a removal beside a restock', addCaps, 'No, restock 4 caps not 3. Remove 2 hats from stock'],
  ])('control: %s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});
