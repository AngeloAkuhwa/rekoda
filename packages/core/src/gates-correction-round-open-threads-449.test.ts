/**
 * The fourteen Codex threads left open on #449 (OD-79, OWN-102(2)), fixed on the owner's
 * instruction of 4 Dec 2026 ("fix all open comments on 449"). Each was failing closed: a single
 * correction was asked about as though it carried another record. Each is now one correction; the
 * neighbouring shapes that do carry another record are pinned beside them so the fix cannot fail
 * open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const paidCapsToBola = { ...capsToBola, reportedPayment: 40_000 };
const anonPaidCaps = {
  intent: 'RecordSale',
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const capsToShop3 = {
  ...paidCapsToBola,
  customer: { kind: 'mention', mention: 'Shop 3' },
};
const capsToShop = { ...paidCapsToBola, customer: { kind: 'mention', mention: 'Shop' } };
const plusSizeShirts = {
  intent: 'RecordSale',
  items: [{ name: 'plus size shirts', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const capsAnon = {
  intent: 'RecordSale',
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};
const ankaraPaid40k = {
  intent: 'RecordPurchase',
  productMention: 'ankara',
  quantity: 10,
  amount: 50_000,
  reportedPayment: 40_000,
};
const oilPaid40k = { ...ankaraPaid40k, productMention: 'extra virgin olive oil' };
const fuel = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
const transport = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };

describe('a quantity written in words (Codex on #449 at 7bdfd2d, 166a825, aafb685)', () => {
  it.each([
    ['three caps at a new price', capsAnon, 'No, sold three caps at 50k not 40k'],
    [
      'ten ankara with a new payment',
      ankaraPaid40k,
      'Sorry, bought ten ankara for 50k, paid 50k not 40k',
    ],
  ])('%s is one correction', (_label, held, text) => {
    expect(correctionCarriesAnotherRecord(text, held)).toBe(false);
  });
  it('another written quantity for someone else is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold three caps at 50k not 40k. Sold two hats to Ada',
        capsAnon,
      ),
    ).toBe(true);
  });
});

describe('an additive word inside the held product name (Codex on #449 at 7bdfd2d, 166a825)', () => {
  it.each([
    ['plus size shirts', plusSizeShirts, 'No, sold 3 plus size shirts at 50k not 40k'],
    [
      'extra virgin olive oil',
      oilPaid40k,
      'Sorry, bought 10 extra virgin olive oil for 50k, paid 50k not 40k',
    ],
  ])('%s is one correction', (_label, held, text) => {
    expect(correctionCarriesAnotherRecord(text, held)).toBe(false);
  });
  it('an additive word outside the name is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 plus size shirts at 50k not 40k. Sold 2 caps at 10k as well',
        plusSizeShirts,
      ),
    ).toBe(true);
  });
});

describe('a denied payment before its replacement (Codex on #449 at c5f075f)', () => {
  it('"I didn\'t pay 5k. I paid 6k" is one correction', () => {
    expect(correctionCarriesAnotherRecord("No, I didn't pay 5k. I paid 6k", transport)).toBe(false);
  });
  it('a further payment for something else is still another record', () => {
    expect(
      correctionCarriesAnotherRecord("No, I didn't pay 5k. I paid 6k. I paid 3k for diesel", fuel),
    ).toBe(true);
  });
});

describe('digits in a restated customer name (Codex on #449 at 6e5b8b1)', () => {
  it('the held customer Shop 3 restated and paying is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to Shop 3. Shop 3 paid 40k cash',
        capsToShop3,
        ['Shop 3'],
      ),
    ).toBe(false);
  });
  it('a different customer Shop3 does not own Shop’s payment', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k to Shop3. Shop paid 40k cash',
        capsToShop,
        ['Shop'],
      ),
    ).toBe(true);
  });
});

describe('a weekday after the held source (Codex on #449 at 5650fa7)', () => {
  it('"from Bola on Tuesday" is the sale’s own payment', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. I received 40k from Bola on Tuesday',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
  it('a receipt from someone else on Tuesday is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. I received 40k from Ada on Tuesday',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('"one week ago" (Codex on #449 at 5650fa7)', () => {
  it('is when the sale’s own payment happened', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Bola paid one week ago',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(false);
  });
  it('"paid one" for an item is still a figure', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. Ada paid one thousand',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('a qualifier after the purpose (Codex on #449 at 166a825)', () => {
  it.each([
    ['yesterday', 'No, I paid 6k not 5k for fuel yesterday'],
    ['in cash', 'No, I paid 6k not 5k for fuel in cash'],
  ])('"for fuel %s" is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it('another purpose with a qualifier is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, 6k not 5k. I paid 6k for diesel yesterday', fuel),
    ).toBe(true);
  });
});

describe('"the charge was" (Codex on #449 at 166a825)', () => {
  it.each([
    ['the charge was', 'No, the charge was 6k not 5k'],
    ['the total charge was', 'No, the total charge was 6k not 5k'],
  ])('"%s" is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport)).toBe(false);
  });
  it('charging someone else is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, the charge was 6k not 5k. Charge Ada 3k for delivery',
        transport,
      ),
    ).toBe(true);
  });
});

describe('a timing or channel on the sale’s own payment (Codex on #449 at aafb685)', () => {
  it.each([
    ['last month', 'No, sold 3 caps at 50k not 40k. She paid 40k last month'],
    ['via opay', 'No, sold 3 caps at 50k not 40k. She paid 40k via opay'],
    ['yesterday evening', 'No, sold 3 caps at 50k not 40k. She paid 40k yesterday evening'],
  ])('"%s" is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, paidCapsToBola, ['Bola'])).toBe(false);
  });
  it('another party paying last month is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k. Ada paid 40k last month',
        paidCapsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('the sale’s own -ing verbs (Codex on #449 at aafb685)', () => {
  it.each([
    ['charging', 'No, I was charging 50k not 40k'],
    ['invoicing', 'No, I was invoicing 50k not 40k'],
  ])('"I was %s" is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it('charging another customer is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, I was charging 50k not 40k. I was charging Ada 30k for hats',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('a customer assigned to an anonymous sale (Codex on #449 at aafb685)', () => {
  it('"customer is Ada. Ada paid 40k cash" is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, customer is Ada. Ada paid 40k cash', anonPaidCaps),
    ).toBe(false);
  });
  it('someone else paying after the assignment is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, customer is Ada. Bola paid 40k cash', anonPaidCaps),
    ).toBe(true);
  });
});

describe('the fixes above cannot fail open (owner instruction of 4 Dec 2026)', () => {
  it.each([
    [
      'another customer buying after an assignment',
      anonPaidCaps,
      [],
      'No, customer is Ada. Bola bought 2 hats at 10k',
    ],
    [
      'another party paying via opay',
      paidCapsToBola,
      ['Bola'],
      'No, sold 3 caps at 50k not 40k. Ada paid 40k via opay',
    ],
    [
      'another numbered customer paying',
      capsToShop3,
      ['Shop 3'],
      'No, sold 3 caps at 50k not 40k to Shop 3. Shop 4 paid 40k cash',
    ],
    ['a payee after a denied payment', transport, [], "No, I didn't pay 5k. I paid 6k to Musa"],
    [
      'a purpose after a denied payment',
      transport,
      [],
      "No, I didn't pay 5k. I paid 6k for diesel",
    ],
    [
      'another party after a denied payment',
      capsToBola,
      ['Bola'],
      "No, she didn't pay 40k. Ada paid 50k",
    ],
    [
      'a charge to someone after the noun',
      transport,
      [],
      'No, the charge was 6k not 5k. Charged Ada 3k',
    ],
    ['another purpose in cash', fuel, [], 'No, I paid 6k not 5k for diesel in cash'],
    [
      'other goods joined after a held "plus" name',
      plusSizeShirts,
      [],
      'No, sold 3 plus size shirts at 50k not 40k plus 2 caps at 10k',
    ],
  ])('%s is another record', (_label, held, names, text) => {
    expect(correctionCarriesAnotherRecord(text, held, names)).toBe(true);
  });
});
