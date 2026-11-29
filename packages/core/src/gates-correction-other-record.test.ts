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
    /* Independent review of #449 at af4d7b6: punctuation, case and verbs. */
    ['no space after the full stop', 'No, 4 not 3.Sold 4 caps at 50k to Bola'],
    ['no punctuation at all', 'No 4 not 3 sold 4 caps at 50k to Bola'],
    ['a dash', 'No, 4 not 3 - sold 4 caps at 50k to Bola'],
    ['a colon', 'No, 4 not 3: sold 4 caps at 50k to Bola'],
    ['an ampersand', 'No, 4 not 3 & sold 4 caps at 50k to Bola'],
    ['capitals', 'NO, 4 NOT 3 AND SOLD 4 CAPS AT 50K TO BOLA'],
    ['a capital And', 'No, 4 not 3 And sold 4 caps at 50k to Bola'],
    ['transferred', 'No, 6k not 5k. Bola transferred 6k'],
    ['sent', 'No, 6k not 5k. Ada sent 6k'],
    ['took', 'No, 4 not 3. Bola took 4 caps for 50k'],
    ['purchased', 'No, 4 not 3. Purchased 4 cartons for 50k'],
    ['gave', 'No, 6k not 5k. Gave the driver 6k'],
    ['a "not" inside the other record', 'No, 6k not 5k. Paid 6k for diesel not petrol'],
    [
      'a named party ruled out after the other record',
      'No, 4 not 3, sold 4 caps at 50k to Bola, not Ada',
    ],
    ['another record before the correction', 'Paid 6k for diesel. No, 6k not 5k'],
    ['two records restated with no punctuation', 'Sorry bought fuel for 6k paid 6k for diesel'],
    /* Codex on #449 at a90eef3: a verb before the next correcting phrase is that correction's own,
     * unless it states its own purpose or more figures than one replacement. */
    [
      'another expense for its own purpose before a second "not"',
      'No, 6k not 5k. Paid 6k for diesel, not 5k',
    ],
    [
      'another sale with its own figures before a second "not"',
      'No, 4 not 3. Sold 4 caps at 50k to Bola, not 3',
    ],
    /* Independent review of #449 at f7445d1: a purpose not written with "for", and a record earlier
     * in the correction's own sentence. */
    [
      'another expense "on" its purpose before a second "not"',
      'No, 6k not 5k. Paid 6k on diesel, not 5k',
    ],
    ['spent "on" before a second "not"', 'No, 6k not 5k. Spent 6k on diesel, not 5k'],
    ['another sale "to" a name before a second "not"', 'No, 4 not 3. Sold 4 caps to Bola, not 3'],
    [
      "another record earlier in the correction's sentence",
      'Sorry, paid 6k for diesel, the fuel was 6k not 5k',
    ],
    ["another sale earlier in the correction's sentence", 'sold 4 caps to Bola, it was 4 not 3'],
    [
      'another record between two corrections',
      'No, price 60k not 50k, bought rice for 20k, she paid 50k not 40k',
    ],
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
    ['a replacement and its comma-separated "not" (Codex on #449)', 'No, paid 6k, not 5k'],
    ['a sale restated with its payment', 'Sorry, sold 3 wigs for 90k, she paid 50k'],
    ['a sale restated with a transfer payment', 'Sorry, sold 2 bags for 20k, paid 20k transfer'],
    ['an expense restated with its payment', 'Sorry, bought fuel for 6k, paid 6k cash'],
    [
      'a sale restated with its payment for them',
      'Sorry, sold 3 wigs for 90k, she paid 90k for them',
    ],
    ['comma pairs with a verb', 'sorry, sold 4 wigs, not 3'],
    ['capital NOT', 'NO, SHE PAID 60K NOT 50K'],
    ['a replacement and its "and not"', 'she paid 60k and not 50k'],
    ['a replacement and its comma-separated "instead of"', 'No, sold 5, instead of 3'],
    [
      'a price and a payment corrected together (Codex on #449)',
      'No, price 60k not 50k, she paid 50k not 40k',
    ],
    ['a count and a payment corrected together', 'No, 4 not 3, she paid 50k not 40k'],
    ['a payment correction in its own sentence', 'No, 4 not 3. She paid 50k not 40k'],
    ['three fields corrected together', 'No, sold 4 not 3, price 60k not 50k, paid 50k not 40k'],
  ])('%s is no other record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text)).toBe(false);
  });
});
