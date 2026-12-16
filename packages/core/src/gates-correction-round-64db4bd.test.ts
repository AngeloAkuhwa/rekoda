/**
 * Debt-settlement wording ("Ada cleared her debt") and a purpose after a corrected payment's
 * correcting phrase ("I paid 6k not 5k for diesel") (OD-79, OWN-102(2)). Codex on #449 at 64db4bd.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const transport = { intent: 'RecordExpense', amount: 5_000, description: 'transport' };

describe('OD-79, Codex on #449 at 64db4bd', () => {
  it.each([
    ['her debt', 'No, 6k not 5k. Ada cleared her debt'],
    ['the debt', 'No, 6k not 5k. Ada settled the debt'],
    ['his debt, paid', 'No, 6k not 5k. Musa paid his debt'],
    ['a purpose after the correcting phrase', 'No, 6k not 5k. I paid 6k not 5k for diesel'],
    ['a purpose "on" after the correcting phrase', 'No, 6k not 5k. I paid 6k not 5k on diesel'],
    ['a purpose after a method', 'No, I paid 6k not 5k cash for diesel'],
  ])('%s beside an expense is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(true);
  });
  it.each([
    ['the held purpose after the correcting phrase', 'No, I paid 6k not 5k for transport'],
    ['a time after the correcting phrase', 'No, I paid 6k not 5k on Monday'],
    ['a plain corrected payment', 'No, I paid 6k not 5k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, transport, [])).toBe(false);
  });
});
