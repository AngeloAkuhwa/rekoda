/**
 * A correction that also states another record (OD-79; owner ruling OWN-102(2): a correction mixed
 * with another instruction is asked about). The replacement would show only the corrected record,
 * so the other one would be dropped without the merchant seeing it.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a correction that also states another record (OD-79)', () => {
  it.each([
    [
      'an anonymous expense with another expense of the same figure',
      'No, 6k not 5k. Paid 6k for diesel as well',
    ],
    ['a sale with another sale to a named customer', 'No, 4 not 3. Sold 4 caps at 50k to Bola'],
    ['another record after a comma', 'No, 4 not 3, sold 2 bags at 10k'],
    ['another record after an "and"', 'No, 60k not 50k and bought rice for 20k'],
    ['another record on its own line', 'No, 6k not 5k\nspent 6k on diesel'],
    ['thousands separators in both records', 'No, 50,000 not 40,000. Paid 50,000 for diesel'],
    ['another order', 'No, 4 not 3. Ordered 4 caps for 50k'],
    ['two records restated after an apology', 'Sorry, bought fuel for 6k. Paid 6k for diesel'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text)).toBe(true);
  });

  it.each([
    ['a plain correction', 'No, 4 not 3'],
    ['a correction with its own verb', 'No, she paid 60k not 50k'],
    ['a correction with a thousands separator', 'No, she paid 60,000 not 50,000'],
    ['an expense correction naming its description', 'fuel was 6k not 5k'],
    ['a correction naming a buyer', 'No, it was Ada'],
    ['a clause with no figure', 'it was 60k not 50k, paid by transfer'],
    ['a payment state', 'No, 4 not 3, not paid yet'],
    ['make it', 'make it 5 wigs'],
    ['change the price to', 'No, change the price to 60k'],
    ['instead of', 'sorry, 5 wigs instead of 3'],
    ['a decimal figure', 'No, paid 2.5k not 2k'],
    ['one record restated after an apology (OWN-103(1))', 'Sorry, bought fuel for 6k cash'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text)).toBe(false);
  });
});
