/**
 * A sale's discount stated with "gave" ("I gave her 4k discount") is a field of the sale, not
 * another record (OD-79, OWN-102(2); `discount-1` in the AI eval dataset). Codex on #449 at f95dd93.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

describe('a discount given on the sale (OD-79, Codex on #449 at f95dd93)', () => {
  const capsToBola = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    discount: 4_000,
  };
  it.each([
    ['gave her a discount', 'No, sold 3 caps at 50k not 40k. I gave her 4k discount'],
    ['gave a discount of', 'No, sold 3 caps at 50k not 40k. I gave a discount of 4k'],
    ['gave Bola a discount', 'No, sold 3 caps at 50k not 40k. I gave Bola 4k discount'],
    ['discount 4k (already accepted)', 'No, sold 3 caps at 50k not 40k. Discount 4k'],
  ])('%s is one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it.each([
    ['gave someone money', 'No, sold 3 caps at 50k not 40k. I gave Ada 4k'],
    ['gave someone else a discount and goods', 'No, sold 3 caps at 50k not 40k. I gave Ada 2 caps'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});
