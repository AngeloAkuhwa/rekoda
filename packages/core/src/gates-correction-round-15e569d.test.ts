/**
 * CodeRabbit on #449 at 92811e4 and Codex on #449 at 15e569d (OD-79, OWN-102(2)).
 *
 * Failing open (another record was waved through as the draft's own correction):
 * - a payment to "my business partner" is someone else's, not the merchant's ("my business");
 * - the previous customer paying after a customer correction ("it was Ada not Bola. Bola paid 40k")
 *   is another record: the payment belongs to the corrected sale's customer only;
 * - a verbless clause that shares one description word with the draft but names another item
 *   ("Diesel for generator 6k" beside "fuel for generator");
 * - a verbless clause after a correction with no correcting phrase ("No, fuel was 6k. Diesel 6k");
 * - a goods quantity after an intervening recipient ("Sold Ada one cap", "Sold Ada a cap").
 *
 * Failing closed (a single correction was asked about):
 * - a total after the record's own transfer ("by transfer. Total 6k");
 * - a discount with a thousands separator ("I gave her 4,000 discount");
 * - a two-word corrected customer in the "customer is" form paying;
 * - the merchant's own receipt labelled with a comma ("I, received 40k cash").
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const fuel5k = { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 };

describe('OD-79, CodeRabbit at 92811e4 and Codex at 15e569d', () => {
  it.each([
    [
      'a balance paid to a business partner',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the balance to my business partner',
    ],
    [
      'a corrected payment to a business partner',
      capsToBola,
      'No, Bola paid 50k not 40k to my business partner',
    ],
    ['the previous customer paying', capsToBola, 'No, it was Ada not Bola. Bola paid 40k cash'],
    [
      'the previous customer paying, "customer is" form',
      capsToBola,
      'No, customer is Ada. Bola paid 40k cash',
    ],
    ['another item sharing a description word', fuel5k, 'No, 6k not 5k. Diesel for generator 6k'],
    ['a verbless record with no correcting phrase', fuel5k, 'No, fuel was 6k. Diesel 6k cash'],
    ['one item after a recipient', capsToBola, 'No, Bola bought 4 caps not 3. Sold Ada one cap'],
    ['an item after a recipient', capsToBola, 'No, Bola bought 4 caps not 3. Sold Ada a cap'],
    [
      'half an item after a recipient',
      capsToBola,
      'No, Bola bought 4 caps not 3. Sold Ada half a bag of rice',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });

  it.each([
    ['a total after the own transfer', fuel5k, 'Sorry, bought fuel for 6k by transfer. Total 6k'],
    [
      'a discount with a thousands separator',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I gave her 4,000 discount',
    ],
    [
      'a two-word corrected customer paying, "customer is" form',
      capsToBola,
      'No, customer is Ada Ige. Ada Ige paid 40k cash',
    ],
    [
      'the merchant receiving, comma-labelled',
      capsToBola,
      'No, Bola bought 4 caps not 3. I, received 40k cash',
    ],
    [
      'the merchant collecting, comma-labelled',
      capsToBola,
      'No, Bola bought 4 caps not 3. We, collected 40k cash',
    ],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });

  /* Controls: the shapes these fixes must keep. */
  it.each([
    [
      'a balance paid to my business',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the balance to my business',
    ],
    [
      'a balance paid to my business by transfer',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the balance to my business by transfer',
    ],
    [
      'a balance paid to my account',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. Bola paid the balance to my account',
    ],
    [
      'a corrected payment to my business account',
      capsToBola,
      'No, Bola paid 50k not 40k to my business account',
    ],
    ['a corrected payment to me', capsToBola, 'No, Bola paid 50k not 40k to me'],
    ['the corrected customer paying', capsToBola, 'No, it was Ada not Bola. Ada paid 40k cash'],
    ['the draft restated', fuel5k, 'No, 6k not 5k. Fuel for generator 6k'],
    ['the correction alone', fuel5k, 'No, fuel was 6k'],
    [
      'a discount written short',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I gave her 4k discount',
    ],
    ['a transfer completed on the next line', fuel5k, 'Sorry, bought fuel for 6k by transfer'],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
  it.each([
    [
      'a transfer to someone with its own amount',
      fuel5k,
      'Sorry, bought fuel for 6000 transfer to Ada\n6000',
    ],
    [
      'a discount clause then another record',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I gave her 4,000 discount, sold Ada 2 caps',
    ],
    [
      'someone else after "customer is"',
      capsToBola,
      'No, customer is Ada Ige. Musa Ige paid 40k cash',
    ],
    [
      'a third party comma-labelled',
      capsToBola,
      'No, Bola bought 4 caps not 3. Ada, received 40k cash',
    ],
  ])('control: %s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});

describe('OD-79, the item of a verbless clause', () => {
  it.each([
    ['a figure name before "for"', 'No, 6k not 5k. Total for generator 6k'],
    ['the item before "for"', 'No, 6k not 5k. Fuel for the generator 6k'],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, fuel5k)).toBe(false);
  });
});

/* Independent review of #449 at cd5c906: the total after a transfer is set aside only when it is a
 * figure the record already states, and a figure clause after a discount is another record. */
describe('OD-79, review of cd5c906', () => {
  it.each([
    [
      'a larger total after the transfer',
      fuel5k,
      'Sorry, bought fuel for 6k by transfer. Total 9k',
    ],
    [
      'a total that adds another item',
      fuel5k,
      'Sorry, bought fuel for 6k by transfer and diesel. Total 9k',
    ],
    [
      'a smaller total after a transfer to someone',
      fuel5k,
      'Sorry, bought fuel for 6000 by transfer to Ada. Total 3000',
    ],
    [
      'a total after a transfer to someone, comma',
      fuel5k,
      'Sorry, bought fuel for 6000 transfer to Ada, total 3000',
    ],
    [
      'a figure clause after a discount',
      capsToBola,
      'No, 50k not 40k. I gave her 4,000 discount, 2,000 transport',
    ],
    [
      'a figure to someone after a discount',
      capsToBola,
      'No, 50k not 40k. I gave her 4,000 discount,2,000 to Ada',
    ],
    [
      'a figure to someone after a plain discount',
      capsToBola,
      'No, 50k not 40k. I gave her 4000 discount, 2,000 to Ada',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'the same total after the transfer',
      fuel5k,
      'Sorry, bought fuel for 6k by transfer. Total 6k',
    ],
    ['the same total in full', fuel5k, 'Sorry, bought fuel for 6,000 by transfer. Total 6000'],
    ['the discount alone', capsToBola, 'No, sold 3 caps at 50k not 40k. I gave her 4,000 discount'],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
});

/* Codex on #449 at 174f3f9. */
describe('OD-79, Codex at 174f3f9', () => {
  const capsToBolaAde = {
    ...capsToBola,
    customer: { kind: 'mention', mention: 'Bola Ade' },
  };
  it.each([
    [
      'the previous customer sharing a first name paying',
      capsToBolaAde,
      'No, customer is Bola Ige. Bola Ade paid 40k cash',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola Ade'])).toBe(true);
  });
  it.each([
    ['a time after a corrected goods head', capsToBola, 'No, sold 4 caps yesterday, not 3'],
    ['the merchant receiving, colon-labelled', capsToBola, 'No, I: received 50k not 40k'],
    ['the merchant collecting, dash-labelled', capsToBola, 'No, We - collected 50k not 40k'],
    [
      'the held customer named more fully paying',
      capsToBolaAde,
      'No, customer is Bola Ade. Bola Ade paid 40k cash',
    ],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola Ade'])).toBe(false);
  });
  it.each([
    ['another item with a time', capsToBola, 'No, sold 4 hats yesterday, not 3'],
    ['someone else receiving, colon-labelled', capsToBola, 'No, Ada: received 50k not 40k'],
  ])('control: %s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
});

/* Codex on #449 at 89347bd: names of three words. */
describe('OD-79, Codex at 89347bd', () => {
  const capsToBolaAdeIge = {
    ...capsToBola,
    customer: { kind: 'mention', mention: 'Bola Ade Ige' },
  };
  it.each([
    [
      'a three-word previous customer paying',
      capsToBolaAdeIge,
      'No, it was Ada not Bola Ade Ige. Bola Ade Ige paid 40k cash',
    ],
    [
      'an item after a three-word recipient',
      capsToBola,
      'No, Bola bought 4 caps not 3. Sold Ada Mary Ige a cap',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola Ade Ige'])).toBe(true);
  });
  it.each([
    [
      'the corrected customer paying beside a three-word previous one',
      capsToBolaAdeIge,
      'No, it was Ada not Bola Ade Ige. Ada paid 40k cash',
    ],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola Ade Ige'])).toBe(false);
  });
});

/* Codex on #449 at 3c6a6a6. */
describe('OD-79, Codex at 3c6a6a6', () => {
  it.each([
    ['a purchase of an item', 'No, Bola bought 4 caps not 3. Purchase a bag of rice'],
    ['an item supplied', 'No, Bola bought 4 caps not 3. Supplied a cap to Ada'],
    [
      'a receipt from the replaced customer',
      'No, it was Ada not Bola. I received the balance from Bola',
    ],
    [
      'a numeric receipt from the replaced customer',
      'No, it was Ada not Bola. I received 40k from Bola',
    ],
    ['a receipt from someone else', 'No, Bola bought 4 caps not 3. I received 40k from Ada'],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    ['a receipt from the held customer', 'No, Bola bought 4 caps not 3. I received 40k from Bola'],
    ['a receipt from the corrected customer', 'No, it was Ada not Bola. I received 40k from Ada'],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});

/* Codex on #449 at 44d3808. */
describe('OD-79, Codex at 44d3808', () => {
  it.each([
    ['an item to supply', 'No, Bola bought 4 caps not 3. Supply a cap to Ada'],
    ['items to supply', 'No, Bola bought 4 caps not 3. Supply 3 caps to Ada'],
    [
      'a receipt from someone else yesterday',
      'No, Bola bought 4 caps not 3. I received 40k from Ada yesterday',
    ],
  ])('%s is another record', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'a receipt from the held customer yesterday',
      'No, Bola bought 4 caps not 3. I received 40k from Bola yesterday',
    ],
    [
      'a receipt from the held customer by transfer',
      'No, Bola bought 4 caps not 3. I received 40k from Bola by transfer',
    ],
  ])('%s stays one correction', (_label, text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
});
describe('OD-79, Codex at 44d3808, a method after the source', () => {
  it('a receipt from someone else by transfer is another record', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, Bola bought 4 caps not 3. I received 40k from Ada via transfer',
        capsToBola,
        ['Bola'],
      ),
    ).toBe(true);
  });
});

/* Codex on #449 at b5ee0fd (each failed closed). */
describe('OD-79, Codex at b5ee0fd', () => {
  const unpaidCaps = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
  };
  const okaforDiscount = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola Ige Okafor' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 50_000 }],
    discount: 4_000,
  };
  it.each([
    ['the own payment to me', capsToBola, 'No, 4 not 3. Bola paid 40k to me'],
    ['the own payment into my account', capsToBola, 'No, 4 not 3. Bola paid 40k into my account'],
    ['a payment denied', unpaidCaps, "No, 4 not 3. Bola hasn't paid 50k yet"],
    [
      'a three-word customer given the discount',
      okaforDiscount,
      'No, 4 not 3. I gave Bola Ige Okafor 4k discount',
    ],
  ])('%s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola Ige Okafor', 'Bola'])).toBe(false);
  });
  it.each([
    [
      'a payment to a business partner',
      capsToBola,
      'No, 4 not 3. Bola paid 40k to my business partner',
    ],
    ['a payment made', unpaidCaps, 'No, 4 not 3. Ada paid 50k yesterday'],
    [
      'a three-word stranger given a discount',
      okaforDiscount,
      'No, 4 not 3. I gave Ada Mary Ige 4k discount',
    ],
  ])('control: %s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola Ige Okafor', 'Bola'])).toBe(true);
  });
});

/* Independent review of #449 at ec2bc6a: the merchant's own destination is the record's payment
 * only beside a record whose payment comes in. */
describe('OD-79, review of ec2bc6a', () => {
  const rice = {
    intent: 'RecordPurchase',
    supplier: { kind: 'mention', mention: 'Musa' },
    items: [{ name: 'rice', quantity: 1, unitCost: 50_000 }],
  };
  it.each([
    ['money into my bank beside an expense', fuel5k, 'No, 6k not 5k. I paid 6k into my bank'],
    ['money to my wallet beside an expense', fuel5k, 'No, 6k not 5k. I sent 6k to my wallet'],
    [
      'a transfer into my business account beside an expense',
      fuel5k,
      'No, 6k not 5k. Transferred 10k into my business account',
    ],
    [
      'a denial then money into my account beside an expense',
      fuel5k,
      "No, 6k not 5k. I haven't paid 6k. Paid 10k to my account",
    ],
    [
      'money into my business account beside a purchase',
      rice,
      'No, 60k not 50k. I paid 60k into my business account',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft)).toBe(true);
  });
});

/* Codex on #449 at c311a6d (each failed open). */
describe('OD-79, Codex at c311a6d', () => {
  const capsDiscount = { ...capsToBola, discount: 4_000 };
  it.each([
    [
      'goods collected',
      capsToBola,
      'No, Bola bought 4 caps not 3. Collected a bag of rice from Musa',
    ],
    [
      'a discount to the replaced customer',
      capsDiscount,
      'No, it was Ada not Bola. I gave Bola 4k discount',
    ],
    [
      'a corrected receipt from my wallet',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k from my wallet',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    [
      'a discount to the corrected customer',
      capsDiscount,
      'No, it was Ada not Bola. I gave her 4k discount',
    ],
    [
      'a corrected receipt into my account',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. I received 50k not 40k into my account',
    ],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
});

/* Codex on #449 at 7bdfd2d (each failed closed). */
describe('OD-79, Codex at 7bdfd2d', () => {
  const capsTo = (mention: string) => ({ ...capsToBola, customer: { kind: 'mention', mention } });
  const plusShirts = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'plus size shirts', quantity: 3, unitPrice: 40_000 }],
  };
  /* Deferred, failing closed (a question is asked, nothing is booked): a quantity written in words
   * beside the held figures ("sold three caps") and an additive word inside a held name ("plus size
   * shirts"). Reading either as the draft's own opened a verbless record after it (independent
   * review of #449 at 2c6342c); both stay asked about until that path reads them. */
  it.each([
    ['a quantity written in words', capsToBola, ['Bola'], 'No, sold three caps at 50k not 40k'],
    [
      'a held name with an additive word',
      plusShirts,
      ['Bola'],
      'No, sold 3 plus size shirts at 50k not 40k',
    ],
  ])('deferred: %s is still asked about', (_label, draft, names, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, names)).toBe(true);
  });
  it.each([
    [
      'a receipt from a held customer named with a digit',
      capsTo('Shop 3'),
      ['Shop 3'],
      'No, sold 3 caps at 50k not 40k. I received 40k from Shop 3',
    ],
  ])('%s stays one correction', (_label, draft, names, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, names)).toBe(false);
  });
  it.each([
    [
      'another count written in words',
      capsToBola,
      ['Bola'],
      'No, sold three caps at 50k not 40k. Also sold two hats',
    ],
    [
      'plus another item',
      plusShirts,
      ['Bola'],
      'No, sold 3 plus size shirts at 50k not 40k, plus 2 caps at 5k',
    ],
    [
      'a receipt from another numbered shop',
      capsTo('Shop 3'),
      ['Shop 3'],
      'No, sold 3 caps at 50k not 40k. I received 40k from Shop 4',
    ],
  ])('control: %s is another record', (_label, draft, names, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, names)).toBe(true);
  });
});

/* Independent review of #449 at 2c6342c: a verbless record after a restated correction head. */
describe('OD-79, review of 2c6342c', () => {
  const caps5k = { ...capsToBola, items: [{ name: 'caps', quantity: 3, unitPrice: 5_000 }] };
  const plusShirts = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Bola' },
    items: [{ name: 'plus size shirts', quantity: 3, unitPrice: 40_000 }],
  };
  const ankara3 = {
    intent: 'RecordPurchase',
    items: [{ name: 'ankara', quantity: 3, unitCost: 5_000 }],
  };
  it.each([
    ['held goods for someone else', capsToBola, 'No, sold 3 caps at 50k not 40k. 2 caps for Ada'],
    ['other goods for someone else', capsToBola, 'No, sold 3 caps at 50k not 40k. 3 hats for Ada'],
    [
      'an amount spent on something else',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. 50k on diesel',
    ],
    ['goods after a bare correction', capsToBola, 'No, 50k not 40k. 2 hats for Ada'],
    ['the same goods for someone else', caps5k, 'No, sold 3 caps at 6k not 5k. 3 caps for Ada'],
    [
      'goods for someone else with a price',
      capsToBola,
      'No, sold 3 caps at 50k not 40k. 3 caps for Ada at 50k',
    ],
    [
      'written goods for someone else',
      capsToBola,
      'No, sold three caps at 50k not 40k. Two caps for Ada',
    ],
    ['written other goods', capsToBola, 'No, sold three caps at 50k not 40k. Three hats for Ada'],
    [
      'a written amount on something else',
      capsToBola,
      'No, sold three caps at 50k not 40k. Fifty thousand on diesel',
    ],
    [
      'purchased goods for someone else',
      ankara3,
      'No, bought 3 ankara for 6k not 5k. 3 ankara for Kemi',
    ],
    [
      'held name goods for someone else',
      plusShirts,
      'No, sold 3 plus size shirts at 50k not 40k. 3 plus size shirts for Ada',
    ],
  ])('%s is another record', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(true);
  });
  it.each([
    ['the held goods restated', capsToBola, 'No, sold 3 caps at 50k not 40k. 3 caps for Bola'],
    [
      'an amount on the held item',
      { intent: 'RecordExpense', description: 'fuel for generator', amount: 5_000 },
      'No, 6k not 5k. 6k on fuel',
    ],
  ])('control: %s stays one correction', (_label, draft, text) => {
    expect(correctionCarriesAnotherRecord(text, draft, ['Bola'])).toBe(false);
  });
});
