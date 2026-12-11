/**
 * Bounded review of #449 at e354c3a (OD-79, OWN-102(2)). Failed open: another party paying by a
 * channel after a named-customer correction ("Ada is using transfer to pay 40k") was not counted,
 * so the correction could replace the held sale and drop Ada's payment.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: null,
};

describe('OD-79, bounded review of #449 at e354c3a', () => {
  it.each([
    [
      '"is using transfer to pay"',
      'No, Bola bought 4 caps not 3. Ada is using transfer to pay 40k',
    ],
    ['"used cash to pay"', 'No, Bola bought 4 caps not 3. Ada used cash to pay 40k'],
    ['"is taking pos to pay"', 'No, Bola bought 4 caps not 3. Ada is taking pos to pay 40k'],
  ])('another party %s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a quantity-only correction', 'No, Bola bought 4 caps not 3'],
    [
      'the held customer paying by transfer',
      'No, Bola bought 4 caps not 3. Bola paid 40k by transfer',
    ],
    [
      'the held customer using transfer to pay',
      'No, Bola bought 4 caps not 3. Bola is using transfer to pay 40k',
    ],
  ])('control: %s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
