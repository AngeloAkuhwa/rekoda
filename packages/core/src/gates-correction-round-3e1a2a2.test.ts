/**
 * A payment purpose after a comma-separated time qualifier, and a relative payment worded with
 * "paying" (OD-79, OWN-102(2)). Codex on #449 at 3e1a2a2.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at 3e1a2a2', () => {
  it.each([
    [
      'a purpose after a comma-separated time qualifier',
      'No, 6k not 5k. I paid 6k not 5k today, for diesel',
    ],
    [
      'a purpose after a comma-separated "yesterday"',
      'No, 6k not 5k. I paid 6k not 5k yesterday, for diesel',
    ],
    ['"finished paying the balance"', 'No, 6k not 5k. Ada finished paying the balance'],
    ['"is paying the balance"', 'No, 6k not 5k. Ada is paying the balance'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    [
      'the same purpose after a time qualifier',
      'No, 6k not 5k. I paid 6k not 5k today, for transport',
    ],
    ['a time qualifier alone', 'No, 6k not 5k. I paid 6k not 5k today'],
    ['a plain correction', 'No, transport was 6k not 5k'],
    ['a bare correction', 'No, 6k not 5k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
});

describe('OD-79, a party after a comma-separated time qualifier (same class as 3e1a2a2)', () => {
  const caps = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it('a payment from someone else after "today," is another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, I received 50k not 40k today, from Ada', caps, ['Bola']),
    ).toBe(true);
  });
  it('a payment from the held customer after "today," is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, I received 50k not 40k today, from Bola', caps, ['Bola']),
    ).toBe(false);
  });
});
