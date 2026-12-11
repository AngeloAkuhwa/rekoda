/**
 * A share named with no article ("Ada paid balance") and a settling verb with a figure as the held
 * record's own payment ("Bola settled 40k") (OD-79, OWN-102(2)). Codex on #449 at 8fde975.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a bare share and a settled figure (OD-79, Codex on #449 at 8fde975)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it.each([
    ['another payer paying balance', 'No, sold 3 caps at 50k not 40k. Ada paid balance'],
    [
      'another payer clearing off balance',
      'No, sold 3 caps at 50k not 40k. Ada cleared off balance',
    ],
    ['another payer settling remainder', 'No, sold 3 caps at 50k not 40k. Ada settled remainder'],
    ['another payer settling a figure', 'No, sold 3 caps at 50k not 40k. Ada settled 40k'],
    [
      'a second payment after a settled figure',
      'No, sold 3 caps at 50k not 40k. Bola settled 40k. Bola paid 40k cash',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['the held customer paying balance', 'No, sold 3 caps at 50k not 40k. Bola paid balance'],
    ['she paid balance', 'No, sold 3 caps at 50k not 40k. She paid balance'],
    ['the held customer settling a figure', 'No, sold 3 caps at 50k not 40k. Bola settled 40k'],
    ['she cleared a figure', 'No, sold 3 caps at 50k not 40k. She cleared 40k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
