/**
 * The open Codex threads on #449 at e27d18b (OD-79, OWN-102(2)). The fail-open one first: a closing
 * at the end of the message ("… also bought rice. Thanks") let everything before it pass as
 * "nothing more", so a corrected part-payment head or a customer change could silently drop another
 * instruction. Only punctuation and closings may follow the correction. Then two corrections that
 * were asked about although they state nothing else: a stance adverb before a follow-up payer
 * ("Bola actually paid 30k") and a held product whose name holds a record verb ("order books").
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
const orderBooksSale = {
  ...capsToBola,
  items: [{ name: 'order books', quantity: 3, unitPrice: 40_000 }],
};

describe('a closing only ends a correction when nothing else precedes it (Codex on #449 at e27d18b)', () => {
  it.each([
    'No, Bola paid 40k deposit not 30k, also bought rice. Thanks',
    'No, Bola paid 40k deposit not 30k, also bought rice, please',
    'No, she paid 40k deposit not 30k and bought rice. Thank you',
    'No, sold 3 caps at 40k and change customer to Ada, also bought rice. Thanks',
  ])('another instruction before the closing is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(true);
  });
  it.each([
    'No, Bola paid 40k deposit not 30k. Thanks',
    'No, Bola paid 40k deposit not 30k, thank you',
    'No, Bola paid 40k deposit not 30k!',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(false);
  });
});

describe('a stance adverb before a follow-up payer (Codex on #449 at e27d18b)', () => {
  it.each([
    'No, 4 not 3. Bola actually paid 30k',
    'No, 4 not 3. Bola really paid 30k',
    'No, 4 not 3. She actually paid 30k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(false);
  });
  it.each(['No, 4 not 3. Ada actually paid 30k', 'No, 4 not 3. Ada really paid 30k'])(
    'another payer is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(true);
    },
  );
});

describe('a held product name that holds a record verb, as the subject (Codex on #449 at e27d18b)', () => {
  it.each(['No, the order books sold were 4 not 3', 'No, order books sold were 4 not 3'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, orderBooksSale, ['Bola'])).toBe(false);
    },
  );
  it('other goods sold are still another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, the order books sold were 4 not 3. Sold 2 caps at 5k',
        orderBooksSale,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

describe('a stance adverb never hides the former customer paying after a customer change (independent review of #449 at e88a8a4)', () => {
  it.each([
    'No, customer is Ada, Bola actually paid 30k',
    'No, change customer to Ada. Bola actually paid 30k',
    'No, customer is Ada, Bola has actually paid 30k',
    'No, customer is Ada, Bola actually already paid 30k',
    'No, change customer to Ada. Bola actually paid 30k. Thanks',
    'No, customer is Ada, Bola really received 30k',
  ])('%s is another record', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBolaPaid, ['Bola'])).toBe(true);
  });
});
