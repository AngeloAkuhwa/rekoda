/**
 * The open Codex threads on #449 at 31a51cd (OD-79, OWN-102(2); owner instruction of 4 Dec 2026,
 * "fix all open comments on 449"). Both failed closed: a single-record correction was asked about as
 * though it carried another record. They are now one correction, and the neighbouring shapes that do
 * carry another record are pinned beside them so the fixes cannot fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord, supplierMentionsIn } from './gates.js';

const generatorFuel = { intent: 'RecordExpense', description: 'fuel', amount: 5_000 };
const ankaraFromThreeBrothers = {
  intent: 'RecordPurchase',
  supplierMention: '3 Brothers',
  description: 'ankara',
  amount: 30_000,
  productMention: 'ankara',
  quantity: 3,
};

describe('an abbreviated figure before a subjectless share paid (Codex on #449 at 31a51cd)', () => {
  it.each([
    'Sorry, bought fuel for 6k, paid in full',
    'Sorry, bought fuel for ₦6k, paid in full',
    'Sorry, bought fuel for N6k, paid in full',
    'Sorry, bought fuel for 6,000, paid in full',
    'Sorry, bought fuel for 6000, paid in full',
    'Sorry, bought fuel for 6k, I paid in full',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
  });
  it.each([
    'Sorry, bought fuel for 6k, customer paid me in full',
    'Sorry, bought fuel for 6k, received the balance',
    'Sorry, bought fuel for 6k, Ada paid in full',
    'Sorry, bought fuel for 6k, she paid the rest',
  ])('money coming in is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
});

describe('a stored supplier name that starts with a figure (Codex on #449 at 31a51cd)', () => {
  it.each([
    ['No, I bought 4 ankara from 3 Brothers not 3', '3 Brothers'],
    ['No, I bought 4 ankara from Musa 2000 Ventures not 3', 'Musa 2000 Ventures'],
    ['No, I paid 40k to 3 Brothers not 30k', '3 Brothers'],
  ])('%s offers %s to the supplier match', (text, name) => {
    expect(supplierMentionsIn(text)).toContain(name);
  });
  it('a name with no figure is offered as before', () => {
    expect(supplierMentionsIn('No, I bought 4 ankara from Musa not 3')).toContain('Musa');
  });
  it.each(['No, I bought 4 ankara from 3 Brothers not 3'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromThreeBrothers, [])).toBe(false);
  });
  it.each([
    'No, I bought 4 ankara from 3 Brothers not 3. Rent 5k',
    'No, I bought 4 ankara from 3 Brothers not 3 and 5 lace from Tunde',
    'No, I bought 4 ankara from Tunde not 3',
  ])('another supplier or record is still asked about: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, ankaraFromThreeBrothers, [])).toBe(true);
  });
});

/* Independent review of #449 at 2e49c23: a payer or record named before a suffixed figure is no
 * figure that ends the record, and money paid back to the merchant is still money coming in. */
describe('a payer before a suffixed figure, or money paid to the merchant (independent review of #449 at 2e49c23)', () => {
  it.each([
    'No, fuel was 6k. Ada 10k paid the rest',
    'No, fuel was 6k; Bola 10k paid the balance',
    'Sorry, bought fuel for 6k, Ada 6k paid the rest',
    'Sorry, bought fuel for 6k. Rent 10k paid in full',
    'Sorry, bought fuel for 6k, rent N10k paid the rest',
    'Sorry, bought fuel for 6k, Customer 10m paid the balance',
    'No 6k not 5k. Mama Ngozi ₦10k paid the rest',
    'Sorry, bought fuel for 6k, paid the balance to me',
    'Sorry, bought fuel for 6k, paid the rest into my account',
    'Sorry, bought fuel for 6k, paid the rest to my account',
    'Sorry, bought fuel for 6k, paid the rest back to me',
    'Sorry, bought fuel for 6k, paid the rest to us',
    'Sorry, bought fuel for 6k, transferred the balance to me',
    'Sorry, bought fuel for 6k, sent the balance to my account',
    'Sorry, bought fuel for 6k, paid half back',
    'Sorry, bought fuel for 6k, paid the rest back',
    'Sorry, bought fuel for 6k, settled the balance to me',
    'Sorry, bought fuel for 6,000, paid the balance to me',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
  it.each([
    'Sorry, bought fuel for 6k, paid in full',
    'No, fuel was 6k, paid in full',
    'Sorry, bought fuel for 6k, paid the rest to the station',
  ])('%s is still one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
  });
});

describe('a figured run never crowds out a punctuated supplier name (independent review of #449 at 2e49c23)', () => {
  it('offers the punctuated name after a long figured run', () => {
    expect(
      supplierMentionsIn(
        'No, I bought 4 ankara from 2 bales of cloth at the market yesterday morning and evening too, from Musa (Nig) Ltd not 3',
      ),
    ).toContain('Musa (Nig) Ltd');
  });
});

/* Verification review of #449 at d0dd3de: the wider reading of money paid to the merchant is for a
 * record that pays money out only; a sale's own "I paid … back" is money going out. A payer or record
 * before a lead word and a suffixed figure is still that payer. "back" or a destination that is not
 * the share's own is not money coming in. */
describe('the merchant paying a share out beside a sale (verification review of #449 at d0dd3de)', () => {
  const sale = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  };
  it.each([
    'No, 4 caps not 3. I paid the rest back',
    'No, 4 caps not 3. We paid the rest back',
    'No, 4 caps not 3. I paid half back',
    'No, 4 caps not 3. I settled the balance back',
    'No, 4 caps not 3. I paid the rest of the loan back',
    'No, 4 caps not 3. I paid the rest to my bank',
    'No, 4 caps not 3. I paid the balance, will come back',
    'No, 4 caps not 3. I paid the rest into my account',
    'No, 4 caps not 3. I transferred the balance to my account',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, sale, ['Bola'])).toBe(true);
  });
});

describe('a payer or record before a lead word and a figure (verification review of #449 at d0dd3de)', () => {
  it.each([
    'Sorry, bought fuel for 6k, rent at 10k paid in full',
    'Sorry, bought fuel for 6k, rent of 10k paid in full',
    'Sorry, bought fuel for 6k, salary of 10k paid in full',
    'Sorry, bought fuel for 6k, Rent is 10k paid in full',
    'Sorry, bought fuel for 6k, rent was N10k paid the balance',
    'Sorry, bought fuel for 6k, Ada was 10k paid the rest',
    'Sorry, bought fuel for 6k, Ada for 10k paid the rest',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
  it.each([
    'Sorry, bought fuel for 6k, paid in full',
    'No, fuel was 6k, paid in full',
    'No, it was 6k, paid in full',
  ])('%s is still one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
  });
});

describe('"back" or a destination that is not the share\'s own (verification review of #449 at d0dd3de)', () => {
  it.each([
    'No, fuel was 6k. I paid the rest, will come back tomorrow',
    'No, fuel was 6k. Paid in full and drove back',
    'No, fuel was 6k. Paid the balance, back to work',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
  });
});

/* Review of #449 at 1bb85a4: money paid to the merchant worded with "fully", "completely" or "the
 * outstanding", or with a stop before "back to me", is still money coming in. */
describe('more ways of paying a share to the merchant beside money out (review of #449 at 1bb85a4)', () => {
  it.each([
    'Sorry, bought fuel for 6k, paid fully to me',
    'No, fuel was 6k, settled fully into my account',
    'No, fuel was 6k, transferred completely back to me',
    'No, fuel was 6k, paid the outstanding to me',
    'No, fuel was 6k, paid the rest, back to me',
    'No, fuel was 6k, paid the rest. Back to me',
    'No, fuel was 6k, paid it all back to me',
  ])('%s is asked about', (text) => {
    expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(true);
  });
  it.each(['No, fuel was 6k, paid in full, back to work', 'No, fuel was 6k, paid fully'])(
    '%s is still one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, generatorFuel, [])).toBe(false);
    },
  );
});
