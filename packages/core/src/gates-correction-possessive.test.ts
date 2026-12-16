/**
 * A share named with a possessive or with no article, and a restated record's own total (OD-79,
 * OWN-102(2)). Codex on #449 at 6b1e605.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('possessive shares and a restated record total (OD-79, Codex on #449 at 6b1e605)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 120_000,
  };
  it.each([
    [
      'another payer clearing her remaining balance',
      'No, sold 3 caps at 50k not 40k. Ada has cleared her remaining balance for the wigs',
    ],
    ['another payer paying his balance', 'No, sold 3 caps at 50k not 40k. Musa paid his balance'],
    [
      'another payer clearing a remaining balance with no article',
      'No, sold 3 caps at 50k not 40k. Ada cleared remaining balance',
    ],
    [
      'another payer settling their outstanding balance',
      'No, sold 3 caps at 50k not 40k. Ada settled their outstanding balance',
    ],
    ['a total after another record', 'Sorry, sold 3 shoes at 50k, total 150k'],
    ['a price after another record', 'Sorry, spent 40k on diesel. Price is 50k'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the held customer clearing her remaining balance',
      'No, sold 3 caps at 50k not 40k. Bola cleared her remaining balance',
    ],
    ['she paid her balance', 'No, sold 3 caps at 50k not 40k. She paid her balance'],
    ['a restated sale with its own total', 'Sorry, sold 3 caps at 50k, total 150k'],
    ['a restated sale with its total in a sentence', 'Sorry, sold 3 caps at 50k. Total is 150k'],
    ['a restated sale with its amount', 'No, sold 3 caps at 50k, amount 150k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });

  const fuelForGenerator = {
    intent: 'RecordExpense',
    description: 'fuel for generator',
    amount: 5_000,
  };
  it('a total after another record sharing only a joining word is the correction (Codex on #449 at 717f688)', () => {
    expect(
      correctionCarriesAnotherRecord('Sorry, bought diesel for 5k. Amount is 6k', fuelForGenerator),
    ).toBe(true);
  });
  it('the expense restated with its own word keeps its own amount', () => {
    expect(
      correctionCarriesAnotherRecord('Sorry, spent 5k on fuel. Amount is 6k', fuelForGenerator),
    ).toBe(false);
  });
  it.each([
    [
      'the held customer has not paid the balance',
      'No, sold 3 caps at 50k not 40k. Bola has not paid the balance',
    ],
    ["she hasn't paid the rest", "No, sold 3 caps at 50k not 40k. She hasn't paid the rest"],
  ])('%s is one correction (Codex on #449 at 717f688)', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it("a negated share leaves the record's payment to a later payment, which is still checked", () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, sold 3 caps at 50k not 40k. Bola has not paid the balance. Ada paid 40k cash',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});
