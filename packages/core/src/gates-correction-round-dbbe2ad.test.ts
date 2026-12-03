/**
 * A purpose after a comma-separated payment method, and a receipt worded with a gerund (OD-79,
 * OWN-102(2)). Codex on #449 at dbbe2ad.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at dbbe2ad', () => {
  it.each([
    [
      'a purpose after a comma-separated payment method',
      'No, 6k not 5k. I paid 6k not 5k by cash, for diesel',
    ],
    [
      'a purpose after a comma-separated "in cash"',
      'No, 6k not 5k. I paid 6k not 5k in cash, for diesel',
    ],
    [
      'a completed receipt worded with a gerund',
      'No, 6k not 5k. I finished receiving the balance from Ada',
    ],
    ['a receipt worded with a gerund and a figure', 'No, 6k not 5k. I was receiving 3k from Ada'],
    [
      'a collection worded with a gerund',
      'No, 6k not 5k. I finished collecting the balance from Ada',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    [
      'the same purpose after a comma-separated payment method',
      'No, 6k not 5k. I paid 6k not 5k by cash, for transport',
    ],
    ['a payment method alone after a comma', 'No, 6k not 5k. I paid 6k not 5k, by cash'],
    ['a payment method alone', 'No, 6k not 5k. I paid 6k not 5k by cash'],
    ['a bare correction', 'No, 6k not 5k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
});
