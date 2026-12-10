/**
 * The three open fail-closed Codex threads on #449 at cab6849 and f550fa0 (OD-79, OWN-102(2)). Each
 * single correction was asked about as though it carried another record. Each is now one
 * correction, and the neighbouring shapes that do carry another record are pinned beside them so
 * the fix cannot fail open.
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

describe('a qualified payment channel in the own payment (Codex on #449 at cab6849)', () => {
  it.each([
    'No, 6k not 5k. I paid 6k by debit card',
    'No, 6k not 5k. I paid 6k with a bank transfer',
    'No, 6k not 5k. I paid 6k by credit card',
    'No, 6k not 5k. I paid 6k with my debit card',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(false);
  });
  it.each([
    'No, 6k not 5k. I paid 6k by debit card for diesel',
    'No, 6k not 5k. I paid Musa 6k by debit card',
    'No, 6k not 5k. I paid 6k with a bank transfer and 2k on diesel',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
  });
});

describe('the held customer before the corrected quantity (Codex on #449 at f550fa0)', () => {
  it.each(['No, I sold Bola 4 caps not 3', 'No, sold Bola 4 caps not 3'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
    },
  );
  it.each(['No, I sold Ada 4 caps not 3', 'No, I sold Bola 4 caps not 3 and Ada 2 caps'])(
    'another record is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
    },
  );
});

describe('a full stop before the payment balance (Codex on #449 at f550fa0)', () => {
  it.each(['No, sold 3 caps at 50k not 40k. Bola paid 40k cash. Balance is 110k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
    },
  );
  it.each([
    'No, sold 3 caps at 50k not 40k. Bola paid 40k cash. Ada paid 20k',
    'No, sold 3 caps at 50k not 40k. Bola paid 40k cash. Balance is 110k. Ada paid 20k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('a verbless recipient-first record after a correction (review of the fix for #449 at f550fa0)', () => {
  it.each([
    'No, I sold 4 caps not 3 and Ada 2 caps',
    'No, I sold 4 caps not 3. Ada 2 caps',
    'No, I sold 4 caps not 3 and Ada 2 bags',
    'No, I sold 4 caps not 3 and to Ada 2 caps',
    'No, I sold 4 caps not 3 and Ada 2 caps at 40k',
  ])('another record is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each(['No, I sold 4 caps not 3. Bola paid 40k cash', 'No, I sold 4 caps not 3. Total 160k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
    },
  );
});

describe('the held customer between a sale quantity and its corrected price (Codex on #449 at cab6849)', () => {
  it.each(['No, sold 3 caps to Bola at 50k not 40k', 'No, I sold 3 caps to Bola at 50k not 40k'])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
    },
  );
  it.each([
    'No, sold 3 caps to Ada at 50k not 40k',
    'No, sold 3 caps to Bola and Ada at 50k not 40k',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
});

describe('a denied receipt from the replaced customer (Codex on #449 at f550fa0)', () => {
  it.each([
    'No, it was Ada not Bola. I received nothing from Bola',
    'No, it was Ada not Bola. I have not received any payment from Bola',
    "No, it was Ada not Bola. I didn't receive anything from Bola",
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(false);
  });
  it.each([
    'No, it was Ada not Bola. I received 20k from Bola',
    'No, it was Ada not Bola. I received payment from Bola',
    'No, it was Ada not Bola. I received nothing from Bola but 20k from Musa',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, [])).toBe(true);
  });
});

describe('an elliptical second record after a correction (independent review of #449 at f3def6f)', () => {
  it.each([
    'No, I sold Bola 4 caps not 3 and Ada too',
    'No, I sold Bola 4 caps not 3, Ada as well',
    'No, I sold Bola 4 caps not 3. Ada also',
    'No, I sold Bola 4 caps not 3. Same for Ada',
    'No, I sold Bola 4 caps not 3 and Ada',
    'No, I sold 4 caps not 3. Ada too',
  ])('another record is another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(true);
  });
  it.each([
    'No, I sold 4 caps not 3. Thanks',
    'No, I sold Bola 4 caps not 3. Bola too',
    'No, I sold 4 caps not 3, sorry',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsToBola, ['Bola'])).toBe(false);
  });
  it('a denied receipt of my money from the replaced customer is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        "No, it was Ada not Bola. I didn't get my money from Bola",
        capsToBola,
        ['Ada'],
      ),
    ).toBe(false);
  });
});

describe('three fail-closed phrasings from Codex on #449 at 7eb47dc', () => {
  const anonymousSale = {
    intent: 'RecordSale',
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const capsToAdaMarie = {
    intent: 'RecordSale',
    customer: { kind: 'mention', mention: 'Ada-Marie' },
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  const capsToONeil = { ...capsToAdaMarie, customer: { kind: 'mention', mention: "O'Neil" } };
  it('money used for the held expense is one correction', () => {
    expect(correctionCarriesAnotherRecord('No, I used 6k for fuel not 5k', fuelExpense, [])).toBe(
      false,
    );
  });
  it.each(['No, I used 6k for diesel not 5k', 'No, I used 6k for fuel not 5k and 2k for diesel'])(
    'another purpose is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, fuelExpense, [])).toBe(true);
    },
  );
  it.each(["No, she's paid 50k not 40k", "No, he's paid 50k not 40k"])(
    '%s is one correction',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, anonymousSale, [])).toBe(false);
    },
  );
  it("No, she's paid 50k not 40k and Musa paid 20k is still another record", () => {
    expect(
      correctionCarriesAnotherRecord(
        "No, she's paid 50k not 40k and Musa paid 20k",
        anonymousSale,
        [],
      ),
    ).toBe(true);
  });
  it('a hyphenated held customer in the corrected head is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, sold 4 caps to Ada-Marie not 3', capsToAdaMarie, [
        'Ada-Marie',
      ]),
    ).toBe(false);
  });
  it.each(["No, sold 4 caps to O'Neil not 3", 'No, sold 4 caps to O’Neil not 3'])(
    'an apostrophe in the held customer is one correction: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToONeil, ["O'Neil"])).toBe(false);
    },
  );
  it.each(['No, sold 4 caps to Ada-Rose not 3', 'No, sold 4 caps to Marie not 3'])(
    'another customer is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, capsToAdaMarie, ['Ada-Marie'])).toBe(true);
    },
  );
});

describe("a sale's indirect object is no payee (Codex on #449 at b422a04)", () => {
  const anonymousCaps = {
    intent: 'RecordSale',
    items: [{ name: 'caps', quantity: 3, unitPrice: 40_000 }],
    reportedPayment: 40_000,
  };
  it('No, I sold her 4 caps not 3. Customer is Bola is one correction', () => {
    expect(
      correctionCarriesAnotherRecord(
        'No, I sold her 4 caps not 3. Customer is Bola',
        anonymousCaps,
        ['Bola'],
      ),
    ).toBe(false);
  });
  it.each(['No, I paid her 50k not 40k', 'No, I sent him 50k not 40k'])(
    'money paid to someone is still another record: %s',
    (text) => {
      expect(correctionCarriesAnotherRecord(text, anonymousCaps, [])).toBe(true);
    },
  );
});

describe('two fail-closed phrasings from Codex on #449 at 835e017', () => {
  const paymentFromBola = {
    intent: 'RecordPayment',
    customer: { kind: 'mention', mention: 'Bola' },
    amount: 50_000,
  };
  const capsPurchase = {
    intent: 'RecordPurchase',
    items: [{ name: 'caps', quantity: 10, unitPrice: 2_000 }],
  };
  it('No, Bola has now paid 60k not 50k is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, Bola has now paid 60k not 50k', paymentFromBola, [
        'Bola',
      ]),
    ).toBe(false);
  });
  it('No, Musa has now paid 60k not 50k is still another record', () => {
    expect(
      correctionCarriesAnotherRecord('No, Musa has now paid 60k not 50k', paymentFromBola, [
        'Bola',
      ]),
    ).toBe(true);
  });
  it('No, I bought a full 12 caps not 10 is one correction', () => {
    expect(
      correctionCarriesAnotherRecord('No, I bought a full 12 caps not 10', capsPurchase, []),
    ).toBe(false);
  });
  it.each([
    'No, I bought a full 12 hats not 10',
    'No, I bought a full 12 caps not 10 and a bag',
    'No, I bought 12 caps not 10 and a bag',
    'No, I bought 12 caps not 10 and one bag',
    'No, I bought 12 caps not 10, another bag too',
  ])('another record is still another record: %s', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPurchase, [])).toBe(true);
  });
});

describe('an article-counted item after a correction stays one correction when it is no item', () => {
  const capsPurchase = {
    intent: 'RecordPurchase',
    items: [{ name: 'caps', quantity: 10, unitPrice: 2_000 }],
  };
  it.each([
    'No, I bought 12 caps not 10 and a thank you',
    'No, I bought 12 caps not 10, a bit late',
  ])('%s is one correction', (text) => {
    expect(correctionCarriesAnotherRecord(text, capsPurchase, [])).toBe(false);
  });
});
