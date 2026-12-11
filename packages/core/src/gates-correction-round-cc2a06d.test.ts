/**
 * The open Codex threads on #449 at cc2a06d (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: 40_000,
};
const anonymousCaps = {
  intent: 'RecordSale',
  customer: null,
  items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  reportedPayment: null,
};
const payment = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 40_000,
};
const withItem = (name: string) => ({
  ...anonymousCaps,
  items: [{ name, quantity: 3, unitPrice: 50_000 }],
});

describe('the supplier named as payee is offered for the match-key lookup (Codex on #449 at cc2a06d)', () => {
  it.each([
    ['No, I bought 12 ankara not 10. I paid 50k to Musa', 'Musa'],
    ['No, bought 12 ankara not 10. I paid 50k to Musa Bello', 'Musa Bello'],
  ])('%s offers %s', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('a "from" name is still offered first', () => {
    expect(supplierMentionsIn('No, bought 12 ankara from Ade not 10. Paid 50k to Musa')[0]).toBe(
      'Ade',
    );
  });
});

describe('a field correction after a comma-led method (Codex on #449 at cc2a06d)', () => {
  it.each([
    'No, she paid 50k, cash, not 40k, price 60k not 50k',
    'No, she paid 50k, cash, not 40k. Price 60k not 50k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, she paid 50k, cash, not 40k, price 60k not 50k and bought rice for 5k',
    'No, she paid 50k, cash, not 40k, rent 6k',
    'No, she paid 50k, cash, not 40k. Tunde paid 30k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('the amount as subject of a passive receipt (Codex on #449 at cc2a06d)', () => {
  it.each([
    'No, the amount received was 50k not 40k',
    'No, amount received was 50k not 40k',
    'No, the amount received is 50k not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, payment, ['Bola'])).toBe(false);
  });
  it.each([
    'No, the amount received was 50k not 40k and bought rice for 5k',
    'No, the amount Tunde received was 50k not 40k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, payment, ['Bola'])).toBe(true);
  });
});

describe("punctuation within the held product's name (Codex on #449 at cc2a06d)", () => {
  it.each([
    ['caps (red)', 'No, I sold 4 caps (red) not 3'],
    ['rice & beans', 'No, I sold 4 rice & beans not 3'],
    ['rice/beans', 'No, I sold 4 rice/beans not 3'],
  ])('beside %s, %s is one correction', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, withItem(name))).toBe(false);
  });
  it.each([
    ['caps (red)', 'No, I sold 4 caps (blue) not 3'],
    ['caps (red)', 'No, I sold 4 caps (red) not 3 and bought rice for 5k'],
    ['rice & beans', 'No, I sold 4 rice & yam not 3'],
    ['caps', 'No, I sold 4 caps (red) not 3'],
  ])('beside %s, another product or more is still asked about: %s', (name, text) => {
    expect(correctionCarriesAnotherRecord(text, withItem(name))).toBe(true);
  });
});

describe('a time qualifier after counted goods (Codex on #449 at cc2a06d)', () => {
  it.each([
    'No, I sold 4 caps on Monday not 3',
    'No, I sold 4 caps last month not 3',
    'No, I sold 4 caps yesterday evening not 3',
    'No, I sold 4 caps yesterday not 3',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, anonymousCaps)).toBe(false);
  });
  it.each([
    'No, I sold 4 caps on Monday not 3 and bought rice for 5k',
    'No, I sold 4 shoes on Monday not 3',
    'No, I sold 4 caps on Monday bags not 3',
  ])('another item or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, anonymousCaps)).toBe(true);
  });
});

describe('independent review of #449 at a5e2049', () => {
  it.each(['No, I sold 4 caps Sunday not 3', 'No, I sold 4 caps Monday not 3'])(
    'a bare weekday, which may be a name, is still asked about: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, anonymousCaps)).toBe(true);
    },
  );
  it('a promise to pay is no payee offered for the lookup', () => {
    expect(supplierMentionsIn('No, I bought 12 ankara not 10. I will pay 20k to Musa')).toEqual([]);
  });
});
