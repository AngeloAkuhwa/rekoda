/**
 * The open Codex threads on #449 at d386adb (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const paymentFromBola = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 40_000,
};
const capsToLongName = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola Ade Ige Okafor' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};

describe('a spaced currency mark after "and not" (Codex on #449 at d386adb)', () => {
  it.each([
    'No, I spent 6k on fuel and not ₦ 5,000',
    'No, I spent 6k on fuel and not N 5,000',
    'No, I spent 6k on fuel and not N5,000',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel and not ₦ 5,000 and bought rice for 3k',
    'No, I spent 6k on fuel and not ₦ 5,000. Rent 5k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('"got" before an N or spaced ₦ amount (Codex on #449 at d386adb)', () => {
  it.each([
    'No, I got N50000 from Bola not N40000',
    'No, I got ₦ 50000 from Bola not ₦ 40000',
    'No, I got N 50,000 from Bola not N 40,000',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, I got N50000 from Ada not N40000',
    'No, I got ₦ 50000 from Bola not ₦ 40000. Got N20000 from Ada',
    'No, I got N50000 from Bola not N40000 and bought rice for 3k',
  ])('more, or another payer, is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(true);
  });
});

describe('a held customer name of four or more words (Codex on #449 at d386adb)', () => {
  it.each([
    'No, it was Ada not Bola Ade Ige Okafor. Ada paid 40k cash',
    'No, it was Ada, not Bola Ade Ige Okafor. Ada paid 40k cash',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToLongName, ['Bola Ade Ige Okafor'])).toBe(
      false,
    );
  });
  it.each([
    'No, it was Ada not Bola Ade Ige Okafor. Bola Ade Ige Okafor paid 40k cash',
    'No, it was Ada not Bola Ade Ige Okafor. Tunde paid 40k cash',
    'No, it was Ada not Bola Ade Ige Okafor. Ada paid 40k cash and bought rice for 3k',
  ])('another payer or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToLongName, ['Bola Ade Ige Okafor'])).toBe(
      true,
    );
  });
});

describe('"worth" before the corrected expense amount (Codex on #449 at d386adb)', () => {
  it.each([
    'No, I bought fuel worth 6k not 5k',
    'No, I bought the fuel worth 6k not 5k',
    'No, bought fuel worth 6k not 5k.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I bought diesel worth 6k not 5k',
    'No, I bought fuel worth 6k not 5k and rice worth 3k',
    'No, I bought fuel worth 6k not 5k. Rent 5k',
  ])('another item or more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});
