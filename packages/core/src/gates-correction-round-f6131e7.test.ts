/**
 * The open Codex threads on #449 at f6131e7 (OD-79, OWN-102(2)). The fail-open one first: a
 * verbless added clause counting half of another item ("and half a bag of rice") was not seen as
 * another record, so a replacement could silently drop it. Its "paid half" share neighbours stay one
 * correction.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const capsToBolaPaid = { ...capsToBola, reportedPayment: 30_000 };

describe('half of another item in a verbless added clause (Codex on #449 at f6131e7)', () => {
  it.each([
    'No, Bola bought 4 caps not 3 and half a bag of rice',
    'No, Bola bought 4 caps not 3 and half a bag',
    'No, Bola bought 4 caps not 3, half a bag of rice',
    'No, 4 not 3 and half a bag of rice',
    'No, Bola bought 4 caps not 3 and a bag of rice',
  ])('another record is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
  it.each(['No, Bola bought 4 caps not 3', 'No, 4 not 3'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each(['No, she paid 40k not 30k', 'No, she paid 40k not 30k and half now'])(
    'a share of the payment is not another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(false);
    },
  );
});

const capsToBolaAt40k = capsToBola;

describe('the full new name in a customer change (Codex on #449 at f6131e7)', () => {
  it.each([
    'No, sold 3 caps at 40k and change customer to Ada Ige',
    'No, sold 3 caps at 40k and change customer to Ada-Ige',
    "No, sold 3 caps at 40k and change customer to Ada O'Neil",
    'No, sold 3 caps at 40k. Change customer to Ada Ige',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaAt40k, [])).toBe(false);
  });
  it.each([
    'No, sold 3 caps at 40k and change customer to Ada Ige 2 bags at 5k',
    'No, sold 3 caps at 40k and change customer to Ada Ige and sold rice',
    'No, sold 3 caps at 40k and change customer to Ada and rice',
  ])('a change that carries more is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaAt40k, [])).toBe(true);
  });
});

describe('a part payment in a corrected payment head (Codex on #449 at f6131e7)', () => {
  it.each([
    'No, she paid 40k deposit not 30k',
    'No, she paid 40k upfront not 30k',
    'No, Bola paid 40k in advance not 30k',
    'No, she paid 40k as deposit not 30k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(false);
  });
  it.each([
    'No, Ada paid 40k deposit not 30k',
    'No, she paid 40k deposit for rice not 30k',
    'No, I sold 40k deposit not 30k',
  ])('another party or item is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(true);
  });
});

describe('the quantity as the subject of a correction (Codex on #449 at f6131e7)', () => {
  it.each([
    'No, the quantity sold was 4 not 3',
    'No, quantity sold was 4 not 3',
    'No, the number of caps sold was 4 not 3',
    'No, the qty sold was 4 not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each([
    'No, the number of bags sold was 4 not 3',
    'No, the quantity of rice sold was 4 not 3',
    'No, Ada quantity sold was 4 not 3',
  ])('other goods or another party are still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

const fuel = { intent: 'RecordExpense', category: 'fuel', amount: 5_000 };

describe('the new heads do not let a trailing record through (independent review of #449 at f3e3029)', () => {
  it.each([
    'No, she paid 40k deposit not 30k, also bought rice',
    'No, she paid 40k deposit not 30k and Ada bought rice',
    'No, she paid 40k upfront not 30k and Ada bought rice',
    'No, she paid 40k deposit not 30k to Ada',
  ])('%s carries another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(true);
  });
  it.each([
    'No, the quantity sold was 4 not 3 and Ada bought rice',
    'No, the quantity sold was 4 not 3, also sold rice',
    'No, the number of caps sold was 4 not 3 and Ada bought rice',
    'No, the qty sold was 4 not 3 and Ada bought rice',
    'No, the quantity sold was 4 not 3 to Ada',
    'No, the quantity sold was 4 not 3 for Ada',
  ])('%s carries another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
  it.each(['No, the quantity bought was 4 not 3', 'No, I paid 40k deposit not 30k to Musa'])(
    'beside an expense with no goods, %s is asked about',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel, [])).toBe(true);
    },
  );
  it.each(['No, she paid 40k deposit not 30k. Thanks', 'No, the quantity sold was 4 not 3 pls'])(
    'a closing after the correction is still one correction: %s',
    (text) => {
      const held = /quantity/u.test(text) ? capsToBola : capsToBolaPaid;
      expect(correctionCarriesAnotherRecord(text, held, [])).toBe(false);
    },
  );
});

describe('a new name does not swallow a record (independent review of #449 at f3e3029)', () => {
  it.each([
    'Ada Two Bags',
    'Ada Twenty Thousand',
    'Ada Owes Me',
    'Ada With Musa',
    'Ada Or Musa',
    'Ada Fuel',
    'Ada Delivery Fee',
    'Ada Transport',
    'Ada Caps',
  ])('a change to %s carries more than a name', (name) => {
    expect(
      correctionCarriesAnotherRecord(
        `No, sold 3 caps at 40k and change customer to ${name}`,
        capsToBola,
        [],
      ),
    ).toBe(true);
  });
});

describe('the part-payment guard reads other correcting shapes (re-review of #449 at 8025d06)', () => {
  it.each([
    'No, she paid 40k deposit, not 30k, also bought rice',
    'No, she paid 40k deposit, not 30k and Ada bought rice',
    'No, she paid 40k deposit instead of 30k and Ada bought rice',
    'No, she paid 40k deposit and not 30k and Ada bought rice',
  ])('%s carries another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(true);
  });
  it.each(['Ada Credit', 'Ada Debt', 'Ada Expense', 'Ada Salary', 'Ada Brought'])(
    'a change to %s carries more than a name',
    (name) => {
      expect(
        correctionCarriesAnotherRecord(
          `No, sold 3 caps at 40k and change customer to ${name}`,
          capsToBola,
          [],
        ),
      ).toBe(true);
    },
  );
});

describe('the guard reads a corrected figure in words (re-review of #449 at cfd7e5c)', () => {
  it.each([
    'No, she paid 40k deposit not thirty thousand and Ada bought rice',
    'No, she paid 40k deposit not thirty k and Ada bought rice',
  ])('%s carries another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(true);
  });
  it('No, the quantity sold was four not three and Ada bought rice carries another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, the quantity sold was four not three and Ada bought rice',
        capsToBola,
        [],
      ),
    ).toBe(true);
  });
});
