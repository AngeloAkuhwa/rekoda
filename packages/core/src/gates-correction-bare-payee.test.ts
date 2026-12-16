/**
 * A bare share paid to someone else ("Bola paid balance to Ada") and the merchant settling a share
 * beside a sale ("I settled the balance") (OD-79, OWN-102(2)). Codex on #449 at 1c93b10; the
 * earlier bare-share cases are in `gates-correction-bare-share.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a bare share paid elsewhere and a share the merchant settles (OD-79, Codex on #449 at 1c93b10)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    [
      'a bare balance paid to someone else',
      'No, sold 3 caps at 50k not 40k. Bola paid balance to Ada',
    ],
    [
      'a bare remainder settled to someone else',
      'No, sold 3 caps at 50k not 40k. Bola settled remainder to Ada',
    ],
    ['the merchant settling the balance', 'No, sold 3 caps at 50k not 40k. I settled the balance'],
    ['the merchant clearing the balance', 'No, sold 3 caps at 50k not 40k. We cleared the balance'],
    ['the merchant settling a bare balance', 'No, sold 3 caps at 50k not 40k. I settled balance'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'a bare balance paid to the merchant',
      'No, sold 3 caps at 50k not 40k. Bola paid balance to me',
    ],
    [
      'the held customer settling the balance',
      'No, sold 3 caps at 50k not 40k. Bola settled the balance',
    ],
    [
      'the held customer paying a bare balance',
      'No, sold 3 caps at 50k not 40k. Bola paid balance',
    ],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
