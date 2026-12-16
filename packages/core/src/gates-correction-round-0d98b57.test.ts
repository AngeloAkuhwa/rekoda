/**
 * The open Codex threads on #449 at 0d98b57 (OD-79, OWN-102(2)). Each over-asked: a single
 * correction was read as carrying another record, so the merchant was asked and the wrong draft
 * stayed. Each "more after it" case keeps another record asked about.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000, category: 'fuel' };
const shopGenerator = {
  intent: 'RecordExpense',
  description: "fuel for the shop's generator",
  amount: 5_000,
  category: 'fuel',
};
const generatorParen = {
  intent: 'RecordExpense',
  description: 'fuel (generator)',
  amount: 5_000,
  category: 'fuel',
};
const paymentFromBola = {
  intent: 'RecordPayment',
  customer: { kind: 'mention', mention: 'Bola' },
  amount: 40_000,
};

describe('"and not" inside the correcting pair (Codex on #449 at 0d98b57)', () => {
  it.each([
    'No, I spent 6k on fuel and not 5k',
    'No, I spent 6k on fuel, and not 5k',
    'No, I spent 6k on fuel and not 5k.',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel and not 5k and bought rice for 3k',
    'No, I spent 6k on fuel and not 5k. Rent 5k',
    'No, I spent 6k on fuel and not 5k, sold 2 caps to Ada for 9k',
  ])('more is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuel)).toBe(true);
  });
});

describe('"got" as the receipt of a held customer payment (Codex on #449 at 0d98b57)', () => {
  it.each([
    'No, I got 50k from Bola not 40k',
    'No, I got 50k from Bola not 40k.',
    'No, we got 50k from Bola not 40k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(false);
  });
  it.each([
    'No, I got 50k from Ada not 40k',
    'No, I got 50k from Bola not 40k and bought rice for 3k',
    'No, I got 50k from Bola not 40k. Got 20k from Ada',
    'No, I got 50k from Bola not 40k. Rent 5k',
  ])('more, or another payer, is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, paymentFromBola, ['Bola'])).toBe(true);
  });
});

describe('a punctuated stored purpose after an active spend (Codex on #449 at 0d98b57)', () => {
  it.each([
    "No, I spent 6k on fuel for the shop's generator not 5k",
    'No, I spent 6k on fuel for the shop’s generator not 5k',
    "No, I paid 6k for fuel for the shop's generator not 5k",
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, shopGenerator)).toBe(false);
  });
  it('No, I spent 6k on fuel (generator) not 5k is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, I spent 6k on fuel (generator) not 5k', generatorParen),
    ).toBe(false);
  });
  it.each([
    "No, I spent 6k on fuel for the shop's generator not 5k and bought rice",
    "No, I spent 6k on fuel for the shop's generator not 5k. Rent 5k",
    "No, I spent 6k on fuel for the shop's generator and rice not 5k",
    'No, I spent 6k on fuel for the shop s generator rice not 5k',
  ])('more, or another purpose, is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, shopGenerator)).toBe(true);
  });
  it('another parenthesised purpose is still asked about', () => {
    expect(
      correctionCarriesAnotherRecord('No, I spent 6k on fuel (rice) not 5k', generatorParen),
    ).toBe(true);
  });
});
