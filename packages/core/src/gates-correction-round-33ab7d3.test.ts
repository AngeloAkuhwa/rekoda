/**
 * The open Codex thread on #449 at 33ab7d3 (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). It failed closed: a correction followed by a sentence that only
 * says how the record's own payment was made ("It was cash") was asked about as though it carried
 * another record. It is now one correction, and the neighbouring shapes that do carry another record
 * are pinned beside it so the fix cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const generatorFuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };

describe("a sentence that only names the record's own payment method (Codex on #449 at 33ab7d3)", () => {
  it.each([
    'No, I spent 6k on fuel, not 5k. It was cash',
    'No, I spent 6k on fuel not 5k. It was cash',
    'No, I spent 6k on fuel not 5k. It was by transfer',
    'No, I spent 6k on fuel not 5k. It was paid in cash',
    'No, I spent 6k on fuel not 5k. The payment was by transfer',
    'No, I spent 6k on fuel not 5k. It was cash, thanks',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel not 5k. It was 2k cash',
    'No, I spent 6k on fuel not 5k. It was cash from Ada',
    'No, I spent 6k on fuel not 5k. It was cash for rent',
    'No, I spent 6k on fuel not 5k. It was cash. Rent 5k',
    'No, I spent 6k on fuel not 5k. It was rice',
    'No, I spent 6k on fuel not 5k. Ada was cash',
  ])('a figure, party, purpose or record of its own is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
});
