/**
 * A labelled receiver, an explicit customer change and an amount in words beside a correction
 * (OD-79, OWN-102(2)). Codex on #449 at 9c01621; the earlier cases are in
 * `gates-correction-payee.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('labelled receivers, customer changes and amounts in words (OD-79)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    [
      'the held customer as a labelled receiver',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola: received 50k not 40k',
    ],
    [
      'an explicit customer change before an expense',
      capsToBola,
      'No, change customer to Ada. Spent 40k on diesel',
    ],
    [
      'an expense whose amount is written in words',
      fuel5k,
      'No, 6k not 5k. Spent six thousand naira on diesel',
    ],
    ['a payment written in words', fuel5k, 'No, 6k not 5k. Paid five thousand for diesel'],
  ])('%s is another record', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(true);
  });
  it.each([
    [
      'a labelled payer of their own payment',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola: paid 50k not 40k',
    ],
    [
      'the merchant receiving',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k',
    ],
    ['a plain customer change', capsToBola, 'No, change customer to Ada'],
    [
      'a correction in words with no other record',
      fuel5k,
      'No, fuel was six thousand not five thousand',
    ],
    ['a correction in figures', fuel5k, 'No, 6k not 5k'],
    ['a time in words', capsToBola, 'No, 50k not 40k, paid by transfer two days ago'],
    ['days in words', capsToBola, 'No, 50k not 40k. She paid ten days ago'],
    ['minutes in words', fuel5k, 'No, 6k not 5k, paid ten minutes ago'],
    ['instalments in words', fuel5k, 'No, 6k not 5k, i paid it in two installments'],
    ['parts in words', fuel5k, 'No, it was 6k, paid in two parts'],
    ['transfers in words', fuel5k, 'No, 6k not 5k. Paid with two transfers'],
    ['half now, half later', fuel5k, 'No, 6k not 5k. I paid half now, half later'],
  ])('%s is one correction', (_label, stored, text) => {
    expect(correctionCarriesAnotherRecord(text, stored)).toBe(false);
  });
});

describe('payer names with digits, a buying customer and long whitespace (OD-79, Codex on #449 at db2bc8a)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const capsToBolaUnpaid = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };
  it.each([
    ['a payer named with a number', 'No, sold 3 caps at 50k not 40k. Shop 3 paid 40k cash'],
    ['a payer whose name holds a digit', 'No, sold 3 caps at 50k not 40k. Ada3 paid 40k cash'],
    ['the merchant buying beside a sale', 'No, I bought 3 caps at 50k not 40k'],
    ['another buyer beside a sale', 'No, Ada bought 3 caps at 50k not 40k'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola)).toBe(true);
  });
  it.each([
    ['the held customer buying', 'No, Bola bought 3 caps at 50k not 40k'],
    ['the sale restated', 'No, sold 3 caps at 50k not 40k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaUnpaid)).toBe(false);
  });
  it("the sale's own payment after its figure is one correction", () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k, for 150k, paid 40k cash',
        capsToBola,
      ),
    ).toBe(false);
  });
  it('a payment over a long run of spaces is read in linear time', () => {
    const text = `No, 6k not 5k. Paid ${' '.repeat(32_000)}6k for diesel`;
    const start = performance.now();
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
    expect(performance.now() - start).toBeLessThan(200);
  });
});

it('a payer named with a number at a correction head is another record (Codex on #449 at db2bc8a)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  expect(correctionCarriesAnotherRecord('No, Shop 3 paid 50k not 40k', capsToBola)).toBe(true);
  expect(correctionCarriesAnotherRecord('No, she paid 50k not 40k', capsToBola)).toBe(false);
});

describe('dash-labelled payers, a numbered customer, settlement verbs and long whitespace (OD-79, Codex on #449 at d8295da)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const orderFromShop3 = {
    intent: 'RecordOrder',
    customer: { kind: 'mention', mention: 'Shop 3' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  };
  const paymentFromBola = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 40_000,
  };
  it.each([
    ['a payer labelled with a long dash', 'No, sold 3 caps at 50k not 40k. Ada — paid 40k cash'],
    ['a payer labelled with a hyphen', 'No, sold 3 caps at 50k not 40k. Ada - paid 40k cash'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola)).toBe(true);
  });
  it("the held customer labelled with a dash is the sale's own payment", () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k. Bola - paid 40k cash',
        capsToBola,
      ),
    ).toBe(false);
  });
  it('the held customer named with a number restates the order', () => {
    expect(
      correctionCarriesAnotherRecord('Sorry, Shop 3 ordered 3 caps at 50k', orderFromShop3, [
        'Shop 3',
      ]),
    ).toBe(false);
  });
  it.each([
    ['cleared', 'No, Bola cleared 50k not 40k'],
    ['settled', 'No, Bola settled 50k not 40k'],
  ])('a payment corrected with "%s" is one correction', (_verb, text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(false);
  });
  it('a balance over a long run of spaces is read in linear time', () => {
    const text = `No, sold 3 caps at 50k not 40k. balance ${' '.repeat(32_000)}x, Bola paid 40k cash`;
    const start = performance.now();
    correctionCarriesAnotherRecord(text, capsToBola);
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('a dash-labelled head, a relative payment and repeated commas (OD-79, Codex on #449 at 6cd8353)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    ['a dash-labelled payer at a head', 'No, sold 3 caps at 50k not 40k. Ada - paid 50k not 40k'],
    ['another payer paying the rest', 'No, sold 3 caps at 50k not 40k. Ada paid the rest'],
    ['another payer paying in full', 'No, sold 3 caps at 50k not 40k. Ada paid the balance'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola)).toBe(true);
  });
  it.each([
    [
      'the held customer at a dash-labelled head',
      'No, sold 3 caps at 50k not 40k. Bola - paid 50k not 40k',
    ],
    ['the held customer paying the rest', 'No, sold 3 caps at 50k not 40k. Bola paid the rest'],
    ['paid in full', 'No, 50k not 40k, paid in full'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola)).toBe(false);
  });
  it('a payer after many commas is found in linear time', () => {
    const text = `No, sold 3 caps at 50k not 40k. ${', '.repeat(32_000)}Ada paid 40k cash`;
    const start = performance.now();
    correctionCarriesAnotherRecord(text, capsToBola);
    expect(performance.now() - start).toBeLessThan(300);
  });
});

describe('an explicitly separate record after a correction (OD-79, Codex on #449 at 74f4334)', () => {
  const paymentFromBola = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 40_000,
  };
  const transport5k = { intent: 'RecordExpense', description: 'transport', amount: 5_000 };
  it('the held customer paying the rest separately is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola paid 50k not 40k. Separately, Bola paid the rest',
        paymentFromBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it('a separate expense with no verb is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, 6k not 5k. Separately, fuel 6k cash', transport5k),
    ).toBe(true);
  });
  it.each([
    ['a plain correction', 'No, 6k not 5k'],
    ['a correction with how it was paid', 'No, 6k not 5k, paid cash'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport5k)).toBe(false);
  });
});

it('repeated separating words are read in linear time (OD-79)', () => {
  const fuel5k = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
  const start = performance.now();
  correctionCarriesAnotherRecord(`No, 6k not 5k${', also'.repeat(30_000)} x`, fuel5k);
  expect(performance.now() - start).toBeLessThan(300);
});

describe('settlement bookkeeping, relative direction and long messages (OD-79, Codex on #449 at 8ece022)', () => {
  const paymentFromBola = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 40_000,
  };
  const fuel5k = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
  it('a payment after a settled restatement is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'Sorry, Bola cleared 50k. Bola paid 40k cash',
        paymentFromBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
  it.each([
    ['the customer paying the rest', 'No, 6k not 5k. Customer paid me the rest'],
    ['the merchant receiving the balance', 'No, 6k not 5k. I received the balance'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
  });
  it('the merchant paying the rest of an expense is one correction', () => {
    expect(correctionCarriesAnotherRecord('No, 6k not 5k. I paid the rest', fuel5k)).toBe(false);
  });
  it('a message too long to be a plain correction is asked about at once', () => {
    const text = `No, 6k not 5k. ${'transfer '.repeat(8_000)}x`;
    const start = performance.now();
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(true);
    expect(performance.now() - start).toBeLessThan(100);
  });
});
