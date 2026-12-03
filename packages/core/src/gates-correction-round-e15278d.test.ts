/**
 * A completed settlement worded with a gerund, and a purpose after a bare payment method's comma
 * (OD-79, OWN-102(2)). Codex on #449 at e15278d.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at e15278d', () => {
  it.each([
    [
      'a completed settlement worded with a gerund',
      'No, 6k not 5k. Ada finished settling the balance',
    ],
    [
      'a completed clearing worded with a gerund',
      'No, 6k not 5k. Ada finished clearing the balance',
    ],
    ['a settlement gerund with a figure', 'No, 6k not 5k. Ada was settling 3k'],
    [
      'a purpose after a bare comma-separated payment method',
      'No, 6k not 5k. I paid 6k not 5k cash, for diesel',
    ],
    [
      'a purpose after a bare comma-separated transfer',
      'No, 6k not 5k. I paid 6k not 5k transfer, for diesel',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    [
      'the same purpose after a bare comma-separated payment method',
      'No, 6k not 5k. I paid 6k not 5k cash, for transport',
    ],
    ['a bare payment method alone', 'No, 6k not 5k. I paid 6k not 5k cash'],
    ['a bare payment method alone after a comma', 'No, 6k not 5k. I paid 6k not 5k, cash'],
    ['a bare correction', 'No, 6k not 5k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
});
