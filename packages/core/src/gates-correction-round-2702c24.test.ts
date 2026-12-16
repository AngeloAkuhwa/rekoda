/**
 * An order counted with "a" after a goods gerund, the waiting order named as a noun, a bare purpose
 * before an outgoing share, and a held product named in number words (OD-79, OWN-102(2)). Codex on
 * #449 at 2702c24.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };
const removeCaps = { intent: 'AdjustInventory', productMention: 'caps', quantity: -3 };
const capsOrder = {
  intent: 'RecordOrder',
  customer: { kind: 'token', token: 'tok_customer_1' },
  items: [{ name: 'caps', quantity: 3 }],
};
const sevenUp = {
  intent: 'RecordSale',
  items: [{ name: 'Seven Up', quantity: 3, unitPrice: 500 }],
};

describe('OD-79, Codex on #449 at 2702c24', () => {
  it.each([
    ['finished buying a cap', 'No, remove 4 caps from stock not 3. Bola finished buying a cap'],
    ['was selling a cap', 'No, remove 4 caps from stock not 3. I was selling a cap'],
  ])('%s beside a stock removal is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, removeCaps, [])).toBe(true);
  });
  it.each([
    ['the order was', 'No, the order was 4 caps not 3'],
    ['this order is', 'No, this order is 4 caps not 3'],
  ])('%s corrected is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsOrder, [])).toBe(false);
  });
  it.each([
    ['a bare bill before "in full"', 'No, 6k not 5k. I paid the electricity bill in full'],
    ['a bare bill before "fully"', 'No, 6k not 5k. I paid the electricity bill fully'],
    ['a bare bill before "the balance"', 'No, 6k not 5k. I paid electricity the balance'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    ['in full', 'No, 6k not 5k. I paid in full'],
    ['off the balance', 'No, 6k not 5k. I paid off the balance'],
  ])('paying %s beside an expense is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
  it.each([
    ['sold 4 Seven Up not 3', 'No, sold 4 Seven Up not 3'],
    ['4 Seven Up not 3', 'No, 4 Seven Up not 3'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, sevenUp, [])).toBe(false);
  });
  it('an amount in words beside the held product is still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 4 Seven Up not 3. I spent six thousand naira on diesel',
        sevenUp,
        [],
      ),
    ).toBe(true);
  });
});
