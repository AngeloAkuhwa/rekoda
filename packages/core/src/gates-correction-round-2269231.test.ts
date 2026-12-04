/**
 * The six Codex threads on #449 at 2269231 and 82c71f9 (OD-79, OWN-102(2)). All six failed closed: a
 * single correction was asked about as though it carried another record. Each is now one
 * correction, and the neighbouring shapes that do carry another record are pinned beside them so the
 * fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelExpense = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const bolaPaid50k = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 50_000,
};
const capsTo = (name: string) => ({
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: name },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: { amount: 40_000 },
});
const capsToBolaUnpaid = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
};

describe('a pointing word after "not" in a sole correction (Codex on #449 at 2269231)', () => {
  it.each([
    'No, I spent 6k on fuel, not the 5k',
    'No, I spent 6k on fuel not the 5k',
    'No, I paid 6k for fuel, not that 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(false);
  });
  it.each([
    'No, I spent 6k on diesel, not the 5k',
    'No, I spent 6k on fuel, not the 5k. Paid 2k for diesel',
  ])('another purpose is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(true);
  });
});

describe('"only" between the payer and a payment verb (Codex on #449 at 2269231)', () => {
  it.each(['No, Bola only paid 40k not 50k', 'No, she only paid 40k not 50k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, bolaPaid50k, ['Bola'])).toBe(false);
    },
  );
  it.each(['No, Ada only paid 40k not 50k', 'No, Bola paid 40k not 50k. Ada only paid 20k'])(
    'another payer is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, bolaPaid50k, ['Bola'])).toBe(true);
    },
  );
});

describe("hyphens and apostrophes in the held customer's receipt source (Codex on #449 at 2269231 and 82c71f9)", () => {
  it.each([
    ['Ada-Marie', 'No, sold 4 caps not 3. I received 40k from Ada-Marie'],
    ['Bola-Marie', 'No, 4 not 3. I received 40k from Bola-Marie'],
    ["O'Neil", "No, 4 not 3. I received 40k from O'Neil"],
    ['O’Neil', 'No, 4 not 3. I received 40k from O’Neil'],
    ["O'Neil", 'No, 4 not 3. I received 40k from O’Neil'],
  ])('%s: %s is one correction', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo(name), [name])).toBe(false);
  });
  it.each([
    ['Ada-Marie', 'No, 4 not 3. I received 40k from Ada-Kemi'],
    ["O'Neil", "No, 4 not 3. I received 40k from O'Brien"],
    ['Ada-Marie', 'No, 4 not 3. I received 40k from Ada'],
  ])('%s: another source is still another record: %s', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, capsTo(name), [name])).toBe(true);
  });
});

describe("an amount modifier in the correction's own payment head (Codex on #449 at 82c71f9)", () => {
  it.each([
    'No, I paid just 6k not 5k',
    'No, I paid only 6k not 5k',
    'No, I paid a total of 6k not 5k',
    'No, I paid exactly 6k not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(false);
  });
  it.each(['No, I paid just 6k not 5k. Paid Musa 2k', 'No, I paid Musa just 6k not 5k'])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(true);
    },
  );
});

describe('the replaced customer denying a payment (Codex on #449 at 82c71f9)', () => {
  it.each([
    'No, customer is Ada not Bola. Bola paid nothing',
    'No, customer is Ada not Bola. Bola paid no money',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(false);
  });
  it.each([
    'No, customer is Ada not Bola. Bola paid 20k',
    'No, customer is Ada not Bola. Bola paid nothing yesterday but paid 20k today',
    'No, customer is Ada not Bola. Bola paid',
  ])('a payment by the replaced customer is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
});

describe('the replaced customer still paying after the fixes above (independent review of #449 at 06eb7ae)', () => {
  it.each([
    'No, customer is Ada not Bola. Bola only paid 20k',
    'No, it was Ada not Bola. Bola only paid 20k',
    'No, it was Ada not Bola. Bola only sent 20k',
    'No, customer is Ada not Bola. Bola paid no money. She paid 20k',
    'No, customer is Ada not Bola. Bola paid nothing. She sent 20k yesterday',
  ])('%s is another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid, ['Bola'])).toBe(true);
  });
  it('a payment beside a sale already paid is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, it was Ada not Bola. Bola only transferred 20k',
        capsTo('Bola'),
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('a named channel before the correcting phrase (Codex on #449 at df1301c)', () => {
  const capsToBolaPaid40k = { ...capsToBolaUnpaid, reportedPayment: 40_000 };
  it.each(['No, Bola paid 50k via GTBank, not 40k', 'No, Bola paid 50k via opay, not 40k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, Bola paid 50k via GTBank to Musa, not 40k',
    'No, Ada paid 50k via GTBank, not 40k',
  ])('another party is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a contracted subject before the payment verb (Codex on #449 at df1301c)', () => {
  it.each(["No, I've paid 6k not 5k", 'No, I’ve paid 6k not 5k', "No, we've spent 6k not 5k"])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(false);
    },
  );
  it.each(["No, they've paid 6k not 5k", "No, I've paid 6k not 5k. Paid 2k for diesel"])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense)).toBe(true);
    },
  );
});
