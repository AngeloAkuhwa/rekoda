/**
 * The open Codex threads on #449 at 07e4db8 and 296ba1c (OD-79, OWN-102(2)). All five failed
 * closed: a single correction was asked about as though it carried another record. Each is now one
 * correction, and the neighbouring shapes that do carry another record are pinned beside them so
 * the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel5k = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
const capsOrderFromBola = {
  intent: 'RecordOrder',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
};
const capsToBolaPaid40k = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: { amount: 40_000 },
};
const orderBooksToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'order-books', quantity: 3, unitPrice: 40_000 }],
};

describe("the merchant's own account paying an expense (Codex on #449 at 07e4db8)", () => {
  it.each([
    'No, 6k not 5k. I paid 6k from my account',
    'No, 6k not 5k. I paid 6k from my bank account',
    'No, 6k not 5k. I paid 6k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
  it.each([
    "No, 6k not 5k. I paid 6k from Bola's account",
    'No, 6k not 5k. I paid 6k from my account. Rent 5k',
    'No, 6k not 5k. I paid 6k from my account and bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
});

describe("the expense's own purpose before its corrected figure (Codex on #449 at 07e4db8)", () => {
  it.each(['No, I paid for fuel 6k not 5k', 'No, I paid 6k for fuel not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
    },
  );
  it.each([
    'No, I paid for rent 6k not 5k',
    'No, I paid for fuel 6k not 5k. Rent 5k',
    'No, I paid for fuel 6k not 5k and bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
});

describe('the order noun after "placed" or "made" (Codex on #449 at 07e4db8)', () => {
  it.each([
    'No, Bola placed an order for 4 caps not 3',
    'No, Bola made an order for 4 caps not 3',
    'No, Bola ordered 4 caps not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsOrderFromBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola placed an order for 4 caps not 3. Ada placed an order for 2 hats',
    'No, Bola placed an order for 4 caps not 3 and bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsOrderFromBola, ['Bola'])).toBe(true);
  });
});

describe("a bank transfer as the sale's own payment (Codex on #449 at 296ba1c)", () => {
  it.each([
    'No, Bola bought 4 caps not 3. She made a bank transfer of 40k',
    'No, Bola bought 4 caps not 3. She made a transfer of 40k',
    'No, Bola bought 4 caps not 3. She made a payment of 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(false);
  });
  it.each([
    'No, Bola bought 4 caps not 3. Ada made a bank transfer of 40k',
    'No, Bola bought 4 caps not 3. She made a bank transfer of 40k. Rent 5k',
    'No, Bola bought 4 caps not 3. I made a bank transfer of 40k to Musa',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid40k, ['Bola'])).toBe(true);
  });
});

describe('a held product name with punctuation in it (Codex on #449 at 296ba1c)', () => {
  it.each(['No, Bola bought 4 order-books not 3', 'No, Bola bought 4 order books not 3'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, orderBooksToBola, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, Bola bought 4 order-books not 3. Ada ordered 2 caps',
    'No, Bola bought 4 order-books not 3 and bought rice for 3k',
    /* The joiner never crosses a sentence break or a spaced dash (independent review of #449 at
     * 856c572): a record before it is still read. */
    'No, Bola bought 4 order books not 3. Ada placed an order. Books 2 for 10k',
    'No, Bola bought 4 order books not 3. Musa delivered my order. Books 20k',
    'No, Bola bought 4 order books not 3. Ada placed an order - books 2 for 10k',
    'No, Bola bought 4 order books not 3. Ada placed an order / books 2 for 10k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, orderBooksToBola, ['Bola'])).toBe(true);
  });
});

describe('a comma-led method after a corrected expense (Codex on #449 at 07e4db8)', () => {
  it.each(['No, I spent 6k on fuel not 5k, cash', 'No, I spent 6k on fuel not 5k cash'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
    },
  );
  it.each([
    'No, I spent 6k on fuel not 5k, cash. Rent 5k',
    'No, I spent 6k on fuel not 5k, cash, and bought rice for 3k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
});

describe('a held name never joined across a sentence (independent review of #449 at 856c572)', () => {
  const returnLabels = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'return labels', quantity: 3, unitPrice: 5_000 }],
  };
  it.each([
    'No, 4 not 3. Ada made a return. Labels 2 for 5k',
    'No, 4 not 3. Ada made a return / labels 2 for 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, returnLabels, ['Bola'])).toBe(true);
  });
  it('a hyphenated held name is still one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola bought 4 return-labels not 3', returnLabels, [
        'Bola',
      ]),
    ).toBe(false);
  });
});
