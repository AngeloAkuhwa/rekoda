/**
 * A party named after a corrected payment's correcting phrase ("I received 50k not 40k from Ada")
 * (OD-79, OWN-102(2)). Codex on #449 at f95dd93.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a party after a corrected payment (OD-79, Codex on #449 at f95dd93)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    [
      'received from someone else',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k from Ada',
    ],
    ['paid to someone else', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k to Ada'],
    ['received from someone else, opening', 'No, I received 50k not 40k from Ada'],
    [
      'received from someone else, before the move (already caught)',
      'No, sold 3 caps at 50k not 40k. I received 50k from Ada not 40k',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'received from the held customer',
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k from Bola',
    ],
    ['received from her', 'No, sold 3 caps at 50k not 40k. I received 50k not 40k from her'],
    ['paid to the merchant', 'No, sold 3 caps at 50k not 40k. Bola paid 50k not 40k to me'],
    ['paid to my account', 'No, Bola paid 50k not 40k to my account'],
    ['paid by transfer', 'No, Bola paid 50k not 40k by transfer'],
    ['a plain corrected payment', 'No, sold 3 caps at 50k not 40k. I received 50k not 40k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
