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

/* A run of repeated methods is read in linear time (independent review of #449 at 69f940d: "bank
 * transfer" read as both one channel and "bank" then "transfer" made "Paid" or "It was" followed by
 * " by bank transfer" sixteen times take about 2 s). */
describe('a long run of repeated payment methods (independent review of #449 at 69f940d)', () => {
  const sale = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const runs = [
    ' by bank transfer',
    ' with my bank transfer',
    ' via bank card',
    ' by bank cash',
    ' through zenith bank',
    ' by bank',
  ];
  const leads = ['Paid', 'It was', 'The payment was', 'I paid it'];
  it.each(runs.flatMap((run) => leads.map((lead) => [lead, run] as const)))(
    '%s then%s repeated is answered quickly',
    (lead, run) => {
      for (const draft of [generatorFuel, sale]) {
        const text = `No, I spent 6k on fuel not 5k. ${lead}${run.repeat(18)} x`;
        const started = performance.now();
        expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
        expect(performance.now() - started).toBeLessThan(250);
      }
    },
  );
});
