/**
 * Two comma-labelled parties that carried another record past the gate (OD-79, OWN-102(2)). Codex
 * on #449 at ba23d11; each failed open, so the other record would have been dropped.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at ba23d11', () => {
  it.each([
    [
      'a relative payment by a comma-labelled payer',
      'No, Bola bought 4 caps not 3. Ada, paid the balance',
    ],
    [
      'a relative payment by a colon-labelled payer',
      'No, Bola bought 4 caps not 3. Ada: paid the balance',
    ],
    [
      'a receipt by a comma-labelled receiver',
      'No, Bola bought 4 caps not 3. Ada, received 40k cash',
    ],
    [
      'a receipt by a colon-labelled receiver',
      'No, Bola bought 4 caps not 3. Ada: received 40k cash',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the held customer paying the balance, comma-labelled',
      'No, Bola bought 4 caps not 3. Bola, paid the balance',
    ],
    [
      'a filler word before a relative payment',
      'No, Bola bought 4 caps not 3. Yes, paid the balance',
    ],
    ['a filler word before a receipt', 'No, Bola bought 4 caps not 3. Yes, received 40k cash'],
    ['an apology before a receipt', 'No, Bola bought 4 caps not 3. Sorry, received 40k cash'],
    ['a receipt with no subject', 'No, Bola bought 4 caps not 3. Received 40k cash'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
