/**
 * The open Codex threads on #449 at f6131e7 (OD-79, OWN-102(2)). The fail-open one first: a
 * verbless added clause counting half of another item ("and half a bag of rice") was not seen as
 * another record, so a replacement could silently drop it. Its "paid half" share neighbours stay one
 * correction.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 0,
};
const capsToBolaPaid = { ...capsToBola, reportedPayment: 30_000 };

describe('half of another item in a verbless added clause (Codex on #449 at f6131e7)', () => {
  it.each([
    'No, Bola bought 4 caps not 3 and half a bag of rice',
    'No, Bola bought 4 caps not 3 and half a bag',
    'No, Bola bought 4 caps not 3, half a bag of rice',
    'No, 4 not 3 and half a bag of rice',
    'No, Bola bought 4 caps not 3 and a bag of rice',
  ])('another record is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
  it.each(['No, Bola bought 4 caps not 3', 'No, 4 not 3'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each(['No, she paid 40k not 30k', 'No, she paid 40k not 30k and half now'])(
    'a share of the payment is not another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, [])).toBe(false);
    },
  );
});
