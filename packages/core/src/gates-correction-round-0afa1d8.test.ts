/**
 * The six Codex threads on #449 at 0afa1d8 / acc5f96 (OD-79, OWN-102(2)). All six failed closed: a
 * single correction was asked about as though it carried another record. Each is now one correction,
 * and the neighbouring shapes that do carry another record are pinned beside them so the fix cannot
 * fail open.
 */
import { describe, expect, it } from 'vitest';
import { correctionCarriesAnotherRecord } from './gates.js';

const fuelExpense = {
  intent: 'RecordExpense',
  description: 'fuel',
  amount: 5_000,
  category: 'fuel',
};
const capsToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
  reportedPayment: 40_000,
};
const halfBagToBola = {
  intent: 'RecordSale',
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'bag of rice', quantity: 0.5, unitPrice: 100_000 }],
  reportedPayment: 40_000,
};

describe('a payment time before the correcting phrase (Codex on #449 at acc5f96)', () => {
  it.each([
    'No, I paid 6k now not 5k',
    'No, I paid 6k on Monday not 5k',
    'No, I paid 6k monday not 5k',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    'No, I paid 6k on Monday for diesel not 5k',
    'No, I paid Musa 6k on Monday not 5k',
    'No, I paid 6k now not 5k and 2k on diesel',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('a sole correction followed by a relative own payment (Codex on #449 at acc5f96)', () => {
  it.each([
    'No, I spent 6k on fuel not 5k. I paid in full',
    'No, I spent 6k on fuel not 5k. Paid the balance',
    'No, I spent 6k on fuel not 5k. I paid it in full',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    'No, I spent 6k on fuel not 5k. I paid Musa in full',
    'No, I spent 6k on fuel not 5k. Paid the balance for diesel',
    'No, I spent 6k on diesel not 5k. I paid in full',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('an explanation after a denied payment (Codex on #449 at acc5f96)', () => {
  it.each([
    'No, it was Ada not Bola. Bola paid nothing, she only asked for the price',
    'No, it was Ada not Bola. Bola paid nothing, she just asked the price',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each([
    'No, it was Ada not Bola. Bola paid nothing, she paid 20k later',
    'No, it was Ada not Bola. Bola paid nothing, she bought 2 caps',
    'No, it was Ada not Bola. Bola paid nothing, but sent 20k today',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('a corrected customer name of more than three words (Codex on #449 at acc5f96)', () => {
  it.each(['No, customer is Ada Ngozi Ige Okafor. Ada Ngozi Ige Okafor paid 40k cash'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
    },
  );
  it.each([
    'No, customer is Ada Ngozi Ige Okafor. Musa paid 40k cash',
    'No, customer is Ada Ngozi Ige Okafor. Bola paid 40k cash',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('"half" in a restated sale keeps its value (Codex on #449 at acc5f96)', () => {
  it.each(['Sorry, sold half a bag of rice for 50k to Bola. Bola paid 50k not 40k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, halfBagToBola, [])).toBe(false);
    },
  );
  it.each([
    'Sorry, sold half a bag of rice for 50k to Bola. Bola paid 50k not 40k. Sold half a bag to Ada',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, halfBagToBola, [])).toBe(true);
  });
});

describe('unchanged figures in a sole correction clause (Codex on #449 at acc5f96)', () => {
  it.each(['No, sold 3 caps at 50k to Bola not 40k'])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each([
    'No, sold 3 caps at 50k to Bola not 40k. Sold 2 hats to Ada',
    'No, sold 3 caps at 50k to Bola not 40k and 2 hats to Ada',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

/* Codex on #449 at 8d94cb5: three more fail-closed phrasings. */
describe("the merchant's destination in a corrected payment head (Codex on #449 at 8d94cb5)", () => {
  it.each(['No, Bola paid 50k to me not 40k', 'No, Bola paid 50k into my account not 40k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
    },
  );
  it.each(['No, Bola paid 50k to Musa not 40k', 'No, Bola paid 50k to me not 40k for diesel'])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
    },
  );
});

describe('a payment method after a time in a correction head (Codex on #449 at 8d94cb5)', () => {
  it.each(['No, I paid 6k today in cash not 5k', 'No, I paid 6k on Monday by transfer not 5k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
    },
  );
  it.each([
    'No, I paid 6k today in cash for diesel not 5k',
    'No, I paid Musa 6k today in cash not 5k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('a contracted subject in an own-payment clause (Codex on #449 at 8d94cb5)', () => {
  it.each([
    "No, I spent 6k on fuel not 5k. I've paid in full",
    "No, I spent 6k on fuel not 5k. I've paid 6k cash",
    "No, I spent 6k on fuel not 5k. We've paid the balance",
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    "No, I spent 6k on fuel not 5k. I've paid Musa in full",
    "No, I spent 6k on fuel not 5k. I've paid 6k for diesel",
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('a held name after a normalised quantity (Codex on #449 at cab6849)', () => {
  const halfBagToTwoSisters = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Two Sisters' },
    items: [{ name: 'bag of rice', quantity: 0.5, unitPrice: 80_000 }],
    reportedPayment: 40_000,
  };
  it.each(['No, sold half a bag of rice at 50k not 40k. Two Sisters paid 40k cash'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, halfBagToTwoSisters, [])).toBe(false);
    },
  );
  it.each(['No, sold half a bag of rice at 50k not 40k. Three Sisters paid 40k cash'])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, halfBagToTwoSisters, [])).toBe(true);
    },
  );
});
