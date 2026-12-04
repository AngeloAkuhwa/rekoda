/**
 * The two Codex threads on #449 at e146754 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Both failed closed: a single correction was asked about as
 * though it carried another record. Each is now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelExpense = {
  intent: 'RecordExpense',
  description: 'fuel for generator',
  amount: 5_000,
  category: 'fuel',
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const capsWithDelivery = { ...capsToBola, deliveryFee: 3_000 };
const capsWithDiscount = { ...capsToBola, discount: 3_000 };

describe("the draft's own purpose or customer in a corrected record's head (Codex on #449 at e146754)", () => {
  it('a purpose the expense holds is its own', () => {
    expect(correctionCarriesAnotherRecord('No, I spent 6k on fuel not 5k', fuelExpense)).toBe(
      false,
    );
    expect(correctionCarriesAnotherRecord('No, I paid 6k for fuel not 5k', fuelExpense)).toBe(
      false,
    );
  });
  it('the held customer the sale was made to is its own', () => {
    expect(
      correctionCarriesAnotherRecord('No, sold 4 caps to Bola not 3', capsToBola, ['Bola']),
    ).toBe(false);
  });
  it.each([
    'No, I spent 6k on diesel not 5k',
    'No, I paid 6k for diesel not 5k',
    'No, I spent 6k on fuel not 5k. Paid 2k for diesel',
  ])('a purpose the expense does not hold is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(true);
  });
  it.each([
    'No, sold 4 caps to Ada not 3',
    'No, sold 4 caps to Bola not 3. Sold 2 caps at 50k to Ada',
  ])('another customer is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it('money paid to the held customer is not the sale', () => {
    expect(correctionCarriesAnotherRecord('No, paid 4k to Bola not 3k', capsToBola, ['Bola'])).toBe(
      true,
    );
  });
});

describe("an additive word before a correction of the sale's own field (Codex on #449 at e146754)", () => {
  it.each([
    ['No, price 50k not 40k. Also delivery fee 4k not 3k', capsWithDelivery],
    ['No, price 50k not 40k. Plus delivery fee 4k not 3k', capsWithDelivery],
    ['No, price 50k not 40k. Also discount 4k not 3k', capsWithDiscount],
    ['No, price 50k not 40k. Plus discount 4k not 3k', capsWithDiscount],
    ['No, price 50k not 40k. Also the delivery fee should be 4k', capsWithDelivery],
  ])('%s is one correction', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    ['No, price 50k not 40k. Also delivery fee 4k', capsToBola],
    ['No, price 50k not 40k. Also sold 2 caps at 50k not 40k to Ada', capsWithDelivery],
    ['No, price 50k not 40k. Also paid 4k not 3k for diesel', capsWithDelivery],
    ['No, price 50k not 40k. Plus 2 caps 4k not 3k', capsWithDelivery],
  ])('an additive record is still another record: %s', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});

/* The independent review of 908330b: accepting the draft's own purpose or customer in the head, or
 * dropping an additive word before a held-field correction, uncovered older readings of what follows
 * the correction. Both are now taken only when nothing else follows the correction. */
const capsAndHats = {
  ...capsToBola,
  items: [
    { name: 'caps', quantity: 3, unitPrice: 40_000 },
    { name: 'hats', quantity: 2, unitPrice: 5_000 },
  ],
};
describe('nothing may follow an accepted purpose, customer or field correction (independent review of #449 at 908330b)', () => {
  it.each([
    ['No, sold 4 caps to Bola not 3 and Ada 2 hats', capsToBola],
    ['No, sold 4 caps to Bola not 3 and Ada 2 hats at 5k', capsToBola],
    ['No, sold 4 caps to Bola not 3 and Ada 2 caps', capsToBola],
    ['No, sold 4 caps to Bola not 3 and Ada 2 hats', capsAndHats],
    ['No, sold 4 caps to Bola not 3 and another 2 to Ada', capsToBola],
    ['No, sold 4 caps to Bola not 3 and Ada 2 more', capsToBola],
    ['No, sold 4 caps to Bola not 3 and Ada too', capsToBola],
    ['No, sold 4 caps to Bola not 3. Ada too', capsToBola],
    ['No, sold 4 caps to Bola not 3; Ada 2 hats at 5k', capsToBola],
    ['No, 4 caps not 3. Also delivery fee 4k not 3k. Ada 2 hats', capsWithDelivery],
    ['No, 4 caps not 3. Ada 2 hats. Also delivery fee 4k not 3k', capsWithDelivery],
    ['No, 4 caps not 3. Also delivery fee 4k not 3k. Ada 2 hats at 5k', capsWithDelivery],
    ['No, 4 caps not 3. Also delivery fee 4k not 3k. 2 caps 50k to Ada', capsWithDelivery],
  ])('%s is another record', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    'No, I spent 6k on fuel not 5k and also 2k on fuel',
    'No, I spent 6k on fuel not 5k. Another 2k on fuel',
    'No, I spent 6k on fuel not 5k and another 2k on fuel',
    'No, I spent 6k on fuel not 5k and 2k on generator',
    'No, I spent 6k on generator not 5k and 2k on fuel',
    'No, I spent 6k on fuel not 5k, 2k on fuel',
    'No, I spent 6k on fuel not 5k. 2k on fuel',
    'No, I spent 6k on fuel not 5k and 2k fuel',
    'No, I spent 6k on fuel not 5k and 2k on fuel yesterday',
    'No, I spent 6k on fuel not 5k and Bola 2k',
  ])('%s is another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, ['Bola'])).toBe(true);
  });
});

describe('nothing may come before an accepted purpose, customer or field correction (independent review of #449 at 53bebbf)', () => {
  const withDeliveryAndDiscount = { ...capsWithDelivery, discount: 3_000 };
  it.each([
    ['No, Ada 2 hats and sold 4 caps to Bola not 3', capsToBola],
    ['No, Ada 2 hats and sold 4 caps to Bola not 3', capsAndHats],
    ['Ada 2 hats and sold 4 caps to Bola not 3', capsToBola],
    ['No, Ada 2 caps and sold 4 caps to Bola not 3', capsToBola],
    ['No, Ada 2 hats and I spent 6k on fuel not 5k', fuelExpense],
    ['Ada 2 hats, price 50k not 40k. Also delivery fee 4k not 3k', capsWithDelivery],
    ['No, Ada 2 hats, 4 caps not 3. Also delivery fee 4k not 3k', capsWithDelivery],
    ['No, 2 caps 50k to Ada, 4 caps not 3. Also delivery fee 4k not 3k', capsWithDelivery],
    ['No, 2 caps 50k to Ada and 4 caps not 3. Also delivery fee 4k not 3k', capsWithDelivery],
    ['No, 4 caps not 3 and Ada 2 hats at 5k not 4k. Also delivery fee 4k not 3k', capsWithDelivery],
    [
      'No, 4 caps not 3, 2 caps to Ada at 50k not 40k. Also delivery fee 4k not 3k',
      capsWithDelivery,
    ],
    ['No, 4 caps not 3 & Ada 2 hats at 5k, not 4k. Also delivery fee 4k not 3k', capsWithDelivery],
    ['Also 2 caps 50k to Ada not 3. Also delivery fee 4k not 3k', capsWithDelivery],
    ['Another 2 hats, 4 caps not 3. Also delivery fee 4k not 3k', withDeliveryAndDiscount],
  ])('%s is another record', (text, draft) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});
