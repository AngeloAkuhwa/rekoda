/**
 * A comma-labelled receiver of a share with no figure carried another record past the gate (OD-79,
 * OWN-102(2)). Codex on #449 at 995cc9c; it failed open, so the receipt would have been dropped.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('OD-79, Codex on #449 at 995cc9c', () => {
  it.each([
    [
      'the held customer, comma-labelled, receiving the balance',
      'No, Bola bought 4 caps not 3. Bola, received the balance',
    ],
    [
      'another name, comma-labelled, receiving the balance',
      'No, Bola bought 4 caps not 3. Ada, received the balance',
    ],
    [
      'the held customer, colon-labelled, receiving the balance',
      'No, Bola bought 4 caps not 3. Bola: received the balance',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['the merchant receiving the balance', 'No, Bola bought 4 caps not 3. I received the balance'],
    [
      'a receipt of the balance with no subject',
      'No, Bola bought 4 caps not 3. Received the balance',
    ],
    ['a filler word before the receipt', 'No, Bola bought 4 caps not 3. Yes, received the balance'],
    ['an apology before the receipt', 'No, Bola bought 4 caps not 3. Sorry, received the balance'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
