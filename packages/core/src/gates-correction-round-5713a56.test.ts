/**
 * The three Codex threads on #449 at 5713a56 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Each failed closed: a single correction was asked about as
 * though it carried another record. Each is now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const capsToMoreBlessings = {
  ...capsToBola,
  customer: { kind: 'mention', mention: 'More Blessings' },
};
const capsToBolaWithDiscount = { ...capsToBola, discount: 4_000 };

describe('a named bank as how the sale was paid (Codex on #449 at 5713a56)', () => {
  it.each([
    'No, Bola bought 4 caps not 3. Bola paid 40k via GTBank',
    'No, Bola bought 4 caps not 3. Bola paid 40k via GT Bank',
    'No, Bola bought 4 caps not 3. Bola paid 40k through Zenith Bank',
    'No, Bola bought 4 caps not 3. Bola paid 40k with Access Bank',
    'No, Bola bought 4 caps not 3. Bola paid 40k by UBA',
    'No, Bola bought 4 caps not 3. Bola paid 40k via First Bank',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it('matches the existing reading of a named wallet', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Bola paid 40k via opay',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Ada paid 40k via GTBank',
    'No, Bola bought 4 caps not 3. Bola paid 40k via GTBank. Ada paid 20k via Zenith',
    'No, Bola bought 4 caps not 3. Paid 6k via GTBank for diesel',
  ])('another party or purpose paying by a bank is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a held customer whose name holds an additive word (Codex on #449 at 5713a56)', () => {
  it('the corrected sale to More Blessings is one correction, as to Bola', () => {
    expect(
      correctionCarriesAnotherRecord('No, sold 3 caps at 50k not 40k to Bola', capsToBola, [
        'Bola',
      ]),
    ).toBe(false);
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to More Blessings',
        capsToMoreBlessings,
        ['More Blessings'],
      ),
    ).toBe(false);
  });
  it.each([
    'No, sold 3 caps at 50k not 40k to More Blessings. Also sold 3 caps at 50k to Ada',
    'No, sold 3 caps at 50k not 40k to More Blessings. Sold 3 more caps at 50k',
    'No, sold 3 caps at 50k not 40k to More Blessings. Another 3 caps at 50k to Ada',
  ])('an additive word outside the name still adds a record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToMoreBlessings, ['More Blessings'])).toBe(
      true,
    );
  });
});

describe("a discount's article is not its recipient (Codex on #449 at 5713a56)", () => {
  it.each([
    'No, 4 not 3. I gave her 4k discount',
    'No, 4 not 3. I gave her a 4k discount',
    'No, 4 not 3. I gave Bola a 4k discount',
    'No, 4 not 3. I gave Bola a discount of 4k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaWithDiscount, ['Bola'])).toBe(false);
  });
  it.each(['No, 4 not 3. I gave Ada a 4k discount', 'No, 4 not 3. I gave Ada Obi a 4k discount'])(
    "anyone else's discount is still another record: %s",
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaWithDiscount, ['Bola'])).toBe(true);
    },
  );
});

describe('a held name ending in a joining word never hides another record (independent review of #449 at 2f49040)', () => {
  const capsToMamaPlus = { ...capsToBola, customer: { kind: 'mention', mention: 'Mama Plus' } };
  const capsToMamaAnd = { ...capsToBola, customer: { kind: 'mention', mention: 'Mama And' } };
  it.each([
    [capsToMamaPlus, 'Mama Plus', 'No, sold 4 caps not 3 to Mama plus 2 hats to Ada at 5k'],
    [capsToMamaPlus, 'Mama Plus', 'No, sold 4 caps not 3 to Mama plus 6k for diesel'],
    [capsToMamaPlus, 'Mama Plus', 'No, sold 4 caps not 3. Mama plus 6k for diesel'],
    [capsToMamaAnd, 'Mama And', 'No, sold 4 caps not 3 to Mama and 6k for diesel'],
  ])('%#: is still another record', (held, name, text) => {
    expect(correctionCarriesAnotherRecord(text, held, [name])).toBe(true);
  });
  it('a name the message corrects to is not fused: "Ada then Tunde" may be two customers', () => {
    expect(
      correctionCarriesAnotherRecord('No, sold 4 caps to Ada then Tunde not Bola', capsToBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
});
