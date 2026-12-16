/**
 * The conversation gates (MASTER-PLAN §5.3.4, CG1–CG5).
 *
 * These are the rules that stand between "the model understood something" and
 * "a document exists". They are pure because every one of them is a claim
 * about a merchant's money, and a claim about money should be checkable
 * without a database, a network or a model.
 *
 * Inputs are structural rather than imported from `@rekoda/contracts` — a
 * `RecordSale` satisfies `SaleLike` without this package depending on the wire
 * schema. Domain rules should not need to know what shape a webhook uses.
 */
import {
  computeMoney,
  formatKobo,
  nairaToKobo,
  type MoneyBlock,
  type MoneyDraft,
} from './money.js';
import { commandPurchaseReference, describePurchaseReference } from './purchase-identity.js';

export interface SaleItemLike {
  readonly name: string;
  readonly quantity: number;
  /** Naira, as the human said it. */
  readonly unitPrice: number;
}

export interface SaleLike {
  readonly items: readonly SaleItemLike[];
  readonly statedTotal?: number | null;
  readonly reportedPayment?: number | null;
  readonly discount?: number | null;
  readonly deliveryFee?: number | null;
  readonly customer?:
    { kind: 'token'; token: string } | { kind: 'mention'; mention: string } | { kind: 'none' };
}

/** Translate a parsed sale into the money engine's input. */
export function saleToDraft(sale: SaleLike): MoneyDraft {
  return {
    items: sale.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unitPriceNaira: item.unitPrice,
    })),
    ...(sale.discount == null ? {} : { discountNaira: sale.discount }),
    ...(sale.deliveryFee == null ? {} : { deliveryFeeNaira: sale.deliveryFee }),
    ...(sale.statedTotal == null ? {} : { statedTotalNaira: sale.statedTotal }),
    ...(sale.reportedPayment == null ? {} : { amountPaidNaira: sale.reportedPayment }),
  };
}

export type Gate =
  /** CG1 — the arithmetic disagrees with the human. One question, never a guess. */
  | { gate: 'CG1'; question: string; money: MoneyBlock }
  /** CG2 — nothing is issued unread. This is the text they must see first. */
  | { gate: 'CG2'; preview: string; money: MoneyBlock };

/** How a customer is named in a preview. Tokens are rehydrated at the send boundary. */
function nameOf(sale: SaleLike): string | null {
  const customer = sale.customer;
  if (!customer || customer.kind === 'none') return null;
  return customer.kind === 'token' ? customer.token : customer.mention;
}

function itemLine(item: SaleItemLike): string {
  const line = `${item.quantity} × ${item.name}`;
  if (item.unitPrice > 0) {
    const each = formatKobo(Math.round(item.unitPrice * 100));
    const total = formatKobo(Math.round(item.quantity * item.unitPrice * 100));
    return `${line} @ ${each} = ${total}`;
  }
  return line;
}

/**
 * CG1 — an arithmetic mismatch asks ONE specific, numbered question.
 *
 * The wrong behaviours here are both tempting. Silently trusting the stated
 * total buries the discrepancy in a document the merchant signs. Silently
 * trusting the arithmetic overrides a merchant who knows something we do not —
 * a haggled price, a returned item, a favour for a regular.
 *
 * So it asks, and it asks with the actual figures in the question, because
 * "the totals do not match" sends a merchant back to re-read their own message
 * while "you said ₦120,000 but the items come to ₦150,000" does not.
 */
function mismatchQuestion(sale: SaleLike, money: MoneyBlock): string {
  const items = sale.items.map(itemLine).join('\n');
  const computed = formatKobo(money.computedTotalK);
  const stated = formatKobo(money.totalK);

  if (money.impliedDiscountK > 0) {
    const gap = formatKobo(money.impliedDiscountK);
    return (
      `These do not add up:\n${items}\n` +
      `That comes to ${computed}, but you said ${stated}.\n\n` +
      `Is ${gap} a discount? Reply *yes*, or tell me the right total.`
    );
  }

  const gap = formatKobo(Math.abs(money.totalK - money.computedTotalK));
  return (
    `These do not add up:\n${items}\n` +
    `That comes to ${computed}, but you said ${stated}, which is ${gap} more.\n\n` +
    `Did I get a price wrong? Tell me the right one.`
  );
}

/**
 * CG2 — the preview a merchant must see before anything is issued.
 *
 * Every figure that will appear on the document appears here, in the order a
 * Nigerian receipt reads: who, what, total, paid, balance. A preview that
 * omits a line is worse than no preview, because it teaches the merchant that
 * skimming is safe.
 */
function previewOf(sale: SaleLike, money: MoneyBlock, customerLinked: boolean): string {
  const lines: string[] = ['Please check this before I save it:', ''];

  const who = nameOf(sale);
  if (who) lines.push(who);
  lines.push(...sale.items.map(itemLine));

  if (money.discountK > 0) lines.push(`Discount: −${formatKobo(money.discountK)}`);
  if (money.deliveryFeeK > 0) lines.push(`Delivery: ${formatKobo(money.deliveryFeeK)}`);

  lines.push(`*Total: ${formatKobo(money.totalK)}*`);

  if (money.amountPaidK > 0) {
    lines.push(`Paid: ${formatKobo(money.amountPaidK)}`);
    lines.push(`Balance: ${formatKobo(money.balanceDueK)}`);
  } else {
    lines.push('Paid: nothing yet');
  }

  /**
   * An overpayment is surfaced, never rounded away. It is a real event with a
   * real business meaning — change owed, or a credit against the next order —
   * and the merchant is the one who decides which.
   */
  if (money.overpaymentK > 0) {
    /* A promise the write can keep (G-49): customer credit needs a customer
     * RECORD the sale resolves to, which only the caller can look up (a token
     * alone may name nobody on file). Otherwise the excess is booked as a
     * liability that is not linked to anyone yet, and the preview says so. */
    lines.push(
      customerLinked
        ? `Paid over by ${formatKobo(money.overpaymentK)}. I will note it as a credit.`
        : `Paid over by ${formatKobo(money.overpaymentK)}. I will record it as unapplied; it is not linked to a customer yet.`,
    );
  }

  lines.push('', 'Reply *yes* to save it, or tell me what to change.');
  return lines.join('\n');
}

/**
 * Which gate this sale is behind.
 *
 * CG1 before CG2, always: a preview of numbers we already know are wrong is a
 * request to approve a mistake.
 */
export function gateSale(sale: SaleLike, options: { customerLinked?: boolean } = {}): Gate {
  const money = computeMoney(saleToDraft(sale));
  if (money.mismatch) {
    return { gate: 'CG1', question: mismatchQuestion(sale, money), money };
  }
  return {
    gate: 'CG2',
    preview: previewOf(sale, money, options.customerLinked === true),
    money,
  };
}

/* ── money going OUT: expenses and stock purchases ───────────────────────── */

export interface ExpenseLike {
  readonly description: string;
  /** Naira, as the human said it. */
  readonly amount: number;
  readonly category?: string | null;
  readonly paymentMethod?: string | null;
}

export interface PurchaseLike {
  readonly description: string;
  readonly amount: number;
  readonly supplierMention?: string | null;
  readonly reportedPayment?: number | null;
  /** Stock that arrived with the purchase, when the merchant counted it. */
  readonly productMention?: string | null;
  readonly quantity?: number | null;
  /**
   * How the PAID part left the business, as the merchant said it (G-61).
   * Only cash and transfer name an account Rekoda posts to; anything else,
   * including nothing, is not known, and a paid amount then needs asking.
   */
  readonly paymentMethod?: string | null | undefined;
  /** The supplier's own document number, when one was stated (G-81). */
  readonly supplierReference?: string | null | undefined;
}

/**
 * The outbound-money gates carry kobo, not a MoneyBlock — an expense has one
 * figure, not a sale's arithmetic, so reusing the sale's shape would mean
 * inventing a subtotal nobody stated.
 */
export type SpendGate =
  | {
      gate: 'CG1';
      question: string;
      /**
       * Set when the merchant answers the question by sending the purchase
       * AGAIN (G-61): the funding-source clarification, and the ₦0 amount.
       * The draft that raised it must never stay confirmable beside the
       * replacement. Unset for a question answered some other way.
       */
      reason?: 'funding_source' | 'zero_amount';
    }
  | {
      gate: 'CG2';
      preview: string;
      amountK: number;
      paidK: number;
      /** The account the paid part leaves. Null only when nothing was paid. */
      method: 'cash' | 'transfer' | null;
    };

const toKobo = (naira: number): number => Math.round(naira * 100);

/**
 * CG2 for an expense — always a preview, never a question. One figure, no
 * arithmetic to disagree with; the merchant's testimony IS the number.
 * Confirm-first still applies in full: money leaving the books unread is the
 * same mistake as a document issued unread.
 */
export function gateExpense(expense: ExpenseLike): SpendGate {
  const amountK = toKobo(expense.amount);
  const lines: string[] = ['Please check this before I save it:', ''];
  lines.push(`Expense: ${expense.description}`);
  if (expense.category) lines.push(`Category: ${expense.category}`);
  lines.push(`*Amount: ${formatKobo(amountK)}*`);
  const method = expense.paymentMethod === 'transfer' ? 'transfer' : 'cash';
  lines.push(`Paid by ${method}`);
  lines.push('', 'Reply *yes* to save it, or tell me what to change.');
  return { gate: 'CG2', preview: lines.join('\n'), amountK, paidK: amountK, method };
}

/**
 * A stock purchase, possibly partly on credit. The one arithmetic claim it can
 * make — "I paid more than it cost" — gets a CG1 question with the figures in
 * it, exactly like a sale that does not add up.
 */
export function gatePurchase(
  purchase: PurchaseLike,
  /**
   * Whether the funding-source question may offer the short answer
   * ("Reply *bank* or *cash*"). Only while Rekoda can still take that answer
   * (G-68): a question re-asked after its answer window offers only the
   * send-it-again wording, so it never promises what cannot work.
   */
  options: { shortAnswer?: boolean } = {},
): SpendGate {
  const shortAnswer = options.shortAnswer ?? true;
  const amountK = toKobo(purchase.amount);
  /* Nothing costs nothing: a ₦0 purchase cannot be posted (a ledger line
   * must carry a debit or a credit, migration 0070), so it is asked about,
   * never previewed. */
  if (amountK === 0) {
    return {
      gate: 'CG1',
      reason: 'zero_amount',
      question:
        'I read the stock as costing ₦0, which I cannot record. What did it cost?' +
        '\n\nRecord it again with the amount, for example: ' +
        '"bought 10 cartons from Emeka for 180k, paid transfer".',
    };
  }
  const paidK = purchase.reportedPayment == null ? amountK : toKobo(purchase.reportedPayment);

  if (paidK > amountK) {
    return {
      gate: 'CG1',
      question:
        `You said the stock cost ${formatKobo(amountK)} but that you paid ` +
        `${formatKobo(paidK)}, which is ${formatKobo(paidK - amountK)} more.\n\n` +
        'Did I get a figure wrong? Tell me the right one.',
    };
  }

  /*
   * Where the paid part came from (G-61). Cash on Hand and Bank are different
   * lines on the balance sheet, so a payment whose account nobody named is a
   * question, never a default. With nothing paid there is no account to name,
   * and none is asked for or shown.
   */
  const method =
    purchase.paymentMethod === 'cash' || purchase.paymentMethod === 'transfer'
      ? purchase.paymentMethod
      : null;
  if (paidK > 0 && method === null) {
    /*
     * POS or card names the CHANNEL, not the account the money left, and the
     * books need the account (owner ruling OWN-17): money out of the
     * bank is Bank, physical cash is Cash. Asking "cash or transfer?" again
     * of somebody who just said POS would loop, so they are asked where the
     * money came from, and shown how to say it.
     */
    if (purchase.paymentMethod === 'pos') {
      return {
        gate: 'CG1',
        reason: 'funding_source',
        question:
          'I know you paid by POS. I just need the source of the money for your books: ' +
          'did it come from your bank account or from physical cash?' +
          (shortAnswer
            ? '\n\nReply *bank* or *cash*, or record it again with where the money came '
            : '\n\nRecord it again with where the money came ') +
          'from, for example: ' +
          '"bought 10 cartons from Emeka for 180k, paid by POS from my bank account".',
      };
    }
    return {
      gate: 'CG1',
      reason: 'funding_source',
      question:
        (purchase.reportedPayment == null
          ? `For the ${formatKobo(amountK)} stock, did you pay it all by cash or by transfer? ` +
            'If you have not paid it all yet, say how much you paid.'
          : `You paid ${formatKobo(paidK)} for this stock. Was that cash or transfer?`) +
        (shortAnswer
          ? '\n\nReply *cash* or *transfer*, or record it again with how you paid, for example: '
          : '\n\nRecord it again with how you paid, for example: ') +
        '"bought 10 cartons from Emeka for 180k, paid transfer".',
    };
  }

  const owedK = amountK - paidK;
  const lines: string[] = ['Please check this before I save it:', ''];
  lines.push(`Stock: ${purchase.description}`);
  if (purchase.supplierMention) lines.push(`From: ${purchase.supplierMention}`);
  /* Shown so the merchant sees the reference Rekoda read and will put on the
   * bill. It never tells two purchases of one total apart (OWN-32, G-92(5)):
   * the same total inside the window is asked SAME or SEPARATE. Exactly as it will be stored and put on the bill, by its kind and
   * number ("Invoice 2231"), never as written: a reference dropped as an
   * amount is never shown, and no letters the merchant or a photo wrote
   * reach the preview text (final-head review of ffb5404; was G-92(2)). */
  const reference = describePurchaseReference(commandPurchaseReference(purchase));
  if (reference) lines.push(`Reference: ${reference.replace(/^Reference /u, '')}`);
  /* The delivery, named on its own line when the merchant counted it. A
   * purchase that moves stock and does not say so in the preview is a stock
   * change nobody confirmed. */
  const arriving = purchaseArrival(purchase);
  if (arriving) lines.push(`Adding to stock: ${arriving.quantity} ${arriving.productMention}`);
  lines.push(`*Amount: ${formatKobo(amountK)}*`);
  if (owedK > 0) {
    lines.push(`Paid: ${paidK > 0 ? `${formatKobo(paidK)} by ${method}` : 'nothing yet'}`);
    lines.push(`Owing to supplier: ${formatKobo(owedK)}`);
  } else {
    lines.push(`Paid in full by ${method}`);
  }
  lines.push('', 'Reply *yes* to save it, or tell me what to change.');
  /* Nothing paid: no account is funded, whatever the model reported. */
  return {
    gate: 'CG2',
    preview: lines.join('\n'),
    amountK,
    paidK,
    method: paidK > 0 ? method : null,
  };
}

/**
 * CG5 — is this message correcting the draft, or starting a new one?
 *
 * The distinction matters because the two have opposite effects: a correction
 * REPLACES a pending draft, and a new command leaves the old one alone. Get it
 * backwards and a merchant fixing a quantity loses the sale they were fixing.
 *
 * Deliberately conservative. A message that only reads as a correction because
 * it begins with "no" is one; a message that names goods and an amount is a
 * new sale even if it opens with "no". When neither is clear the safe answer
 * is `false`, because treating a new sale as a correction destroys a record
 * that was never previewed.
 */
/* After a "not": the words that only state a new record's state ("not paid yet", "not fully paid
 * yet", "not delivered"), unless a figure follows ("not paid 50k" negates an amount). Shared by the
 * phrase and both opener patterns, so an opening "Not paid yet, bought fuel 5k" is a new record as
 * the same words later in the message are (CodeRabbit on #437 at b2703e7). */
const NOT_A_STATE =
  '(?!\\s+(?:(?:yet|fully|completely)\\s+)*(?:yet|paid|delivered|collected|picked\\s+up)\\b(?!\\s+(?:paid|delivered|collected|picked)\\b)(?!\\s*(?:₦|NGN|N)?\\s*\\d))';

const CORRECTION_OPENERS = new RegExp(
  `^\\s*(?:no+|nope|nah|actually|sorry|wait|correction|not${NOT_A_STATE}|it(?:'| i)?s not${NOT_A_STATE}|e no be)\\b`,
  'i',
);

/* A "not" that only says a new record's state ("sold 2 bags for 20k, not paid yet", "not fully
 * paid yet") is not a correction cue: such a message is an ordinary new record, never asked about
 * (owner ruling OWN-102(2): obvious new transactions are not asked about). A "not" that negates an
 * amount ("Bola has not paid 50k, he only paid 5k") still is one (Codex and CodeRabbit on #437 at
 * ccdcc8e). */
const CORRECTION_PHRASES = new RegExp(
  `\\b(?:not${NOT_A_STATE}|instead of|rather than|change (?:it |the )?to|make it|should be)\\b`,
  'i',
);

/* The openers that say on their own that the merchant is correcting ("no", "sorry", "it's not").
 * "Wait" and "actually" only hesitate: "Wait, I also sold 2 bags" is as likely a new record. */
const EXPLICIT_OPENERS = new RegExp(
  `^\\s*(?:no+|nope|nah|sorry|correction|not${NOT_A_STATE}|it(?:'| i)?s not${NOT_A_STATE}|e no be)\\b`,
  'i',
);
/* Words that add a record rather than change one: after any opener ("Sorry, I also sold 2 bags"),
 * the message is as likely a new record, so the opener alone is no evidence (CodeRabbit on #437 at
 * cacc734). */
const ADDS_A_RECORD = /\b(?:also|another|more|extra|too|again|additional|plus)\b/i;

/**
 * Whether a message that reads like a correction says so explicitly (OD-60 A+, owner ruling
 * OWN-102(2), 22 Nov 2026): an explicit opener ("no, it was Bola not Ada"), a correction phrase
 * ("4 wigs instead of 3", "make it 5") or a clear correction. A message whose only cue is a
 * hesitation ("Wait, I also sold 2 bags for 20k") is ambiguous: it is asked whether it changes the
 * waiting record or is another one, and changes nothing.
 */
export function explicitlyCorrects(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  /* A correction phrase alone says nothing explicit: "Sold 2 bags for 20k, total should be 20k" is
   * as likely a new sale as a change, and "Wait, I also bought fuel for 6k, total should be 6k" adds
   * (CodeRabbit on #437 at aff3f63 and b2703e7). Only a whole-message correction
   * (`clearlyCorrects`: "make it 5", "4 wigs instead of 3") or an explicit opener counts. */
  return (
    (EXPLICIT_OPENERS.test(trimmed) && !ADDS_A_RECORD.test(trimmed)) || clearlyCorrects(trimmed)
  );
}

export function looksLikeCorrection(text: string, hasPendingDraft: boolean): boolean {
  if (!hasPendingDraft) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  /* A whole-message correction `clearlyCorrects` accepts ("change the price to 60k") is one here
   * too, so it reaches the same CG5 gates (Codex and CodeRabbit on #437 at fa62d87). */
  return (
    CORRECTION_OPENERS.test(trimmed) || CORRECTION_PHRASES.test(trimmed) || clearlyCorrects(trimmed)
  );
}

/**
 * Whether a message CLEARLY corrects the draft before it (CG5, owner ruling OWN-100), the bar a
 * correction must meet to keep that draft's customer. Stricter than `looksLikeCorrection`, whose
 * bare "not" anywhere also matches a new request ("Sold 2 bags for 20k, not paid yet").
 *
 * The WHOLE message must be a short correction and nothing else (independent review of #437 at
 * b5079a8): an optional opener ("no", "sorry", "wait"), then one of
 *  - "should be", "make it" or "change it to" a figure ("the price should be 60k", "make it 5 wigs");
 *  - one figure instead of / rather than another ("5 wigs instead of 3");
 *  - one figure not another ("4 not 3", "it was 60k not 50k", "she paid 60k not 50k").
 * A figure may carry ₦, N or NGN, commas, a decimal point and "k", and at most one word after it
 * that is not a time or a date ("5pm", "2 days", "tomorrow", "25 Dec" are never figures here).
 * Anything else, whatever wording it contains ("Sold 5 bags, 10k each, total should be 50k"), is
 * not clearly a correction and is asked about: listing new-sale wordings can never be complete, so
 * the shape of a correction is allowed and everything else is refused.
 */
/* A decimal needs a currency sign, a k/m suffix or a measuring unit after it ("2.5 kg"; CodeRabbit
 * on #437 at 400ca58). A bare "4.30" is a time. The units are the measuring ones of `UNIT_WORDS`. */
const MEASURE_UNIT = String.raw`(?:kgs?|g|l|lit(?:re|er)s?|yards?|met(?:re|er)s?)`;
const FIG = String.raw`(?:(?:₦|NGN|N)\s*\d[\d,]*(?:\.\d+)?(?:\s*[km](?![a-z0-9]))?|\d[\d,]*\.\d+\s*[km](?![a-z0-9])|\d[\d,]*\.\d+(?=\s*${MEASURE_UNIT}\b)|\d[\d,]*(?:\s*[km](?![a-z0-9]))?)`;
const TIME_WORD = String.raw`(?:am|pm|o'?clock|h|hrs?|hours?|mins?|minutes?|s|secs?|seconds?|days?|weeks?|months?|years?|st|nd|rd|th|today|tomorrow|tonight|noon|midnight|morning|evening|night|jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december|mon|monday|tue|tues|tuesday|wed|wednesday|thu|thur|thurs|thursday|fri|friday|sat|saturday|sun|sunday)`;
/* A figure, then at most one word that is not a time or a date ("4 wigs", "4pcs", "60k each"). */
/* Words that add to the draft or start another one ("5 more", "5 also", "another") never fill it,
 * nor do words that count records or people ("2 sales", "2 customers", "2 separate"): a request to
 * restructure, not a field corrected. */
const ADDING_WORD = String.raw`(?:more|extra|also|too|again|another|new|additional|plus|and|other|others|sales?|orders?|invoices?|receipts?|payments?|customers?|people|persons?|transactions?|times|different|separate)`;
const AMOUNT = String.raw`${FIG}(?:\s*(?!(?:${TIME_WORD}|${ADDING_WORD})\b)[a-z]+)?`;
const OPENER = String.raw`(?:(?:no+|nope|nah|sorry|wait|actually|correction|oh|ok|okay|e no be)\b[\s,.!:;-]*)*`;
/* Who or which field is corrected: a closed list, never "the other" or "the new" (another sale). */
const FIELD = String.raw`(?:price|unit\s+price|total|amount|quantity|qty|balance|cost|rate|discount|delivery\s+fee|payment)`;
const SUBJECT = String.raw`(?:(?:it|she|he|they|(?:the\s+)?${FIELD})\s+)?`;
const CLEAR_CORRECTION = new RegExp(
  String.raw`^${OPENER}(?:` +
    String.raw`${SUBJECT}(?:should\s+be|make\s+it|change\s+(?:it\s+|(?:the\s+)?${FIELD}\s+)?to)\s+${AMOUNT}(?:,?\s+not\s+${AMOUNT})?` +
    String.raw`|${AMOUNT}\s+(?:instead\s+of|rather\s+than)\s+${AMOUNT}` +
    /* No "for <word>": "4 for Bola, not 3" names someone, and the grammar cannot tell a name from
     * an item ("4 for shoes"), so it is asked about (CodeRabbit on #437 at ebeeadb). */
    String.raw`|(?:(?:it\s+was|it'?s|it\s+is|(?:she|he|they)\s+paid|paid)\s+)?${AMOUNT},?\s+not\s+${AMOUNT}` +
    String.raw`)\s*[.!]*$`,
  'i',
);

/** A correction is a line, never a paragraph: anything longer is asked about, in constant time. */
const MAX_CORRECTION_LENGTH = 80;

export function clearlyCorrects(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length > MAX_CORRECTION_LENGTH) return false;
  return CLEAR_CORRECTION.test(trimmed);
}

/* The words a clear correction is built from, which say nothing about who or what. */
const STRUCTURE_WORDS = new Set([
  'no',
  'noo',
  'nooo',
  'nope',
  'nah',
  'sorry',
  'wait',
  'actually',
  'correction',
  'oh',
  'ok',
  'okay',
  'e',
  'be',
  'should',
  'make',
  'it',
  'change',
  'to',
  'the',
  'instead',
  'of',
  'rather',
  'than',
  'not',
  'was',
  'is',
  's',
  'she',
  'he',
  'they',
  'paid',
  'k',
  'n',
  'ngn',
  'price',
  'unit',
  'total',
  'amount',
  'quantity',
  'qty',
  'balance',
  'cost',
  'rate',
  'discount',
  'delivery',
  'fee',
  'payment',
]);
/* Units and counting words a figure may carry whatever was sold ("60k each", "4pcs"). */
const UNIT_WORDS = new Set([
  'each',
  'pc',
  'pcs',
  'piece',
  'pieces',
  'unit',
  'units',
  'item',
  'items',
  'naira',
  'pack',
  'packs',
  'carton',
  'cartons',
  'dozen',
  'kg',
  'kgs',
  'g',
  'l',
  'litre',
  'litres',
  'liter',
  'liters',
  'yard',
  'yards',
  'metre',
  'metres',
  'meter',
  'meters',
  'set',
  'sets',
  'pair',
  'pairs',
]);
const WORD = /\p{L}+/gu;

/**
 * Whether every word of a clear correction is explained by the draft it corrects (CG5, OWN-100:
 * "the correction names no other customer"). A figure may carry one word, and nothing in the
 * grammar tells "make it 5 wigs" from "make it 5 Tunde": the word must be one of the structure
 * words, a unit, or a plural form of a word of the waiting draft itself (`vocabulary`, its items
 * and products, no names): "wigs" for "wig". Any other word may be a person, so the correction is
 * asked about and inherits nobody (independent review of #437 at ebeeadb).
 *
 * The bare item word itself never explains a correction (OD-63(a) Option B, owner ruling 22 Nov
 * 2026): an item may be named like a person ("Tunde"), and nothing in "4 Tunde not 3" tells the
 * item from somebody else, so it is asked about. The cost is accepted: "make it 4 ankara" for an
 * ankara sale is asked about once.
 */
export function correctionWordsExplained(text: string, vocabulary: Iterable<string>): boolean {
  const known = new Set<string>();
  for (const phrase of vocabulary) {
    for (const w of phrase.toLowerCase().match(WORD) ?? []) known.add(w);
  }
  const lower = text.toLowerCase();
  /* Where a word stands right after a figure ("4 Price"), it is the free item-word position. The
   * figure includes its currency suffix ("4k Price", "1.6m Price"), and leaves whole item words
   * such as "kits" and "mugs" to the vocabulary check. */
  const afterFigure = new Set<number>();
  const suffixes = new Set<number>();
  for (const m of lower.matchAll(/\d[\d,.]*(?:\s*([km])(?![\p{L}\p{N}]))?\s*/gu)) {
    afterFigure.add(m.index + m[0].length);
    if (m[1]) suffixes.add(m.index + m[0].trimEnd().length - 1);
  }
  const explained = (word: string, at: number): boolean => {
    if (suffixes.has(at)) return true;
    /* The bare item word in the item-word position: an item named "Price" or "Set" is still the
     * bare item word there, never a structure or unit word (CodeRabbit on #437 at ccdcc8e). A
     * grammatical word elsewhere ("change the price to 60k" for "ready to wear") is the grammar
     * (CodeRabbit on #437 at 9c587bd). */
    if (known.has(word) && (afterFigure.has(at) || !STRUCTURE_WORDS.has(word))) return false;
    if (STRUCTURE_WORDS.has(word) || UNIT_WORDS.has(word)) return true;
    for (const k of known) {
      if (k.length < 3) continue;
      if (word === `${k}s` || word === `${k}es`) return true;
    }
    return false;
  };
  return [...lower.matchAll(WORD)].every((m) => explained(m[0], m.index));
}

/**
 * The figures a waiting draft holds, which a correction may say were wrong (OD-67 Option B, owner
 * ruling OWN-103(3), 22 Nov 2026). Money is integer kobo, converted once from the contract's naira
 * (`nairaToKobo`); quantities are counts. The two are kept apart: "4 not 3" against a sale of 3 wigs
 * replaces a quantity, never a ₦3 price.
 */
export interface DraftFigures {
  readonly moneyKobo: readonly number[];
  readonly quantities: readonly number[];
}

/* A sale's money as its preview computes it (`gateSale`), or null when its lines are not all
 * numbers the preview could have shown. */
function saleFigures(
  command: Record<string, unknown>,
  items: readonly unknown[],
): MoneyBlock | null {
  const lines: SaleItemLike[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') return null;
    const { name, quantity, unitPrice } = item as Record<string, unknown>;
    if (typeof quantity !== 'number' || typeof unitPrice !== 'number') return null;
    lines.push({ name: typeof name === 'string' ? name : '', quantity, unitPrice });
  }
  const num = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  try {
    return computeMoney(
      saleToDraft({
        items: lines,
        discount: num(command['discount']),
        deliveryFee: num(command['deliveryFee']),
        statedTotal: num(command['statedTotal']),
        reportedPayment: num(command['reportedPayment']),
      }),
    );
  } catch {
    return null;
  }
}

export function draftFigures(command: Record<string, unknown>): DraftFigures {
  const money: number[] = [];
  const quantities: number[] = [];
  const naira = (v: unknown): number | null => {
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 10_000_000_000) return null;
    return nairaToKobo(v);
  };
  const addMoney = (v: unknown) => {
    const k = naira(v);
    if (k !== null) money.push(k);
  };
  const addQuantity = (v: unknown) => {
    if (typeof v === 'number' && Number.isFinite(v) && v > 0) quantities.push(v);
  };
  const items = Array.isArray(command['items']) ? (command['items'] as unknown[]) : [];
  let gross: number | null = 0;
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const { quantity, unitPrice } = item as { quantity?: unknown; unitPrice?: unknown };
    addQuantity(quantity);
    const each = naira(unitPrice);
    if (each === null) {
      if (unitPrice !== undefined) gross = null;
      continue;
    }
    money.push(each);
    /* A line total as the preview shows it: rounded to the kobo the same way (`itemLine`), so a
     * fractional line ("1.5 kg at ₦10.25") is the ₦15.38 the merchant saw (CodeRabbit on #437 at
     * d80426e). */
    const line =
      typeof quantity === 'number' && typeof unitPrice === 'number'
        ? Math.round(quantity * unitPrice * 100)
        : NaN;
    if (Number.isSafeInteger(line)) {
      money.push(line);
      if (gross !== null) gross += line;
    } else {
      gross = null;
    }
  }
  /* A sale's preview shows its line totals and `computeMoney`'s total, never the lines' sum or the
   * sum less discount plus delivery as such (CodeRabbit on #437 at 1ec5a22): those are figures of a
   * sale only through `saleFigures` below. Other records keep the rebuilt sums. */
  const isSale = command['intent'] === 'RecordSale' && items.length > 0;
  if (!isSale && gross !== null && gross > 0) {
    money.push(gross);
    const discount = naira(command['discount']) ?? 0;
    const delivery = naira(command['deliveryFee']) ?? 0;
    if (discount || delivery) money.push(gross - discount + delivery);
  }
  for (const key of ['statedTotal', 'reportedPayment', 'discount', 'deliveryFee', 'amount']) {
    addMoney(command[key]);
  }
  const quantity = command['quantity'];
  if (command['intent'] === 'RecordPurchase') {
    /* The balance the preview shows as "Owing to supplier" is a figure the merchant saw
     * (CodeRabbit on #437 at 600a155). */
    const amountK = naira(command['amount']);
    const paidK = naira(command['reportedPayment']);
    if (amountK !== null && paidK !== null && amountK > paidK) money.push(amountK - paidK);
    const productMention = command['productMention'];
    if (typeof productMention === 'string' && typeof quantity === 'number') {
      addQuantity(stockArrival(productMention, quantity)?.quantity);
    }
  } else {
    addQuantity(quantity);
  }
  /* The balance a part-paid sale preview shows, from the same `computeMoney` the preview uses
   * (CodeRabbit on #437 at 400ca58). Shown only when something was paid and something is owed. */
  if (command['intent'] === 'RecordSale' && items.length > 0) {
    const sale = saleFigures(command, items);
    if (sale) {
      /* The total the preview shows is `computeMoney`'s, which rounds the unit price to the kobo
       * first, so it can differ by a kobo from the gross rebuilt above ("1.5 at ₦0.29" is ₦0.44
       * there, ₦0.43 here). It is a figure the merchant saw whether or not anything was paid, and
       * a CG1 question shows both the stated and the computed total (CodeRabbit on #437). */
      money.push(sale.totalK);
      if (sale.mismatch) money.push(sale.computedTotalK);
    }
    /* A sale whose figures disagree goes to the CG1 question, which shows no balance. */
    if (sale && !sale.mismatch && sale.amountPaidK > 0 && sale.balanceDueK > 0) {
      money.push(sale.balanceDueK);
    }
    /* "Paid over by ₦…" is shown on the preview, so it is a figure the merchant saw. */
    if (sale && !sale.mismatch && sale.overpaymentK > 0) money.push(sale.overpaymentK);
  }
  /* A stock adjustment's preview shows its count ("Adding 3"), whichever way it moves (Codex on
   * #437 at af169b0). */
  const delta = command['quantityDelta'];
  if (typeof delta === 'number') addQuantity(Math.abs(delta));
  return { moneyKobo: money, quantities };
}

/* A figure a correction says was wrong: after "not", "instead of" or "rather than" ("4 not 3",
 * "no, 60k not 50k", "Not paid 5k, it was 4k"), with at most one word after it. */
/* A figure never ends on a comma: "3, amount 60" is the figure 3, then another clause. */
/* A figure keeps its thousands or millions suffix ("5k", "1.5m"; CodeRabbit on #437 at d80426e). */
/* Space comes only after a currency mark, so a long run of spaces is never rescanned from each
 * position (Codex on #449 at 3444bd9); every reader trims the figure. */
const FIGURE_TEXT = String.raw`(?:(?:₦|ngn|n)\s*)?\d(?:[\d,]*\d)?(?:\.\d+)?(?:\s*[km](?![\p{L}\p{N}]))?`;
/* A figure a correction says was wrong: after "not", "instead of" or "rather than", past a word or
 * two that only points at it ("not the 5k", "not paid 5k", "it was 60k not that 50k"), with at most
 * one word after it. */
const REPLACED_FIGURE = new RegExp(
  String.raw`(?:\bnot\s+(?:(?:the|that|this|it|its|it's|was|paid)\s+){0,2}|\binstead\s+of\s+(?:the\s+)?|\brather\s+than\s+(?:the\s+)?)(${FIGURE_TEXT})(?:\s*([\p{L}]+))?`,
  'giu',
);
/* Every figure in a stretch of text, with the word after it: the last one before a "not" is the
 * figure that replaces what follows. */
const ANY_FIGURE = new RegExp(String.raw`(${FIGURE_TEXT})(?:\s*([\p{L}]+))?`, 'giu');
/* A "not", "instead of" or "rather than" a figure follows closely: each one must be read above, or
 * the correction cannot be checked and is asked about. */
const NEGATED_FIGURE = /\b(?:not|instead\s+of|rather\s+than)\b[^\d.!?]{0,12}\d/giu;
const MONEY_WORDS = new Set(['naira', 'each', 'k']);
const MONEY_FIELD =
  /\b(?:price|total|amount|balance|cost|rate|discount|fee|payment|paid|pay|charge)\b/iu;
const QUANTITY_FIELD = /\b(?:quantity|qty|pieces|pcs|units|count)\b/iu;

/** A figure's kind from how it is written: money (₦, NGN, "k", "m", "naira", "each"), a quantity
 * (a unit after it: "3 pcs", "1.5 kg"), or nothing said ("3", "3 wigs", "1.5"). A unit wins over a
 * decimal point: "1.5 kg" is a weight, never ₦1.50 (CodeRabbit on #437 at d80426e). */
function figureKind(figure: string, word: string | undefined): 'money' | 'quantity' | null {
  const f = figure.toLowerCase();
  if (/^(?:₦|ngn|n)/u.test(f) || /[km]$/u.test(f)) return 'money';
  const w = word?.toLowerCase();
  if (w && MONEY_WORDS.has(w)) return 'money';
  if (w && UNIT_WORDS.has(w) && w !== 'naira') return 'quantity';
  return null;
}

/** The sense of a figure nothing marks: an unmarked decimal ("1.5") is read as money. */
function guessedKind(figure: string | undefined): 'money' | null {
  return figure?.includes('.') ? 'money' : null;
}

/** A figure as integer kobo, by integer arithmetic only: "50k" is 5,000,000; "1.5m" is
 * 150,000,000; "₦4.50" is 450. */
function figureKobo(figure: string): number | null {
  const m = /^(?:₦|ngn|n)?\s*(\d+)(?:\.(\d+))?\s*([km])?$/u.exec(
    figure.toLowerCase().replace(/,/gu, ''),
  );
  if (!m?.[1]) return null;
  const perUnit = m[3] === 'm' ? 100_000_000 : m[3] === 'k' ? 100_000 : 100;
  const frac = m[2] ?? '';
  const scale = 10 ** frac.length;
  const fracKobo = (Number(frac || '0') * perUnit) / scale;
  if (!Number.isInteger(fracKobo)) return null;
  const kobo = Number(m[1]) * perUnit + fracKobo;
  return Number.isSafeInteger(kobo) ? kobo : null;
}

/**
 * Whether every figure a correction says was wrong is one the waiting draft holds, read in its own
 * sense (OD-67 Option B, fail closed; owner ruling OWN-103(3)). "4 not 3" beside a sale of 3 wigs
 * fits; beside a ₦5,000 expense it does not, and is asked about, changing nothing. A figure written
 * as money ("50k", "₦3,000", "4.50k", "60k each") is compared with the draft's money in kobo; one
 * with a unit after it ("3 pcs") with its quantities; any other takes the sense of the figure it is
 * replaced by, then of the field the message names ("price", "paid"), and otherwise the draft's
 * quantities when it has any ("4 wigs not 3" beside a sale), else its money ("6000 not 5000" beside
 * an expense). A correction that names no replaced figure ("make it
 * 5", "no, it was Bola not Ada") has nothing to check and fits.
 */
export function replacedFiguresFit(text: string, draft: DraftFigures): boolean {
  const lower = text.toLowerCase();
  const replaced = [...lower.matchAll(REPLACED_FIGURE)];
  /* A negated figure the reading above cannot place is unchecked, so it is asked about
   * (CodeRabbit on #437 at 4a5fd80). */
  if (replaced.length < [...lower.matchAll(NEGATED_FIGURE)].length) return false;
  let from = 0;
  for (const m of replaced) {
    const figure = m[1]?.trim();
    if (!figure) continue;
    /* Each figure's sense comes from its own clause: its own marker or unit, the figure it is
     * replaced by, the field it names, never another clause's (CodeRabbit on #437 at 4a5fd80). */
    /* ...and never another sentence's: "No, discount should be 5k. Quantity should be 4 pcs not 3"
     * reads the 3 beside "Quantity", not "discount" (CodeRabbit on #437 at 156621f). A comma stays
     * inside the clause, so "60k, not 50k" keeps its replacement. */
    const clause = lower.slice(from, m.index).split(SENTENCE_BREAK).at(-1) ?? '';
    from = m.index + m[0].length;
    const before = [...clause.matchAll(ANY_FIGURE)].at(-1);
    const field = MONEY_FIELD.test(clause)
      ? 'money'
      : QUANTITY_FIELD.test(clause)
        ? 'quantity'
        : null;
    const replacementFigure = before?.[1]?.trim();
    const replacedMarked = figureKind(figure, m[2]);
    const replacementMarked = replacementFigure ? figureKind(replacementFigure, before?.[2]) : null;
    /* An unmarked decimal is read as money only when nothing explicit says otherwise: the field
     * the message names wins over the guess, so "quantity should be 2 not 1.5" is a quantity
     * (CodeRabbit on #437 at 400ca58). A marked figure still conflicts with the field. */
    /* One half marked ("2 kg not 1.5") gives the other half its sense before any decimal guess;
     * two halves marked differently still conflict below (CodeRabbit on #437 at ddba9a7). */
    const replacedKind =
      replacedMarked ?? (field || replacementMarked ? null : guessedKind(figure));
    const replacementKind =
      replacementMarked ?? (field || replacedMarked ? null : guessedKind(replacementFigure));
    /* Both figures written with their own sense must agree: "4 pc not ₦3" puts a count in place
     * of an amount, and is asked about (CodeRabbit on #437 at 6b3fc05). */
    if (replacedKind && replacementKind && replacedKind !== replacementKind) return false;
    const own = replacedKind ?? replacementKind;
    if (own && field && own !== field) return false;
    let kind = own ?? field;
    if (!kind) {
      /* Two or more figures with nothing to say which is which: asked about. One alone is read
       * as the draft's quantity when it has any ("4 not 3" beside 3 wigs), else its money. */
      if (replaced.length > 1) return false;
      kind = draft.quantities.length > 0 ? 'quantity' : 'money';
    }
    if (kind === 'quantity') {
      const count = Number(figure.replace(/,/gu, ''));
      if (!draft.quantities.includes(count)) return false;
    } else {
      const kobo = figureKobo(figure);
      if (kobo === null || !draft.moneyKobo.includes(kobo)) return false;
    }
  }
  return true;
}

/**
 * Whether a correction's reading changes a financial figure the merchant did not name (OD-76 Option
 * A, owner ruling OWN-107). "No, 4 not 3" names a quantity; a reading of it that also changes what
 * was paid, a price, a quantity, a discount, a delivery fee or an amount changes something the
 * merchant never mentioned, so it is asked about and nothing is replaced.
 *
 * Each figure the correction's words hold answers for one change only, in its own sense (CodeRabbit
 * on #437 at c5392f0): a change counts as named by its new value, or by its old value when it falls
 * to nothing ("no discount, not 2k"). So "price 50k not 40k" names the price, never also a payment
 * of 50k. A plain figure equal to a quantity of the draft or the reading is that quantity, never
 * also a price ("No, 4 not 3" names no ₦4). A stated total the correction does not name must equal
 * the total its corrected lines compute, and one the reading drops must have been the computed one.
 */
export function unnamedFiguresChanged(
  text: string,
  stored: Record<string, unknown>,
  reading: Record<string, unknown>,
): boolean {
  const lines = (v: unknown) =>
    Array.isArray(v)
      ? (v as unknown[]).filter((i): i is Record<string, unknown> => !!i && typeof i === 'object')
      : [];
  const before = lines(stored['items']);
  const after = lines(reading['items']);
  const count = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  const seenQuantities = new Set<number>();
  for (const v of [
    ...before.map((l) => l['quantity']),
    ...after.map((l) => l['quantity']),
    stored['quantity'],
    reading['quantity'],
    stored['quantityDelta'],
    reading['quantityDelta'],
  ]) {
    const q = count(v) === null ? null : Math.abs(count(v)!);
    if (q !== null) seenQuantities.add(q);
  }
  /* The money figures the merchant wrote, each usable once, with the field its clause names (Codex
   * and CodeRabbit on #437 at 50f1cd9): a figure written as a count or equal to one of the draft's or
   * the reading's quantities is a count, never money. A figure right after "not" is the one its
   * predecessor replaces: the two are a pair and answer only together, for the change from the one
   * to the other, so "price 50k not 40k" names the price change and the 40k never names a payment. */
  const lower = text.toLowerCase();
  const lineKey = (line: Record<string, unknown>) =>
    typeof line['name'] === 'string' ? line['name'].trim().toLowerCase() : '';
  /* The word after a figure, when it names one of the draft's or the reading's lines ("4 caps",
   * "60k wigs"): that figure answers only for that line (CodeRabbit on #437 at 156621f). */
  const itemOf = (word: string | undefined): string | null =>
    word && !NOT_AN_ITEM.has(word) && [...before, ...after].some((l) => sameItem(word, lineKey(l)))
      ? word
      : null;
  /* The line a money figure's clause names when the word after it does not: an item word before it
   * ("wigs price 60k", "price of wigs should be 60k") or after it, short of the next figure ("60k
   * for the wigs", "50k for wigs"). Words naming two lines name none (independent review of #437 at
   * a9b955a). */
  const lineOf = (word: string) =>
    [...before, ...after].map(lineKey).find((k) => k !== '' && sameItem(word, k)) ?? null;
  const clauseItem = (lead: string, rest: string): string | null => {
    const ahead = rest.split(CLAUSE_BREAK)[0]?.split(/\d/u)[0] ?? '';
    const words = [lead.split(CLAUSE_BREAK).at(-1) ?? '', ahead]
      .flatMap((part) => part.match(/\p{L}+/gu) ?? [])
      .filter((w) => !UNIT_WORDS.has(w) && itemOf(w) !== null);
    const lines = new Set(words.map(lineOf));
    if (lines.size === 0) return null;
    return lines.size === 1 ? words[0]! : CONFLICTING_ITEMS;
  };
  /* An item word that fits two lines ("caps" beside "cap" and "red cap") names neither: its figure
   * is asked about rather than given to either (CodeRabbit on #437 at 8018978). */
  const oneLine = (word: string | null): string | null => {
    if (word === null || word === CONFLICTING_ITEMS) return word;
    const keys = new Set([...before, ...after].map(lineKey).filter((k) => sameItem(word, k)));
    return keys.size > 1 ? CONFLICTING_ITEMS : word;
  };
  const money: NamedFigure[] = [];
  /* Counts pair the same way ("4 not 3"): the 3 answers only with the 4, for the one change from 3
   * to 4, never for another line's count (Codex on #437 at 1f99af5). */
  const namedCounts: NamedCount[] = [];
  let end = 0;
  /* Where the next figure's own field words start: past a word the figure before claimed. */
  let fieldStart = 0;
  let previous: NamedFigure | null = null;
  let previousCount: NamedCount | null = null;
  for (const m of lower.matchAll(ANY_FIGURE)) {
    const figure = m[1]?.trim();
    if (!figure) continue;
    /* The gap runs to the figure itself: the word after the last figure ("50k not") is in it. */
    const gap = lower.slice(end, m.index);
    end = m.index + (m[1]?.length ?? 0);
    const fieldGap = lower.slice(fieldStart, m.index);
    const kind = figureKind(figure, m[2]);
    const plain = Number(figure.replace(/,/gu, ''));
    /* Removal wording in the figure's own clause ("remove the 2k discount"): only then, or after a
     * "not" with its field named, may an old value name a figure falling to nothing (CodeRabbit on
     * #437 at ddba9a7). */
    const removal = removes(gap.split(CLAUSE_BREAK).at(-1) ?? '');
    /* A field word before the figure in its clause names it; failing that, the first word after it
     * past "for", "the" and the like ("5k discount", "60k each", "5k for the discount"), which it
     * then claims, so a word between two figures names the one nothing else names ("price 40k
     * discount 5k", "5k discount 2k delivery"; independent review of #437 at 22aa20a, ddba9a7 and
     * 4621600). */
    const ownField = fieldOf(fieldGap);
    const nextWord = ownField === null ? fieldAfter(lower.slice(end)) : null;
    /* A figure with no field word of its own, after one the figure before it claimed ("5k discount
     * 2k"), keeps that word's field rather than fitting any (independent review of #437 at 9d3cbe4). */
    const named = ownField ?? nextWord?.field ?? fieldOf(gap);
    fieldStart = nextWord ? end + nextWord.end : end;
    /* A figure its clause names as money is money, even when it equals a quantity ("price should be
     * 3 not 4"), and so is the one it replaces (Codex on #437 at 00c0620). */
    const namedMoney =
      named !== null ||
      (previous !== null &&
        previous.field !== null &&
        previous.pair === null &&
        PAIRED_GAP.test(gap));
    const isCount = kind !== 'money' && !(kind === null && namedMoney) && Number.isFinite(plain);
    if (isCount) {
      const replacesCount =
        previousCount !== null && PAIRED_GAP.test(gap) && previousCount.pair === null;
      const own: NamedCount = {
        value: plain,
        replaced: replacesCount || NEGATED_GAP.test(gap),
        removal,
        /* The word after a count may name its line ("4 wigs not 3"); resolved against the lines
         * below, and shared by both halves of a pair (CodeRabbit on #437 at ddba9a7). */
        item: m[2] && !NOT_AN_ITEM.has(m[2]) ? m[2] : null,
        pair: null,
        used: false,
      };
      if (replacesCount && previousCount) {
        own.pair = previousCount;
        previousCount.pair = own;
        /* Halves naming different lines name none: asked about (independent review at 8559e79). */
        if (own.item !== null && previousCount.item !== null && own.item !== previousCount.item) {
          own.item = previousCount.item = CONFLICTING_ITEMS;
        }
        own.item ??= previousCount.item;
        previousCount.item ??= own.item;
      }
      namedCounts.push(own);
      previousCount = own;
    } else {
      previousCount = null;
    }
    /* A plain figure that names a line's item is that line's count, never a price, even when the
     * reading leaves the count unchanged ("No, make it 4 caps" read as three caps at ₦4; CodeRabbit
     * on #437 at 156621f). */
    const item = itemOf(m[2]);
    /* A figure its clause names as a quantity ("quantity should be 4") is a count, never a price,
     * whether or not the draft holds it (CodeRabbit on #437 at 8018978). */
    const quantityNamed =
      kind === null && isCount && QUANTITY_FIELD.test(fieldGap.split(CLAUSE_BREAK).at(-1) ?? '');
    if (
      kind === 'quantity' ||
      quantityNamed ||
      (kind === null &&
        isCount &&
        !namedMoney &&
        (seenQuantities.has(plain) || (item !== null && !UNIT_WORDS.has(item))))
    ) {
      previous = null;
      continue;
    }
    const k = figureKobo(figure);
    if (k === null) {
      previous = null;
      continue;
    }
    const replaces = previous !== null && PAIRED_GAP.test(gap) && previous.pair === null;
    const own: NamedFigure = {
      kobo: k,
      field: named,
      replaced: replaces || NEGATED_GAP.test(gap),
      removal,
      item: oneLine(item ?? clauseItem(gap, lower.slice(end))),
      pair: null,
      used: false,
    };
    if (replaces && previous) {
      own.field ??= previous.field;
      previous.field ??= own.field;
      /* Both halves of a pair name the same line, or none: halves naming different lines are asked
       * about, as counts are. */
      if (own.item !== null && previous.item !== null && own.item !== previous.item) {
        own.item = previous.item = CONFLICTING_ITEMS;
      }
      own.item ??= previous.item;
      previous.item ??= own.item;
      own.pair = previous;
      previous.pair = own;
    }
    money.push(own);
    previous = own;
  }
  /* A figure naming an item answers only for a change on that item's line. */
  const fits = (f: NamedFigure, field: FigureField, line: string | null = null) =>
    !f.used &&
    (f.field === null || FIELD_FITS[f.field].includes(field)) &&
    (f.item === null || (line !== null && f.item !== CONFLICTING_ITEMS && sameItem(f.item, line)));
  const use = (f: NamedFigure | undefined) => {
    if (!f) return false;
    f.used = true;
    if (f.pair) f.pair.used = true;
    return true;
  };
  /* The pair naming exactly this change, from its replaced figure to its replacement. */
  const exactPair = (
    field: FigureField,
    was: number | null,
    now: number | null,
    line: string | null = null,
  ) =>
    money.find(
      (f) =>
        !f.replaced &&
        f.pair !== null &&
        f.kobo === now &&
        f.pair.kobo === was &&
        fits(f, field, line) &&
        fits(f.pair, field, line),
    );
  /* Otherwise a change is named by a lone figure for its new value (never one a "not" replaces), or,
   * when it falls to nothing, by a lone figure for its old value; a replaced one only when its own
   * clause names the field ("no discount, not 2k"). Never by a pair's figure, which names only its
   * own change (independent review of #437 at 00c0620). */
  const loose = (
    field: FigureField,
    was: number | null,
    now: number | null,
    line: string | null = null,
  ) =>
    now !== null && now !== 0
      ? money.find((f) => !f.replaced && f.pair === null && f.kobo === now && fits(f, field, line))
      : money.find(
          (f) =>
            f.pair === null &&
            f.kobo === was &&
            fits(f, field, line) &&
            ((f.replaced && f.field !== null) || f.removal),
        );
  const useCount = (c: NamedCount | undefined) => {
    if (!c) return false;
    c.used = true;
    if (c.pair) c.pair.used = true;
    return true;
  };
  /* The pair naming exactly this count change ("4 not 3" for 3 to 4). For stock, its replaced count
   * may be the whole count the preview showed for a fractional one ("Adding to stock: 3" for 3.5);
   * a sale line's count is shown as stored. */
  const exactCount = (
    was: number | null,
    now: number | null,
    shownWhole: boolean,
    line: string | null,
  ) =>
    namedCounts.find(
      (c) =>
        !c.used &&
        !c.replaced &&
        c.pair &&
        c.value === now &&
        was !== null &&
        (c.pair.value === was || (shownWhole && c.pair.value === Math.trunc(was))) &&
        countNamesLine(c, was, line),
    );
  /* Otherwise a count change is named by a lone count for its new value, or, when it falls to
   * nothing, by a lone count for its old value; never by a count a "not" replaces, nor by a pair's
   * count (independent review of #437 at 00c0620). */
  const looseCount = (was: number | null, now: number | null, line: string | null) =>
    namedCounts.find(
      (c) =>
        !c.used &&
        !c.replaced &&
        !c.pair &&
        (now !== null && now !== 0 ? c.value === now : c.value === was && c.removal) &&
        countNamesLine(c, was, line),
    );
  const kobo = (v: unknown, nullIsZero: boolean): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? nairaToKobo(v) : nullIsZero ? 0 : null;
  /* A purchase with no payment stated is paid in full (`gatePurchase`), so "nothing stated" and ₦0
   * are different payments there (CodeRabbit on #437 at c5392f0). */
  const purchase = stored['intent'] === 'RecordPurchase' || reading['intent'] === 'RecordPurchase';
  const paid = (command: Record<string, unknown>) =>
    purchase && command['reportedPayment'] == null
      ? kobo(command['amount'], false)
      : kobo(command['reportedPayment'], true);
  /* Each money change: its field, old and new value, and the line it is on, if any. */
  const changes: Array<[FigureField, number | null, number | null, string | null]> = [];
  /* Each count change: its old and new count, whether the preview showed it whole, and its line. */
  const counts: Array<[number | null, number | null, boolean, string | null]> = [];
  if (purchase) {
    /* Paid in full stays paid in full when only the amount moves: the amount names that change. */
    const wasFull =
      stored['reportedPayment'] == null || paid(stored) === kobo(stored['amount'], false);
    const nowFull =
      reading['reportedPayment'] == null || paid(reading) === kobo(reading['amount'], false);
    if (!(wasFull && nowFull)) changes.push(['payment', paid(stored), paid(reading), null]);
    /* The stock a purchase brings in is what its preview showed ("Adding to stock: 3 cap"): a reading
     * that drops it, or brings in another product the words never name, changes something unnamed
     * (CodeRabbit on #437 at 156621f). Its count is checked with the other counts below. */
    const arrivalBefore = stockArrival(
      stored['productMention'] as string | null | undefined,
      count(stored['quantity']),
    );
    const arrivalAfter = stockArrival(
      reading['productMention'] as string | null | undefined,
      count(reading['quantity']),
    );
    const product = (a: { productMention: string } | null) =>
      a ? a.productMention.toLowerCase() : null;
    const nowProduct = product(arrivalAfter);
    if (
      product(arrivalBefore) !== nowProduct &&
      (nowProduct === null || !namesWords(lower, nowProduct))
    ) {
      return true;
    }
  } else {
    changes.push(['payment', paid(stored), paid(reading), null]);
  }
  changes.push(['discount', kobo(stored['discount'], true), kobo(reading['discount'], true), null]);
  changes.push([
    'fee',
    kobo(stored['deliveryFee'], true),
    kobo(reading['deliveryFee'], true),
    null,
  ]);
  if ('amount' in stored) {
    /* A payment's or an expense's amount is what was paid: "paid 150k not 180k" names it. */
    const intent = stored['intent'] ?? reading['intent'];
    const paidAmount = intent === 'RecordPayment' || ('description' in stored && !purchase);
    changes.push([
      paidAmount ? 'paidAmount' : 'amount',
      kobo(stored['amount'], false),
      kobo(reading['amount'], false),
      null,
    ]);
  }
  if ('quantity' in stored) {
    counts.push([count(stored['quantity']), count(reading['quantity']), true, null]);
  }
  /* A stock adjustment's count is its delta (Codex on #437 at e9b1cb4): named by its size, and a
   * change of direction ("added" read as "removed") is never a figure the words name. */
  if ('quantityDelta' in stored) {
    const was = count(stored['quantityDelta']);
    const now = count(reading['quantityDelta']);
    if (was !== now && (was === null || now === null || Math.sign(was) !== Math.sign(now))) {
      return true;
    }
    counts.push([
      was === null ? null : Math.abs(was),
      now === null ? null : Math.abs(now),
      true,
      null,
    ]);
  }
  /* A price and a quantity are checked on every line the draft had: matched one to one, by its
   * exact name, else its name without case or spaces, else its position when the reading has as many
   * lines. A priced line the reading drops or renames past matching cannot be checked, so it is asked
   * about, never exempted (Codex on #437 at 0bf9298 and c5392f0); a line the reading adds must have
   * its price named (CodeRabbit on #437 at c5392f0). */
  const key = lineKey;
  const used = new Set<number>();
  const pick = (match: (l: Record<string, unknown>, j: number) => boolean) => {
    const j = after.findIndex((l, k) => !used.has(k) && match(l, k));
    if (j < 0) return undefined;
    used.add(j);
    return after[j];
  };
  /* Exact names are matched across every line before any name without case or spaces, and those
   * before any position, so a looser match never takes a later line's exact one (CodeRabbit on #437
   * at ddba9a7). */
  const matched: Array<Record<string, unknown> | undefined> = before.map((line) =>
    pick((l) => typeof l['name'] === 'string' && l['name'] === line['name']),
  );
  for (const [i, line] of before.entries()) {
    matched[i] ??= pick((l) => key(l) !== '' && key(l) === key(line));
  }
  if (after.length === before.length) {
    for (const i of before.keys()) matched[i] ??= pick((_l, j) => j === i);
  }
  /* How many of the draft's lines held a count. */
  const heldBy = (value: number) => before.filter((l) => count(l['quantity']) === value).length;
  /* A count names a line only if its item word names that line and no other line holding the count
   * it replaces, or it has no item word and no other line held that count, so "4 not 3" beside 3
   * wigs and 3 caps, and "4 caps not 3" beside 3 caps and 3 red caps, are asked about (CodeRabbit on
   * #437 at ddba9a7; independent review at 8b7d2c8). An item word that names no line and is no unit
   * ("4 hats" beside wigs and caps), or a lone count beside several lines, cannot be placed either.
   * A count not on a line (a purchase, a stock adjustment) has no line to check. */
  function countNamesLine(c: NamedCount, was: number | null, line: string | null): boolean {
    if (line === null) return true;
    const replaced = c.pair?.value ?? was;
    /* On a one-line draft, a word naming no line is a filler ("4 only not 3", "4 o"). */
    const filler =
      c.item !== null &&
      c.item !== CONFLICTING_ITEMS &&
      before.length <= 1 &&
      after.length <= 1 &&
      ![...before, ...after].some((l) => sameItem(c.item!, key(l)));
    if (c.item !== null && !UNIT_WORDS.has(c.item) && !filler) {
      if (!sameItem(c.item, line)) return false;
      /* The count narrows the lines only when the merchant stated the old one ("4 caps not 2");
       * a lone "4 caps" beside "cap" and "red cap" names neither (independent review at 8559e79). */
      const stated = c.pair !== null || c.removal;
      const alike = before.filter(
        (l) =>
          sameItem(c.item!, key(l)) &&
          (!stated || replaced === null || count(l['quantity']) === replaced),
      );
      return alike.length <= 1;
    }
    if (!c.pair && before.length > 1) return false;
    return replaced === null || heldBy(replaced) <= 1;
  }
  for (const [i, line] of before.entries()) {
    const same = matched[i];
    const price = kobo(line['unitPrice'], false);
    if (!same) {
      /* A line the reading drops loses its quantity as well as its price, priced or not (an
       * order's lines carry none): both must be named (Codex on #437 at e9b1cb4). */
      changes.push(['price', price, null, key(line)]);
      counts.push([count(line['quantity']), null, false, key(line)]);
      continue;
    }
    changes.push(['price', price, kobo(same['unitPrice'], false), key(line)]);
    counts.push([count(line['quantity']), count(same['quantity']), false, key(line)]);
  }
  for (const [j, line] of after.entries()) {
    if (used.has(j)) continue;
    /* A line the reading adds: its price and its quantity must both be named (Codex on #437 at
     * 63cf5fb and e9b1cb4). */
    changes.push(['price', null, kobo(line['unitPrice'], false), key(line)]);
    counts.push([null, count(line['quantity']), false, key(line)]);
  }
  const openCounts = counts.filter(
    ([was, now, whole, line]) => was !== now && !useCount(exactCount(was, now, whole, line)),
  );
  for (const [was, now, , line] of openCounts) {
    if (!useCount(looseCount(was, now, line))) return true;
  }
  /* Exact pairs first, so a pair answers for its own change before any looser reading. */
  const open = changes.filter(
    ([field, was, now, line]) => was !== now && !use(exactPair(field, was, now, line)),
  );
  for (const [field, was, now, line] of open) {
    if (!use(loose(field, was, now, line))) return true;
  }
  /* A total named by a pair ("29.8k not 29.9k") needs its replaced half to be the total before,
   * stated or computed from the lines (CodeRabbit on #437 at ddba9a7). */
  const totalBefore = [
    kobo(stored['statedTotal'], false),
    before.length > 0 ? (saleFigures(stored, before)?.computedTotalK ?? null) : null,
  ];
  const namesTotal = (value: number, pairChecked: boolean) =>
    money.some(
      (f) =>
        !f.replaced &&
        f.kobo === value &&
        fits(f, 'total') &&
        (!pairChecked || f.pair === null || totalBefore.includes(f.pair.kobo)),
    );
  /* Only removal wording lets a reading drop the stated total: restating it ("total should be
   * 29.9k") keeps it (CodeRabbit on #437 at 8018978). */
  const removesTotal = (value: number) =>
    money.some((f) => f.kobo === value && f.removal && fits(f, 'total'));
  /* A stated total the correction does not name must follow from the corrected figures: within
   * `computeMoney`'s tolerance a different one would become the invoice total unasked (Codex on #437
   * at 0bf9298). One the reading drops must have been the total the draft's lines computed, or the
   * invoice total moves unasked (CodeRabbit on #437 at c5392f0). */
  const statedBefore = kobo(stored['statedTotal'], false);
  const statedAfter = kobo(reading['statedTotal'], false);
  if (statedBefore !== statedAfter && !(statedAfter !== null && namesTotal(statedAfter, true))) {
    if (statedAfter !== null) {
      const figures = after.length > 0 ? saleFigures(reading, after) : null;
      if (!figures || figures.computedTotalK !== statedAfter) return true;
      /* A computed total follows only a change to what it is computed from: a stated total stays
       * when none of its inputs moved ("No, paid 4k not 5k" never turns ₦29,900 into ₦30,000;
       * CodeRabbit on #437 at 156621f). */
      const computedBefore = before.length > 0 ? saleFigures(stored, before) : null;
      if (statedBefore !== null && computedBefore?.computedTotalK === figures.computedTotalK) {
        return true;
      }
    } else if (statedBefore !== null && !removesTotal(statedBefore)) {
      const figures = before.length > 0 ? saleFigures(stored, before) : null;
      if (!figures || figures.computedTotalK !== statedBefore) return true;
    }
  }
  return false;
}

/**
 * Whether a correction's words hold a figure that is neither one the waiting draft holds nor one its
 * reading holds (owner ruling OWN-102(2): a correction mixed with another instruction is asked
 * about). Every figure of a correction is a value it replaces, the value it becomes, or one the
 * preview already showed; any other ("No, 4 not 3. Sold 2 bags at 10k to someone else") belongs to
 * something else, which a replacement would silently drop (CodeRabbit on #437 at 156621f). A figure
 * is held if it matches as a count or as money in kobo.
 */
export function correctionHoldsOtherFigures(
  text: string,
  stored: Record<string, unknown>,
  reading: Record<string, unknown>,
): boolean {
  const held = [draftFigures(stored), draftFigures(reading)];
  for (const m of text.toLowerCase().matchAll(ANY_FIGURE)) {
    const figure = m[1]?.trim();
    if (!figure) continue;
    const plain = Number(figure.replace(/,/gu, ''));
    const k = figureKobo(figure);
    const isHeld = held.some(
      (f) =>
        (Number.isFinite(plain) && f.quantities.includes(plain)) ||
        (k !== null && f.moneyKobo.includes(k)),
    );
    if (!isHeld) return true;
  }
  return false;
}

/* A verb that states a record of its own: a sale, a payment, a purchase, an expense or an order. */
const RECORD_VERBS = String.raw`(?:sold|sell|sells|selling|paid|pay|pays|bought|buy|buys|purchased|purchase|spent|spend|spends|ordered|order|orders|received|receive|receives|collected|collect|collects|charged|charge|invoiced|invoice|transferred|transfer|transfers|sent|send|sends|deposited|deposits|depositing|took|take|takes|taking(?![^\S\n,]+(?:cash|transfer|bank|pos|card))|gave|give|gives|got|get|gets|used|use|uses|using(?![^\S\n,]+(?:cash|transfer|bank|pos|card))|refunded|refund|refunds|lent|lend|lends|borrowed|borrow|borrows|returned|return|returns|added|add|adds|removed|remove|removes|spending|paying|buying|receiving|collecting|settled|settles|settle|settling|cleared|clears|clear|clearing|supplied|supply|supplying|restocked|restock|restocks|transferring|sending|refunding|giving|lending|borrowing|charges|charging|invoices|invoicing|purchases|purchasing|ordering|returning|adding|removing|restocking)`;
const RECORD_VERB_AT = new RegExp(
  String.raw`(?<![\p{L}\p{N}])${RECORD_VERBS}(?![\p{L}\p{N}])`,
  'giu',
);
/* The first record verb in a text. */
const RECORD_VERB_FIRST = new RegExp(RECORD_VERB_AT.source, 'iu');
/* The verbs that say money moved for a record already stated ("sold 3 wigs for 90k, she paid 50k"). */
/* A deposit is a payment too ("Ada deposited 6k into my account"; Codex on #449 at 9fa85dc). The
 * bare "deposit" is left out: it is as often the noun ("deposit was 20k"). */
const PAYMENT_VERB =
  /^(?:paid|pay|pays|paying|transferred|transfer|transfers|transferring|sent|send|sends|sending|deposited|deposits|depositing|received|receive|receives|receiving|collected|collect|collects|collecting)$/iu;
/* Words that may stand before a bare count or amount ("at 50", "for 90", "not 3"). */
const FIGURE_LEAD =
  /^(?:at|for|of|is|was|were|be|not|paid|price|amount|total|each|x|now|only|just|about|around|plus|and|then|no|sorry|it|ngn|n|naira)$/iu;
/** Whether the last word before a payment verb is a figure ("for 90k, paid 50k"), not a payer whose
 * name holds a digit ("Shop 3 paid", "Ada3 paid"; Codex on #449 at db2bc8a). A bare number is a
 * figure only after a word that takes one, or with nothing before it. */
function figureBeforeVerb(words: readonly string[]): boolean {
  const token = (words.at(-1) ?? '').replace(/[^\p{L}\p{N}.,]/gu, '').replace(/[.,]+$/u, '');
  if (!/^(?:₦|NGN|N)?\d[\d,.]*(?:k|m|naira)?$/iu.test(token)) return false;
  if (!/^\d[\d,.]*$/u.test(token)) return true;
  const prev = words.at(-2);
  if (prev === undefined || /[^\p{L}\p{N}]$/u.test(prev)) return true;
  return FIGURE_LEAD.test(prev.replace(/[^\p{L}]/gu, ''));
}

/* Who may pay for the record already stated: nobody named, a pronoun, or a figure or method word
 * right before the verb ("for 90k, paid 50k", "she paid 50k"). A name ("to Ada, Bola paid 90k") is
 * another party, so another record. */
const SAME_PAYER =
  /^(?:|she|he|they|i|we|you|customer|and|then|so|ok|okay|cash|transfer|pos|already)$/iu;
/* A payment for the record already stated has nothing of its own: the verb, perhaps whom it was paid
 * to as a pronoun, one figure, at most how ("she paid 50k", "received 50k cash", "paid her 50k by
 * transfer", "paid 90k for them") and at most the balance it leaves ("she paid 50k cash, balance
 * 100k"; Codex on #449 at a4fe7a4), and when, a weekday included ("paid 6k on Monday"; Codex on #449
 * at c5f075f). A purpose, a party or anything else after it ("paid 6k for diesel",
 * "paid 6k on diesel", "paid the mechanic 6k", "paid 6k as well") is a record of its own. */
/* When a payment was made ("yesterday evening", "last month"; Codex on #449 at aafb685). */
/* A part of the day after a weekday ("on Friday evening"; Codex on #449 at e4b2832). */
const PART_OF_DAY = String.raw`(?:\s+(?:morning|afternoon|evening|night))?`;
/* "In the morning" too (Codex on #449 at e4b2832), and a time of day named in words ("at noon", "at
 * midday"; Codex on #449 at 6cc5c40). A promise's time as well ("will pay 50k tomorrow", "next week";
 * Codex on #449 at 1b6f6fc). A clock time in digits ("at 3pm") is left out, so no digit
 * reads as a time rather than a figure: it is still asked about. "Earlier (today)" as "later (today)"
 * is (Codex on #449 at 5edd5cc). */
const PAYMENT_WHEN = String.raw`(?:now|just\s+now|in\s+the\s+(?:morning|afternoon|evening)|at\s+(?:night|noon|midday|midnight|lunch(?:\s*time)?)|(?:today|yesterday|tonight|tomorrow)(?:\s+(?:morning|afternoon|evening|night))?|this\s+(?:morning|afternoon|evening|week|month)|(?:last|next)\s+(?:night|week|month)|(?:later|earlier)(?:\s+today)?|soon)`;
/* How it was made, a named wallet or bank app included ("via opay"; Codex on #449 at aafb685). */
/* A channel a payment was made through, a named Nigerian bank included ("via GTBank", "through
 * Zenith Bank"; Codex on #449 at 5713a56). Read only after "in", "by", "via", "through" or "with". */
const NAMED_BANK = String.raw`(?:gt\s*bank|gtb|zenith|access|uba|first\s*bank|fcmb|fidelity|sterling|wema|union\s+bank|stanbic(?:\s+ibtc)?|ecobank|polaris|keystone|providus|alat)(?:\s+bank)?`;
/**
 * A channel may carry an article or possessive and a card or bank qualifier ("by debit card", "with a
 * bank transfer", "with my debit card", "with her debit card"): how the record's own payment moved,
 * never a second record (Codex on #449 at cab6849 and a704d5a).
 */
/* Each channel reads one way only: "bank transfer" is the "bank" qualifier before "transfer", never
 * also a bare "bank" followed by its own "transfer", so a repeated run of methods cannot backtrack
 * exponentially (independent review of #449 at 69f940d: "Paid" then " by bank transfer" sixteen times
 * took about 2 s). */
const PAYMENT_CHANNEL = String.raw`(?:(?:a|an|the|my|our|her|his|their)\s+)?(?:(?:debit|credit|atm|visa|verve|mastercard|bank|mobile|online)\s+)?(?:cash|transfer|pos|bank(?!\s+(?:cash|transfer|pos|bank|card)(?![\p{L}\p{N}]))|card|opay|palmpay|moniepoint|kuda|paystack|ussd|${NAMED_BANK})`;
/* A conversational closing that states nothing ("Bola paid 40k. Thanks", "paid 40k abeg"; Codex on
 * #449 at f12d1c8). */
const PAYMENT_CLOSING = String.raw`(?:[\s,.;!:&-]+(?:thanks|thank\s+(?:you|u)|thx|please|pls|abeg|o|oh|sir|ma))*`;
/* The same closings at the very end of a message (see `correctionCarriesAnotherRecord`). */
const CORRECTION_CLOSING = new RegExp(
  String.raw`(?:[\s,.;!:&-]+(?:thanks|thank\s+(?:you|u)|thx|please|pls|abeg|o|oh|sir|ma))+[\s,.;!:&-]*$`,
  'iu',
);
/** Whether the text left after a correction is only punctuation and closings ("", ". Thanks",
 * ", please!"). A closing at the end never excuses an instruction before it ("…, also bought rice.
 * Thanks"; Codex on #449 at e27d18b). */
function onlyClosingLeft(rest: string): boolean {
  if (/^[\s.,;:!?]*$/u.test(rest)) return true;
  return ONLY_CLOSING.test(rest);
}
/* `onlyClosingLeft` read in one pass from the start: punctuation, then closings each after a
 * separator, then punctuation. The end-anchored `CORRECTION_CLOSING` searched from every position
 * of a long run of space and rescanned the run each time (CI on #449 at 49713ef). The lookbehind
 * keeps the separator it required before the first closing. */
const CLOSING_WORD = String.raw`(?:thanks|thank\s+(?:you|u)|thx|please|pls|abeg|o|oh|sir|ma)`;
const ONLY_CLOSING = new RegExp(
  String.raw`^[\s.,;:!?&-]*(?<=[\s,.;!:&-])${CLOSING_WORD}(?:[\s,.;!:&-]+${CLOSING_WORD})*[\s,.;!:&-]*$`,
  'iu',
);
/* A word that only qualifies the payment's figure ("paid exactly 6k", "paid the full 6k"; Codex on #449
 * at 1ee8850), as `opensNextCorrection` already reads one in a correction's own head. */
const AMOUNT_QUALIFIER = String.raw`(?:just|only|exactly|(?:a\s+)?total\s+of|the\s+(?:full|sum\s+of)|a\s+full)`;
/* The text ends with a spend or payment and its figure, perhaps "to" ("I spent 6k ", "paid exactly 6k
 * to "): a buying verb next is that spend's purpose (see `recordSegments`). */
const SPEND_FIGURE_BEFORE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:spent|spend|spends|spending|paid|pay|pays|paying)(?:[^\S\n]+(?:her|him|them|me|us|you))?(?:[^\S\n]+${AMOUNT_QUALIFIER})?[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?(?:[^\S\n]+naira)?[^\S\n]+(?:to[^\S\n]+)?$`,
  'iu',
);
/* The same qualifiers at the end of a corrected head's lead ("paid the full 6k not 5k"; Codex on #449
 * at 970df5a). */
const HEAD_AMOUNT_QUALIFIER = new RegExp(String.raw`(?:^|\s+)${AMOUNT_QUALIFIER}$`, 'iu');
/* The payment's own balance may follow it in the next sentence ("Bola paid 40k cash. Balance is
 * 110k"; Codex on #449 at f550fa0): `recordSegments` leaves that sentence on the payment. */
/* A part payment of the record's own total ("paid 40k deposit", "paid 40k upfront", "paid a 40k
 * deposit"): the record's own payment, never a second record (Codex on #449 at 0199d2a). */
const PAYMENT_PART = String.raw`(?:(?:as\s+(?:a\s+|the\s+|my\s+)?)?(?:deposit|down\s*payment|part\s*payment)|upfront|up\s+front|in\s+advance)`;
/* A comma may stand before how or when it was paid ("I paid 6k, cash"; Codex on #449 at 2601444).
 * "a" or "the" may point at the figure ("Bola paid the 40k in cash"; Codex on #449 at c8ebca7). */
/* A total qualifier ("in total", "altogether") is the payment's own, as `HEAD_TOTAL_TAIL` reads one
 * on a corrected head (Codex on #449 at 2e16331). */
const PAYMENT_ONLY = new RegExp(
  String.raw`^\p{L}+(?:\s+(?:her|him|them|me|us|you))?(?:\s+${AMOUNT_QUALIFIER})?(?:\s+(?:a|the)(?=\s*(?:₦|NGN|N)?\s*\d))?\s*(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?(?:(?:\s*,)?\s+(?:cash|transfer|pos|already|in\s+full|in\s+total|total|altogether|in\s+all|${PAYMENT_PART}|${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}|for\s+(?:it|them|that|this|those|these|the\s+(?:goods|items|orders?|sale))))*(?:[\s,;.-]+(?:balance|remaining|outstanding|left)(?:\s+(?:is|of))?\s*(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+(?:left|remaining|outstanding))?)?${PAYMENT_CLOSING}[\s,.;!:&-]*(?:(?:and|then)[\s,]*)?$`,
  'iu',
);
/* The merchant's own destination at the end of a payment, with what may close it, perhaps after when
 * or how it was paid ("into my account yesterday", "to me by transfer"; Codex on #449 at 16a35b1). */
const OWN_DESTINATION = new RegExp(
  String.raw`\s(?:to|into)\s(?:me|us|(?:my|our)\s(?:own\s)?(?:account|bank|acct|shop|business|store|pos|wallet)(?:\s(?:account|bank|acct|wallet))?)(?=(?:\s+(?:cash|transfer|pos|already|in\s+full|${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))*${PAYMENT_CLOSING}[\s,.;!:&-]*$)`,
  'iu',
);
/* The merchant's own account as the source of a payment out ("paid 6k from my account", "from my
 * bank account"; Codex on #449 at 07e4db8), read as `OWN_DESTINATION` is for a payment in: only the
 * merchant's own ("my", "our"), never someone else's account. */
const OWN_SOURCE = new RegExp(
  String.raw`\s(?:from|out\sof)\s(?:my|our)\s(?:own\s)?(?:account|bank|acct|shop|business|store|pos|wallet)(?:\s(?:account|bank|acct|wallet))?(?=(?:\s+(?:cash|transfer|pos|already|in\s+full|${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))*${PAYMENT_CLOSING}[\s,.;!:&-]*$)`,
  'iu',
);
/* The payer's own account as the source of a payment in ("She paid 40k from her account", "from her
 * bank account"; Codex on #449 at 6d034af), read as `OWN_SOURCE` is for a payment out: only a
 * possessive pronoun, which `payerOwnsSource` checks against the payer, never someone else's
 * named account ("from Ada's account"). */
/* An account type may name the payer's own account ("from her savings account"; Codex on #449 at
 * aef2558); the possessive must still agree with the payer. */
const PAYER_SOURCE = new RegExp(
  String.raw`\s(?:from|out\sof)\s(her|his|their)\s(?:own\s)?(?:(?:savings|current|business|personal|salary|bank)\s)?(?:account|bank|acct|wallet)(?:\s(?:account|bank|acct|wallet))?(?=(?:\s+(?:cash|transfer|pos|already|in\s+full|${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))*${PAYMENT_CLOSING}[\s,.;!:&-]*$)`,
  'iu',
);
/* The possessive each payer pronoun takes. */
const PAYER_POSSESSIVE: Readonly<Record<string, string>> = { she: 'her', he: 'his', they: 'their' };

/** Whether the possessive of a payer's source account agrees with the payer before the verb: "she"
 * with "her", "he" with "his", "they" with "their"; a named payer with any of them (whether that
 * name is the held customer's is checked after, as for any payer). Anyone else ("I", nobody named)
 * is left as before. */
function payerOwnsSource(before: string, verb: string, possessive: string): boolean {
  const words = withoutProgressiveAuxiliary(before, verb).trim().split(/\s+/u);
  while (words.length > 1 && SUBJECT_FILLER.test(words.at(-1) ?? '')) words.pop();
  const token = (words.at(-1) ?? '').replace(/[^\p{L}]/gu, '').toLowerCase();
  if (token === '') return false;
  const pronoun = PAYER_POSSESSIVE[token];
  if (pronoun !== undefined) return pronoun === possessive.toLowerCase();
  return !SAME_PAYER.test(token);
}
/* How a payment was made, after its figure ("in cash", "by transfer", "via GTBank", "using cash";
 * Codex on #449 at 514854e): no purpose or party. The channels are `PAYMENT_CHANNEL`'s, wherever the channel stands (Codex on #449 at
 * df1301c). */
const PAYMENT_METHOD_TAIL = new RegExp(
  String.raw`^(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}$`,
  'iu',
);
/* The text ends with a balance figure ("balance 40k, "). */
const BALANCE_BEFORE =
  /(?<![\p{L}\p{N}])(?:balance|remaining|outstanding|left)(?:\s+(?:is|of))?\s*(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+(?:left|remaining|outstanding))?[\s,.;:&-]*(?:(?:and|then)[\s,]*)?$/iu;
/* The held customer as a receipt's source, the name stopping at when or how it was paid, a weekday
 * included ("from Bola on Tuesday"; Codex on #449 at 5650fa7). A name's own hyphen or apostrophe is
 * part of it ("from Ada-Marie", "from O'Neil"; Codex on #449 at 2269231 and 82c71f9). The name may
 * have up to ten words, as `heldNamePrefix` reads the held customer ("from Bola Ade Ige Okafor";
 * Codex on #449 at 09035ce); only a whole match of the held name is ever set aside. */
const PAYMENT_SOURCE = new RegExp(
  String.raw`\sfrom\s(\p{L}+(?:[-'’]\p{L}+)*(?:\s(?!(?:today|yesterday|tonight|this|last|on|cash|transfer|pos|in|by|via|through|with|using|already)(?![\p{L}\p{N}]))[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*){0,9})((?:\s(?:${PAYMENT_WHEN}|(?:on|last|this)\s(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|cash|transfer|pos|already|(?:in|by|via|through|with|using)\s${PAYMENT_CHANNEL}))*[\s,.;!:&-]*)$`,
  'iu',
);
/* With the gerund ("I finished receiving the balance from Ada"; Codex on #449 at dbbe2ad). */
const MERCHANT_RECEIVES =
  /^(?:received|receive|receives|receiving|collected|collect|collects|collecting)$/iu;
/* Words between a payer and the payment verb ("she has paid", "he had already paid"). */
const PAYMENT_AUXILIARY = /^(?:has|have|had|already|just|did)$/iu;

/** The text before a payment verb that may mark it separate: its own sentence, and any sentences
 * with no figure just before it ("No, 6k not 5k. Separately. I paid 6k cash"; independent review of
 * #449 at 5f51a5f). A sentence with a figure belongs to the record it states. */
function markerSpan(before: string): string {
  const sentences = before.split(RECORD_SENTENCE_BREAK);
  const span = [sentences.pop() ?? ''];
  while (sentences.length > 0 && !/\d/u.test(sentences.at(-1) ?? ''))
    span.unshift(sentences.pop() ?? '');
  return span.join(' ');
}

/** Whether a payment segment is the record already stated, paid ("sold 3 wigs for 90k, she paid
 * 50k"), given the text just before its verb. */
function paysForStatedRecord(
  rawBefore: string,
  segment: { verb: string; text: string },
  /* The payment verbs the waiting record's own payment may use, when a draft is known: money coming
   * in beside a purchase or an expense ("received 50k", "she paid me 6k") is another record
   * (independent review of #449 at a430bed). */
  ownPayment: RegExp | null = null,
  /* The waiting draft's customer, who may be named as the payer ("Bola paid 40k"; Codex on #449 at
   * 3cbdce6). */
  party: readonly (readonly string[])[] | null = null,
  /* The whole message, where a sale restated to another customer may stand after the payment as well
   * as before it ("Sorry, Bola paid 40k cash. Sold 3 caps at 50k to Ada"; Codex on #449 at
   * ea4f159). */
  message: string = rawBefore,
): boolean {
  /* A contracted payer ("I've paid 6k") is read as `headSubject` reads one (Codex on #449 at
   * 1ee8850). */
  /* A promise to pay is read by whose it is ("Bola will pay 50k tomorrow"), as a promised share is
   * (Codex on #449 at 1b6f6fc); what follows a promise is held by `newFormWithMore`. */
  const before = expandContractedAuxiliary(rawBefore).replace(FUTURE_PAYER_AUXILIARY, ' ');
  /* Each run of space read as one, so `PAYMENT_ONLY`'s spaces are scanned once (Codex on #449 at
   * db2bc8a). */
  /* Settling a figure is paying it ("Bola settled 40k"; Codex on #449 at 8fde975), in whichever
   * direction the record's own payment goes. */
  const settles = SETTLES.test(segment.verb);
  let paymentText = segment.text.trim().replace(/\s+/gu, ' ');
  /* The merchant's receipt may name the held customer as its source ("I received 40k from Bola";
   * Codex on #449 at 3c6a6a6); anyone else's stays another record. */
  if (MERCHANT_RECEIVES.test(segment.verb)) {
    /* The source's name stops at when or how it was paid ("from Bola yesterday", "from Bola by
     * transfer"; Codex on #449 at 44d3808), which stay for \`PAYMENT_ONLY\` to read. */
    const source = PAYMENT_SOURCE.exec(paymentText);
    /* Read as `heldRecord` reads the draft's customer, so "Ada-Marie" and "O’Neil" compare as
     * the held names do (Codex on #449 at 2269231). */
    const words = source ? (source[1]!.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []) : [];
    /* A pronoun for the held customer ("I received 40k from her") points back at the record's
     * own customer, as the name does (Codex on #449 at 663efbf). */
    const ownSource =
      (isParty(words, party) && !restatedElsewhere(message, words)) ||
      (words.length === 1 &&
        /^(?:her|him|them)$/u.test(words[0]!) &&
        pronounIsHeldCustomer(message, party));
    if (source && ownSource) paymentText = paymentText.slice(0, source.index) + source[2]!;
  }
  /* The merchant's own destination ("paid 40k to me", "into my account") belongs to the record's
   * payment only when that payment comes in to the merchant (a sale's, an order's; Codex on #449 at
   * b5ee0fd). Beside an expense or a purchase, money into the merchant's account is a movement of its
   * own and stays another record (independent review of #449 at ec2bc6a). */
  if (ownPayment !== null && ownPayment !== MONEY_OUT && ownPayment !== NO_PAYMENT) {
    paymentText = paymentText.replace(OWN_DESTINATION, '');
    /* The payer's own account as the source ("She paid 40k from her account"; Codex on #449 at
     * 6d034af) is how that payment came in, when the possessive agrees with the payer. */
    const payerSource = PAYER_SOURCE.exec(paymentText);
    if (payerSource && payerOwnsSource(before, segment.verb, payerSource[1]!))
      paymentText =
        paymentText.slice(0, payerSource.index) +
        paymentText.slice(payerSource.index + payerSource[0].length);
  }
  if (ownPayment === MONEY_OUT) paymentText = paymentText.replace(OWN_SOURCE, '');
  if (!(PAYMENT_VERB.test(segment.verb) || settles) || !PAYMENT_ONLY.test(paymentText))
    return false;
  if (ownPayment && (settles ? ownPayment === NO_PAYMENT : !ownPayment.test(segment.verb)))
    return false;
  if (payeeElsewhere(segment.text, ownPayment)) return false;
  /* A payment its own sentence calls separate or additional ("Separately, I paid 6k cash") is never
   * the record's own (Codex on #449 at 86ebafa). */
  if (ADDS_ANOTHER_RECORD.test(markerSpan(before))) return false;
  if (ownPayment === MONEY_OUT && /^\p{L}+\s+(?:me|us)(?![\p{L}\p{N}])/iu.test(segment.text.trim()))
    return false;
  /* A payment after the balance an earlier payment left is a payment of its own ("paid 50k, balance
   * 40k, paid 40k"; independent review of #449 at d1734bc). */
  if (BALANCE_BEFORE.test(before)) return false;
  /* An auxiliary or "already" before the verb is not the payer ("she has paid 50k"; Codex on #449
   * at 6724386). */
  /* A progressive auxiliary before a gerund is no payer either: the one before it is ("Bola was
   * paying 40k cash", "She was paying 40k"), as `headSubject` reads it (Codex on #449 at
   * fd28d25). */
  const subject = withoutProgressiveAuxiliary(before, segment.verb);
  const words = subject.trim().split(/\s+/u);
  while (words.length > 1 && SUBJECT_FILLER.test(words.at(-1) ?? '')) words.pop();
  /* A payer labelled with a dash ("Ada — paid 40k cash") is checked like one labelled with a colon
   * (Codex on #449 at d8295da). */
  if (words.length > 1 && /^[-\u2013\u2014]+$/u.test(words.at(-1) ?? '')) {
    words.pop();
    if (figureBeforeVerb(words)) return true;
    if (MERCHANT_RECEIVES.test(segment.verb))
      return /^(?:i|we)$/iu.test((words.at(-1) ?? '').replace(/[^\p{L}]/gu, ''));
    return (
      isParty(payerSpan(subject).words, party) &&
      !restatedElsewhere(message, payerSpan(subject).words)
    );
  }
  const token = (words.at(-1) ?? '').replace(/[^\p{L}\p{N}]/gu, '');
  /* A numbered payer ("Customer 10 paid 40k") is that payer, never a figure that ends the record
   * (CodeRabbit on #449 at 25009bf)… */
  if (
    /^\d+$/u.test(token) &&
    /^(?:customer|client|buyer)$/iu.test((words.at(-2) ?? '').replace(/[^\p{L}]/gu, ''))
  )
    /* …and a payer of their own, never the held customer ("Customer 3 paid 40k" beside Bola's
     * sale; Codex on #449 at 3444bd9). */
    return false;
  /* The merchant receives or collects: with no subject of its own ("to Bola, received 50k") or as
   * "I" or "we". Anyone else receiving ("to Bola, Ada received 50k") is another record (Codex on #449
   * at 9100718). */
  if (MERCHANT_RECEIVES.test(segment.verb)) {
    const last = words.at(-1) ?? '';
    /* A receiver given as a label ("Ada: received 40k") is someone else unless it is "I" or "we"
     * (Codex on #449 at e6eb961). */
    if (token !== '' && /:$/u.test(last)) return /^(?:i|we)$/iu.test(token);
    /* So is one labelled with a comma ("Ada, received 40k cash"; Codex on #449 at ba23d11), unless
     * it is "I" or "we" ("I, received 40k cash"; Codex on #449 at 15e569d). */
    const labelled = payerSpan(subject);
    if (labelled.comma)
      return labelled.words.length === 1 && /^(?:i|we)$/iu.test(labelled.words[0]!);
    /* And a third person labelled with a comma, which `payerSpan` sets aside as a filler ("She,
     * received 40k cash"; Codex on #449 at bca8aaa). */
    if (pronounCommaLabel(subject)) return false;
    return (
      token === '' ||
      /[^\p{L}\p{N}]$/u.test(last) ||
      figureBeforeVerb(words) ||
      /^(?:i|we|and|then|so|ok|okay)$/iu.test(token)
    );
  }
  /* Money the merchant pays out ("I paid her 40k", "we sent 40k") is never the payment a sale or an
   * order receives (Codex on #449 at aeea6c2). */
  if (ownPayment && ownPayment !== MONEY_OUT && /^(?:i|we)$/iu.test(token)) return false;
  /* Beside a record that pays money out, only the merchant pays: the customer, "she", "he" or "they"
   * paying is money coming in, another record ("No, 6k not 5k. Customer paid 6k"; independent
   * review of #449 at 5f51a5f). */
  if (ownPayment === MONEY_OUT && /^(?:she|he|they|customer|you)$/iu.test(token)) return false;
  /* "A different customer" is not the held one (Codex on #449 at 7440a8c). */
  if (otherCustomer(words)) return false;
  if (figureBeforeVerb(words) || SAME_PAYER.test(token)) return true;
  /* The held customer, or the record's own party named again as the payer ("sold 3 caps to Bola,
   * Bola paid 50k"; Codex on #449 at e307508), each by the whole name ("to Bola Ige, Ada Ige paid"
   * is another payer; Codex on #449 at feaae82). */
  const payer = payerSpan(subject).words;
  if (payer.length === 0) return true;
  /* A sale this text restates to another customer is not the held customer's: their payment beside
   * it is a record of its own ("Sorry, sold 3 caps at 50k to Ada. Bola paid 40k cash" beside Bola's
   * sale; Codex on #449 at 4ed1a27). */
  if (restatedElsewhere(message, payer)) return false;
  if (isParty(payer, party)) return true;
  const named = new RegExp(
    String.raw`(?<![\p{L}\p{N}])to\s+${payer.map((w) => w.replace(/[^\p{L}\p{N}_]/gu, '')).join(String.raw`\s+`)}(?![\p{L}\p{N}])`,
    'iu',
  );
  return named.test(subject.slice(0, payerSpan(subject).index));
}
/** The text before a gerund with its trailing progressive auxiliaries and fillers set aside ("Bola
 * was paying" reads as "Bola"), so the payer is the word before them, as `headSubject` reads it.
 * Without the gerund the text is unchanged ("it was paid"). Scans back word by word, so a long run of
 * space or letters is read in linear time (Codex on #449 at fd28d25). */
function withoutProgressiveAuxiliary(before: string, verb: string): string {
  if (!/ing$/iu.test(verb)) return before;
  let text = before.trimEnd();
  for (;;) {
    let start = text.length;
    while (start > 0 && !/\s/u.test(text[start - 1]!)) start -= 1;
    const word = text.slice(start);
    if (start === 0 || !(PROGRESSIVE_AUXILIARY.test(word) || SUBJECT_FILLER.test(word))) break;
    text = text.slice(0, start).trimEnd();
  }
  return text;
}
/** Whether a corrected head's tail is only "from" the held customer, perhaps with when or how it
 * was paid ("from Bola", "from Bola by transfer"). */
function heldReceiptSource(after: string, party: readonly (readonly string[])[]): boolean {
  const source = PAYMENT_SOURCE.exec(` ${after}`);
  if (!source || source.index !== 0) return false;
  const words = source[1]!.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
  return isParty(words, party);
}
/* A word that makes a generic payer someone other than the held customer ("a different customer"). */
const OTHER_QUALIFIER =
  /^(?:different|other|another|new|second|separate|third|next|walk-?in|some)$/iu;
/** Whether the payer is a generic customer qualified as someone else ("A different customer paid
 * 40k", "the other buyer paid the rest"; Codex on #449 at 7440a8c). */
function otherCustomer(words: readonly string[]): boolean {
  const token = (words.at(-1) ?? '').replace(/[^\p{L}]/gu, '');
  if (
    !/^(?:customers?|clients?|buyers?|payers?|persons?|people|guys?|man|woman|lady)$/iu.test(token)
  )
    return false;
  /* Within the payer's own clause: at most three words back, none ending a clause. */
  for (let i = words.length - 2; i >= Math.max(0, words.length - 4); i -= 1) {
    const word = words[i]!;
    if (/[.,;:!?]$/u.test(word)) return false;
    if (OTHER_QUALIFIER.test(word.replace(/[^\p{L}-]/gu, ''))) return true;
  }
  return false;
}

/** Whether a payment beside a record that receives money is paid to someone else ("Bola paid him
 * 40k"; CodeRabbit on #449 at 77c1e6d): only "me", "us" or no payee is the merchant. */
function payeeElsewhere(segment: string, ownPayment: RegExp | null): boolean {
  return (
    ownPayment === PAYMENT_VERB &&
    /* Only a verb that moves money has a payee: "sold her 4 caps" names the sale's customer (Codex on
     * #449 at b422a04). */
    PAYMENT_VERB.test(/^\p{L}+/u.exec(segment.trim())?.[0] ?? '') &&
    /* "Her" before a share is the payer's own ("She paid her balance"; Codex on #449 at 6b1e605),
     * qualified as `RELATIVE_AMOUNT` allows ("her full balance"; Codex on #449 at 69253bc). */
    /^\p{L}+\s+(?:him|her|them)(?![\p{L}\p{N}])(?!\s+(?:(?:remaining|outstanding|full|entire|whole|total|complete)\s+)?(?:rest|balance|remainder|remaining|outstanding|difference|debt)(?![\p{L}\p{N}]))/iu.test(
      segment.trim(),
    )
  );
}

/* Words that may stand between a payer and the verb without being the payer ("Ada then paid"), the
 * adverbs of a full payment among them ("Ada has fully paid"; Codex on #449 at 6e33f44). */
/* A completed receipt's auxiliary is no subject either ("I finished receiving 40k"; Codex on #449 at
 * 85c85ca). */
/* "Now" too ("Bola has now paid"; Codex on #449 at 835e017). */
/* "Still" too ("Bola still paid 30k"; Codex on #449 at 86a3443). */
/* And a temporal adverb ("Bola recently paid", "finally", "later", "eventually"; Codex on #449 at
 * 5edd5cc): when the payer paid, never who did. */
const SUBJECT_FILLER =
  /^(?:has|have|had|already|just|only|did|then|so|fully|completely|finished|completed|now|still|recently|finally|later|eventually)$/iu;

/** A third person labelled with a comma as the whole clause before the verb, after any auxiliary
 * ("She, received the balance", "They, already received 40k"; Codex on #449 at 85c85ca and
 * bca8aaa). `payerSpan` sets these aside as fillers, so a receipt checks them here. */
function pronounCommaLabel(before: string): boolean {
  let head = before.trimEnd();
  for (;;) {
    const aux = /(?<![\p{L}\p{N}])(\p{L}+)$/u.exec(head);
    if (!aux || !SUBJECT_FILLER.test(aux[1]!)) break;
    head = head.slice(0, aux.index).trimEnd();
  }
  return /(?:^|[.!?;\n])[^\S\n]*(?:she|he|they|(?:the[^\S\n]+)?customer)[^\S\n]*,$/iu.test(head);
}

/* Words that open a clause without naming anyone ("Yes, paid 40k"). */
const COMMA_LABEL_FILLER =
  /^(?:yes|yeah|yea|also|well|please|abeg|hi|hello|ma|sir|boss|she|he|they|customer|her|him|them|sorry|ok|okay|oh|no)$/iu;
const COMMA_LABEL_VERB = new RegExp(String.raw`^${RECORD_VERBS}$`, 'iu');
/** The payer named just before a payment verb, after any auxiliary: the words since the last
 * punctuation or "and"/"then"/"so", folded, and where they start. */
const PAYER_BOUND = /(?:[,.;:!?\n]|(?<![\p{L}\p{N}])(?:and|then|so|to)(?![\p{L}\p{N}]))/giu;
/* The name in "it was Bola who", "it's Bola that" (up to three words, no punctuation), only when the
 * cleft opens its clause: "Tunde said it was Bola who paid" is read as before. */
const RELATIVE_PAYER_CLEFT =
  /(?:^|[,.;:!?\n])[^\S\n]*it(?:[^\S\n]+(?:was|is)|['’]s)[^\S\n]+([\p{L}\p{N}_]+(?:[^\S\n]+[\p{L}\p{N}_]+){0,2}?)[^\S\n]+(?:who|that)$/iu;
/* The name in "Bola is the one who", "Bola was the one that", opening its clause. */
const RELATIVE_PAYER_ONE =
  /(?:^|[,.;:!?\n])[^\S\n]*([\p{L}\p{N}_]+(?:[^\S\n]+[\p{L}\p{N}_]+){0,2}?)[^\S\n]+(?:is|was)[^\S\n]+the[^\S\n]+one[^\S\n]+(?:who|that)$/iu;
/* Built on first use: `HEAD_PAYMENT_TIME` is declared further down. */
let leadingPayerTime: RegExp | undefined;
function payerSpan(before: string): { words: string[]; index: number; comma?: true } {
  const trimmed = before.replace(/\s+$/u, '');
  let end = trimmed.length;
  for (;;) {
    const aux = /(?<![\p{L}\p{N}])(\p{L}+)$/u.exec(trimmed.slice(0, end));
    if (!aux || !SUBJECT_FILLER.test(aux[1]!)) break;
    end = trimmed.slice(0, aux.index).replace(/\s+$/u, '').length;
  }
  const head = trimmed.slice(0, end);
  /* A payer named through a cleft or relative clause ("it was Bola who paid", "Bola is the one who
   * paid"; Codex on #449 at 6705f89) is that name: only after "it was"/"it is"/"it's" or before "is
   * the one"/"was the one", then "who" or "that". */
  const relative = RELATIVE_PAYER_CLEFT.exec(head) ?? RELATIVE_PAYER_ONE.exec(head);
  if (relative)
    return {
      words: relative[1]!.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [],
      index: relative.index + relative[0].indexOf(relative[1]!),
    };
  /* A payer given as a label ("Ada: paid 40k"; Codex on #449 at 3444bd9). */
  /* Or with a dash ("Ada — paid 40k", "Ada - paid 40k"; Codex on #449 at d8295da). */
  /* A name's own hyphen or apostrophe is part of a label ("O'Neil: paid 30k", "Ada-Marie: paid
   * 30k"), split into words as `heldRecord` splits the draft's customer (Codex on #449 at 163ae42).
   * A label may still start after a stray one that is no part of a word ("-Ada: paid 30k", "'Ada:"),
   * so that payer is read, never lost (independent review of #449 at 313fdb3). */
  const label =
    /(?<![\p{L}\p{N}_](?:['’-])?)([\p{L}\p{N}_]+(?:['’-][\p{L}\p{N}_]+)*(?:[^\S\n]+[\p{L}\p{N}_]+(?:['’-][\p{L}\p{N}_]+)*){0,2})[^\S\n]*(?::|[^\S\n][-\u2013\u2014]+)$/u.exec(
      head,
    );
  if (label)
    return { words: label[1]!.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [], index: label.index };
  /* Or with a comma, when the name is the whole clause ("Ada, paid 40k cash"; Codex on #449 at
   * 4584dfe). "Sorry, paid 50k" names nobody; "sold 3 caps to Bola, paid 50k" is no label. */
  const commaLabel =
    /(?:^|[.!?;\n])[^\S\n]*([\p{L}\p{N}_]+(?:[^\S\n]+[\p{L}\p{N}_]+){0,2})[^\S\n]*,$/u.exec(head);
  if (commaLabel) {
    const words = commaLabel[1]!.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
    if (
      !words.some(
        (w) => HEAD_CONNECTOR.test(w) || COMMA_LABEL_FILLER.test(w) || COMMA_LABEL_VERB.test(w),
      )
    )
      return {
        words,
        index: commaLabel.index + commaLabel[0].indexOf(commaLabel[1]!),
        comma: true,
      };
  }
  /* The last boundary, found in one forward scan (Codex on #449 at 6cd8353: testing each one for
   * another after it was quadratic over repeated commas). */
  let bound: RegExpExecArray | null = null;
  for (const m of head.matchAll(PAYER_BOUND)) bound = m;
  let index = bound ? bound.index + bound[0].length : 0;
  /* A time before the payer is no part of the name ("No, yesterday Bola paid 50k not 40k"; Codex on
   * #449 at 961cbaa), when a name follows it. */
  leadingPayerTime ??= new RegExp(String.raw`^\s*${HEAD_PAYMENT_TIME},?\s+(?=[\p{L}\p{N}_])`, 'iu');
  const leadingTime = leadingPayerTime.exec(head.slice(index));
  if (leadingTime) index += leadingTime[0].length;
  const words =
    head
      .slice(index)
      .toLowerCase()
      .match(/[\p{L}\p{N}_]+/gu) ?? [];
  return {
    words,
    index: index + (head.slice(index).length - head.slice(index).trimStart().length),
  };
}

/** Whether the text restates a sale to a named customer ("sold 3 caps at 50k to Ada") and none of
 * those customers is this payer (Codex on #449 at 4ed1a27). "To her", "to him", "to them" or "to the
 * customer" names nobody new. */
function restatedElsewhere(before: string, payer: readonly string[]): boolean {
  const named: string[][] = [];
  for (const sale of before.matchAll(
    /* Every verb that states a sale (`OWN_VERBS.RecordSale`; Codex on #449 at 9e8baf0), to the end of
     * its sentence; a decimal point is no sentence end ("at 40.5k", as `RECORD_SENTENCE_BREAK`; Codex
     * on #449 at 9adb29c). */
    /(?<![\p{L}\p{N}])(?:sold|sell|sells|selling|charged|charge|charges|charging|invoiced|invoice|invoices|invoicing)(?![\p{L}\p{N}])(?:[^.!?;\n]|[.!?](?=\d))*/giu,
  )) {
    for (const to of sale[0].matchAll(/(?<![\p{L}\p{N}])to\s+/giu)) {
      /* Read with its digits, as `heldRecord` and `payerSpan` read names ("Shop 3", "Shop3"; Codex on
       * #449 at 6e5b8b1), up to an amount, which is no part of a name ("to Bola 40k"). */
      const words = (
        (
          sale[0]
            .slice(to.index + to[0].length)
            .split(
              /[,:]|(?<![\p{L}\p{N}])(?:at|for|on|by|via|with|through|in|and|then|so|today|yesterday|cash|transfer|pos|card)(?![\p{L}\p{N}])|(?:₦|NGN)\s*\d|(?<![\p{L}\p{N}])\d[\d,.]*[km](?![\p{L}\p{N}])|(?<![\p{L}\p{N}])\d{1,3}(?:,\d{3})+|(?<![\p{L}\p{N}])\d{3,}/iu,
            )[0] ?? ''
        )
          .toLowerCase()
          .match(/[\p{L}\p{N}_]+/gu) ?? []
      ).filter((w) => !/^(?:the|a|an|our|my)$/u.test(w));
      if (words.length === 0) continue;
      if (words.length === 1 && /^(?:her|him|them|customer|client|buyer)$/u.test(words[0]!))
        continue;
      named.push(words);
    }
    /* A customer named straight after the verb, before the count ("sold Ada 3 caps") or before "for"
     * after a verb that bills ("invoiced Ada for 3 caps"; Codex on #449 at bc7d768). */
    const direct = DIRECT_CUSTOMER.exec(sale[0]);
    if (direct && (/^\s*\d|^\s*(?:₦|NGN|N)\s*\d/iu.test(direct[2]!) || BILLS.test(sale[0]))) {
      const words = direct[1]!.toLowerCase().match(/\p{L}+/gu) ?? [];
      if (words.length > 0 && !words.some((w) => NOT_DIRECT_CUSTOMER.test(w))) named.push(words);
    }
  }
  return named.length > 0 && !isParty(payer, named);
}

/* After a sale verb: a name of one to three words, then a figure, or "for" (see `restatedElsewhere`). */
const DIRECT_CUSTOMER = /^\p{L}+\s+(\p{L}+(?:\s+\p{L}+){0,2})(\s+(?:(?:₦|NGN|N)\s*)?\d|\s+for\s)/iu;
/* Verbs that bill a customer for something ("invoiced Ada for 3 caps"). */
const BILLS = /^(?:charged|charge|charges|invoiced|invoice)(?![\p{L}\p{N}])/iu;
/* Words straight after a sale verb that never name its customer. */
const NOT_DIRECT_CUSTOMER =
  /^(?:her|him|them|me|us|it|the|a|an|our|my|this|that|these|those|all|only|just|another|extra|about|over|around|more|some|customer|client|buyer)$/u;

/** Whether a payment head's payer, given the text before its verb, is the held customer by name
 * while the message restates the sale to another customer (see `restatedElsewhere`). */
function heldPayerRestatedElsewhere(
  before: string,
  verb: string,
  record: HeldRecord | null,
  message: string,
): boolean {
  if (!(PAYMENT_VERB.test(verb) || SETTLES.test(verb))) return false;
  const payer = payerSpan(before).words;
  return isParty(payer, record?.party) && restatedElsewhere(message, payer);
}

/* Words that may open a message or a clause without naming anybody. */
const UNNAMED_CAPITAL = /^(?:no|sorry|oh|ok|okay|i|it|the|she|he|they|we|paid|amount|total)$/u;
/** Whether "her", "him" or "them" can only be the held customer (Codex on #449 at 663efbf): the
 * message names nobody else in capitals, and the clause straight before the receipt is the
 * correction, opening with the held customer's name and holding its "not <figure>" ("Bola bought
 * 4 caps not 3. I received 40k from her"). Anyone else before it
 * ("Ada came, I received 40k from her", "My landlord came, …") keeps it another record
 * (independent review of #449 at d1e098e). */
function pronounIsHeldCustomer(
  message: string,
  parties: readonly (readonly string[])[] | null | undefined,
): boolean {
  if (!parties || parties.length === 0) return false;
  const partyWords = new Set(parties.flat());
  for (const m of message.matchAll(/(?<![\p{L}\p{N}])\p{Lu}\p{L}*/gu)) {
    const word = m[0].toLowerCase();
    if (!partyWords.has(word) && !UNNAMED_CAPITAL.test(word)) return false;
  }
  const receipt = [
    ...message.matchAll(
      /(?<![\p{L}\p{N}])(?:i|we)[^\S\n]+(?:have[^\S\n]+)?(?:received|receive|got|collected)(?![\p{L}\p{N}])/giu,
    ),
  ].at(-1);
  if (!receipt) return false;
  const clauses = message
    .slice(0, receipt.index)
    .split(/[.,;:!?\n]|(?<![\p{L}\p{N}])(?:and|then|so)(?![\p{L}\p{N}])/iu)
    .map((clause) => clause.trim())
    .filter((clause) => clause !== '');
  const lastClause = clauses.at(-1) ?? '';
  /* The clause before the receipt is the correction itself, with its correcting pair: a clause that
   * brings in someone else ("Bola came with ada", "Bola brought her mum") leaves the pronoun open
   * (re-review of #449 at a9e902f). */
  /* The clause ends at that pair: anyone brought in after it ("… not 3 with tunde", "… not 3 for
   * her husband who owes me 20k") leaves the pronoun open (review of #449 at 3fb113d). */
  if (
    !/(?<![\p{L}\p{N}])not[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?(?:[^\S\n]+naira)?$/iu.test(
      lastClause,
    )
  )
    return false;
  const last = lastClause.toLowerCase().split(/\s+/u);
  return parties.some(
    (party) =>
      party.length > 0 && party.every((w, i) => last[i] === w) && last.length > party.length,
  );
}

/** Whether the words are the held customer's whole name ("Bola Ige", never "Ada Ige"; Codex on #449
 * at feaae82). */
function isParty(
  words: readonly string[],
  parties: readonly (readonly string[])[] | null | undefined,
): boolean {
  return (parties ?? []).some(
    (party) =>
      party.length > 0 && words.length === party.length && words.every((w, i) => w === party[i]),
  );
}

/* What points back at the record before it: "it", "them", the goods or the sale, or a
 * demonstrative standing alone ("for this", "for that too"). A demonstrative that introduces a noun
 * of its own names a different purpose ("for this month's electricity", "for those repairs"; Codex
 * on #449 at bca8aaa). */
const BACK_REFERENCE = String.raw`(?:it|them|(?:that|this|those|these)(?=[^\S\n]*(?:$|[^\p{L}\p{N}\s]|\n|(?:and|then|so|too|also|as|already|now|today|yesterday|tomorrow|cash|by|via|in|with|through|from|to|not|instead|because)(?![\p{L}\p{N}])))|(?:the|that|this|those|these)\s+(?:goods|items|orders?|sale))`;
/* A payment that states its own purpose ("paid 6k for diesel") is its own record; "for it" or "for
 * them" points back at the record before it. */
const OWN_PURPOSE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])for\s+(?!${BACK_REFERENCE}(?![\p{L}\p{N}]))\p{L}`,
  'iu',
);
/* A share paid "on" something ("I paid the rest on diesel") is for a purpose of its own, as "paid 6k on
 * diesel" is; "on" a time ("on time", "on Monday") or on the record itself is not (Codex on #449 at
 * 7440a8c). */
const ON_PURPOSE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])on\s+(?!(?:${BACK_REFERENCE}|time|credit|delivery|arrival|collection|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow|yesterday|the\s+(?:same\s+)?day|\d)(?![\p{L}\p{N}]))\p{L}`,
  'iu',
);
/* A correcting phrase with the figure it names: "not 5k", "instead of the 3", "should be 60k",
 * "make it 5", "change the price to 60k". A "not" with no figure ("not paid yet", "not Ada") is no
 * correcting phrase. */
/* Space before the figure is read once: a second run only after a currency mark (independent review
 * of #449 at fc6b7c9). */
const CORRECTING_PHRASE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(?:not|(?:was|is|were|are)n['’]?t|instead\s+of|rather\s+than)(?:\s+(?:the|that|this|it|its|it's|was|paid)){0,2}|should\s+be|make\s+it|change(?:\s+\p{L}+){0,2}\s+to)\s*(?:(?:₦|NGN|N)\s*)?\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?`,
  'giu',
);
/* A sentence end, never a decimal point (a digit follows it). */
const RECORD_SENTENCE_BREAK = /[.!?](?!\d)|\n/u;

/* A figure, perhaps a receipt's source (up to ten words, as `PAYMENT_SOURCE` reads it; Codex on #449
 * at 09035ce) or the merchant's own destination, perhaps the part of the
 * payment it is ("paid 40k deposit by transfer"; Codex on #449 at 5ac1f9e), perhaps when it was paid
 * ("paid 6k today by transfer"; Codex on #449 at 8d94cb5), then the word that introduces how ("using"
 * too; Codex on #449 at 514854e), perhaps after a comma ("paid 6k, by transfer"; Codex on #449 at
 * 2601444). */
const METHOD_AFTER_FIGURE = new RegExp(
  String.raw`\d(?:\s*[km])?(?:\s+from\s+\p{L}+(?:\s+\p{L}+){0,9}|\s+(?:to|into)\s+(?:me|us|(?:my|our)\s+(?:own\s+)?(?:account|bank|acct|shop|business|store|pos|wallet)(?:\s+(?:account|bank|acct|wallet))?))?(?:\s+${PAYMENT_PART})?(?:\s+(?:${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)))?(?:\s*,)?\s+(?:in|by|via|through|with|using)(?:\s+(?:a|an|the|my|our|her|his|their))?(?:\s+bank)?\s*$`,
  'iu',
);
/** Whether "transfer" after this text is how a payment was made, not a record of its own: right after
 * a figure ("6k transfer"), or after "by", "in", "via", "through" or "with" that follows a figure a
 * record verb in the same sentence stated ("she paid 50k by transfer"). With no such verb before it,
 * "by transfer 20k to Ada" states a record (independent review of #449 at d1734bc). */
function paymentMethodTransfer(before: string, after: string, tail: string | null): boolean {
  /* On the same line: "Transfer" opening a new line is an instruction of its own (Codex on #449 at
   * 3cbdce6). */
  if (/\d(?:\s*[km])?[^\S\n]*$/iu.test(before)) {
    /* Only inside a record's own clause ("bought fuel for 6k transfer"); opening a clause of its own
     * ("…, 3k transfer to Musa", "and 3k transfer", "then 20k transfer") it is a transfer of its own
     * (independent review of #449 at ad95bbc). */
    return (
      new RegExp(RECORD_VERB_AT.source, 'iu').test(lastClause(before)) ||
      ownOpeningFigure(before, after, tail)
    );
  }
  /* A receipt's source may stand between ("received 40k from Bola via transfer"; Codex on #449 at
   * 44d3808); whose source it is, the receipt itself is checked for. */
  /* So may the merchant's own destination ("paid 40k to me by transfer"; Codex on #449 at 16a35b1),
   * which only an incoming payment's reading strips (see `paysForStatedRecord`). */
  if (!METHOD_AFTER_FIGURE.test(before)) return false;
  const sentence = before.split(RECORD_SENTENCE_BREAK).at(-1) ?? '';
  return new RegExp(RECORD_VERB_AT.source, 'iu').test(sentence);
}

/* A future auxiliary between a payer and the payment verb ("Bola will pay the balance"). */
/* A future auxiliary after a subject in its own clause ("She will", "Bola is going to"): a promise.
 * A clause that opens with "Will", "Shall" or "Go" may name a payer (independent review of #449 at
 * 3f0a381). */
const FUTURE_PROMISE =
  /(?<![\p{L}\p{N}])\p{L}+[^\S\n]+(?:will|would|shall|go|gonna|(?:is|are|am)[^\S\n]+going[^\S\n]+to)[^\S\n]*$/iu;
const FUTURE_PAYER_AUXILIARY =
  /(?<![\p{L}\p{N}])(?:will|would|shall|go|gonna|(?:is|are|am)\s+going\s+to)\s*$/iu;

/** Whether a figure follows "for the order" before the next record verb. */
function orderNounHasFigures(text: string, end: number): boolean {
  const rest = text.slice(end);
  const next = new RegExp(RECORD_VERB_AT.source, 'iu').exec(rest);
  const tail = next ? rest.slice(0, next.index) : rest;
  /* Only the balance the payment leaves ("for the order, balance 100k"; Codex on #449 at 60ac4c1)
   * is the payment's own; any other figure is an order of its own. */
  if (ORDER_BALANCE_ONLY.test(tail)) return false;
  return /\d/u.test(tail);
}
/* Nothing but a balance figure, as `PAYMENT_ONLY`'s balance suffix reads it. */
const ORDER_BALANCE_ONLY =
  /^[\s,;-]+(?:balance|remaining|outstanding|left)(?:\s+(?:is|of))?\s*(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+(?:left|remaining|outstanding))?[\s,.;!:&-]*(?:(?:and|then)[\s,]*)?$/iu;

/** Whether a figure follows "transfer", other than a correcting phrase's ("6k transfer not 5k"):
 * then it is a transfer of its own ("6k transfer 6k to Ada", "6k transfer to Musa & Sons 6000"),
 * whatever its recipient's name looks like (Codex on #449 at 3cbdce6 and 806223a; independent
 * review at 02656c3 and 1228206). Linear in the text. */
function transferHasOwnAmount(rest: string, before = ''): boolean {
  /* The balance a payment leaves ("by transfer, balance 100k") is the payment's own (Codex on #449
   * at 919da72). */
  /* So is the record's own total in a clause of its own after it ("by transfer. Total 6k"; CodeRabbit
   * on #449 at 92811e4). */
  /* Only a total the record already states: any other ("by transfer. Total 9k" beside 6k) is a
   * figure of its own (independent review of #449 at cd5c906). */
  const stated = new Set(
    [...before.matchAll(NAIRA_FIGURE)].map((f) => nairaValue(f[0])).filter((v) => v !== null),
  );
  return /\d/u.test(
    rest
      .replace(CORRECTING_PHRASE, ' ')
      .replace(BALANCE_FIGURE, ' ')
      .replace(TRAILING_TOTAL, (total) => {
        const figure = NAIRA_FIGURE.exec(total.replace(/^[^\d]*/u, ''));
        NAIRA_FIGURE.lastIndex = 0;
        const value = figure ? nairaValue(figure[0]) : null;
        return value !== null && stated.has(value) ? ' ' : total;
      }),
  );
}
/* A figure as written ("6k", "6,000", "1.5m"). */
const NAIRA_FIGURE = /\d[\d,]*(?:\.\d+)?(?:\s*[km](?![\p{L}\p{N}]))?/giu;
/** The naira value of a written figure, or null when it cannot be read. */
function nairaValue(written: string): number | null {
  const m = /^(\d[\d,]*(?:\.\d+)?)\s*([km])?$/iu.exec(written.trim());
  if (!m) return null;
  const base = Number(m[1]!.replace(/,/gu, ''));
  if (!Number.isFinite(base)) return null;
  const scale = m[2] ? (m[2].toLowerCase() === 'k' ? 1_000 : 1_000_000) : 1;
  return Math.round(base * scale);
}
/* The record's total, opening a clause or sentence of its own; a figure after it is its own. */
const TRAILING_TOTAL =
  /(?:^\s*|[.,;!?\n]\s*|(?<![\p{L}\p{N}])and\s+)(?:the\s+)?(?:grand\s+)?total(?:\s+(?:is|was|of|came\s+to))?\s*:?\s*(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?\s*$/iu;
/* Only as the suffix a payment leaves, after a comma, semicolon or "and"; "transfer the balance of
 * 6000 to Ada" sends it (Codex on #449 at e6eb961). */
const BALANCE_FIGURE =
  /(?:[,;]|(?<![\p{L}\p{N}])and(?![\p{L}\p{N}]))\s*(?:balance|remaining|outstanding)(?:\s+(?:is|of))?\s*(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?/giu;

/** The text from each record verb to the next one, with the verb. */
function recordSegments(
  text: string,
  /* When the text starts the message, the rest of the message after it: then its opening figure may
   * be the correction's own. */
  tail: string | null = '',
  /* The waiting draft's customer, when known: a discount "gave" to anyone else is a record of its
   * own (Codex on #449 at 4ed1a27). */
  party: readonly (readonly string[])[] | null = null,
  /* Whether the waiting draft can carry a discount: beside one that cannot (an expense, a purchase),
   * "I gave a discount of 6k" is a record of its own (Codex on #449 at ea4f159). */
  holdsDiscount = true,
  /* The whole message this text is read from (see `recordsStated`). */
  context: string | null = null,
): { verb: string; text: string; index: number }[] {
  /* "Transfer" right after a figure, or after "by", "in", "via", "through" or "with", is how it was
   * paid ("6k transfer", "paid 50k by transfer"), never another record (Codex on #449 at ac271a9
   * and a4fe7a4). */
  /* The whole message this text is read from, where a sale restated to another customer may stand
   * (Codex on #449 at 66d2a82). */
  const message = context ?? `${text}${tail ?? ''}`;
  const at = [...text.matchAll(RECORD_VERB_AT)].filter(
    (m) =>
      !(
        /^transfers?$/iu.test(m[0]) &&
        paymentMethodTransfer(text.slice(0, m.index), text.slice(m.index + m[0].length), tail) &&
        /* With any figure of its own after it ("6k transfer 6k to Ada", "6k transfer to Ada 6k") it
         * is a transfer of its own. */
        !transferHasOwnAmount(text.slice(m.index + m[0].length), text.slice(0, m.index))
      ) &&
      /* A participle right after a bare count describes the item ("3 used phones", "4 returned
       * bags"), never another record (Codex on #449 at e307508). On the same line only: a verb that
       * opens a new line after a figure is a record (CodeRabbit on #449 at dcaab48). */
      !(
        /* Only a participle that describes an item ("used", "returned"); "refunded Ada 5000" after a
         * figure is a record (CodeRabbit on #449 at 7441d0d). */
        ITEM_PARTICIPLE.test(m[0]) &&
        /(?<![\d.,])\d+[^\S\n]+$/u.test(text.slice(0, m.index)) &&
        /* With its own amount or recipient ("for 6000 refunded 6000 to Ada", "returned Ada 5000")
         * it is a record (Codex on #449 at 46023f2; independent review at c21c913). */
        !/^\s*(?:(?:₦|NGN|N)?\s*\d|to\s+\p{L}|\p{L}+\s+(?:₦|NGN|N)?\s*\d)/iu.test(
          text.slice(m.index + m[0].length),
        )
      ) &&
      /* "Not fully paid", "not paid in full", "not paid yet" say how much of the record is paid,
       * never another payment (Codex on #449 at 6724386). */
      !(
        /^paid$/iu.test(m[0]) &&
        /(?<![\p{L}\p{N}])not\s+(?:yet\s+|fully\s+|completely\s+)?$/iu.test(
          text.slice(0, m.index),
        ) &&
        /^paid(?:\s+(?:in\s+full|fully|yet))?\s*(?:[,.;!]|$)/iu.test(text.slice(m.index))
      ) &&
      /* A buying verb right after the figure a spend or payment states is that spend's purpose ("I
       * spent 6k buying fuel", "I paid 6k to buy fuel"; Codex on #449 at 1ee8850), never a record of
       * its own; the purpose stays in the spend's text and is read there. */
      !(
        /^(?:buy|buying|purchase|purchasing)$/iu.test(m[0]) &&
        SPEND_FIGURE_BEFORE.test(text.slice(0, m.index))
      ) &&
      /* "Delivery charge" names the sale's own fee, the noun, never a charge of its own (Codex on
       * #449 at 995b13d). */
      !(
        /^charges?$/iu.test(m[0]) &&
        /(?<![\p{L}\p{N}])(?:delivery|shipping|transport|logistics)\s+$/iu.test(
          text.slice(0, m.index),
        )
      ) &&
      /* So is "the charge was", "the total charge was": the noun, after a determiner, saying what
       * it was (Codex on #449 at 166a825); "Charge Ada 3k" is still a verb. */
      !(
        /^charges?$/iu.test(m[0]) &&
        /(?<![\p{L}\p{N}])(?:the|this|that|my|our|your|his|her|their)(?:\s+\p{L}+)?\s+$/iu.test(
          text.slice(0, m.index),
        ) &&
        /^\s+(?:was|is|were|are|came\s+to|comes\s+to)(?![\p{L}\p{N}])/iu.test(
          text.slice(m.index + m[0].length),
        )
      ) &&
      /* "Add" and "remove" state a record only for stock ("add 3 caps to stock"; Codex on #449 at
       * 3cbdce6); "remove the 2k discount" is a correction's own wording. */
      !(
        /^(?:add|adds|added|remove|removes|removed)$/iu.test(m[0]) &&
        !STOCK_WORD.test(text.slice(m.index).split(RECORD_SENTENCE_BREAK)[0] ?? '') &&
        /* …or with a count and an item ("then add 3 caps"; Codex on #449 at e6eb961). */
        !/^\s+\d+\s+(?!(?:k|m|naira)(?![\p{L}\p{N}]))\p{L}/iu.test(
          text.slice(m.index + m[0].length),
        )
      ) &&
      !(holdsDiscount && gaveDiscount(text, m, party, message)) &&
      /* "The purchase" is the waiting record named as a noun ("No, the purchase was 60k not 50k";
       * Codex on #449 at 69253bc), never a purchase verb. */
      !(
        /^purchases?$/iu.test(m[0]) &&
        /(?<![\p{L}\p{N}])(?:the|this|that|my|our)\s+$/iu.test(text.slice(0, m.index))
      ) &&
      /* So is "purchase" naming one of the record's own fields, with or without an article ("No,
       * purchase amount was 60k not 50k"; Codex on #449 at be7468b): the noun before the field and
       * its copula, never a purchase verb. "Purchase 2 lace" is still a verb. */
      !(
        /^purchase$/iu.test(m[0]) &&
        /^\s+(?:amount|price|cost|total|quantity|figure)\s+(?:was|is|were|are|should\s+be)(?![\p{L}\p{N}])/iu.test(
          text.slice(m.index + m[0].length),
        ) &&
        /* Only in the clause its correcting pair ends: "Purchase amount was 5k for lace" is still
         * another purchase (independent review of #449 at fe9816f). */
        nounClauseEndsAtPair(text, m, tail, context)
      ) &&
      /* "Invoice" as a noun is the document a payment was for ("No, the invoice payment from Bola
       * was 50k not 40k", "the payment for the invoice"; Codex on #449 at be7468b): after a
       * determiner, or before "payment". "Invoice Ada 10k" is still a verb. */
      !(
        /^invoices?$/iu.test(m[0]) &&
        (/(?<![\p{L}\p{N}])(?:the|this|that|my|our|her|his|their)\s+$/iu.test(
          text.slice(0, m.index),
        ) ||
          /^\s+payments?(?![\p{L}\p{N}])/iu.test(text.slice(m.index + m[0].length))) &&
        /* Only in the clause its correcting pair ends: "The invoice to Ada is 10k" is still another
         * record (independent review of #449 at fe9816f). */
        nounClauseEndsAtPair(text, m, tail, context)
      ) &&
      /* So is "the order" before what it was ("No, the order was 4 caps not 3"; Codex on #449 at
       * 2702c24), and "order" opening its clause with no determiner ("No, order was for 4 caps not
       * 3"; Codex on #449 at 86de42f): the copula after it makes it the noun. */
      !(
        /^orders?$/iu.test(m[0]) &&
        (/(?<![\p{L}\p{N}])(?:the|this|that|my|our)\s+$/iu.test(text.slice(0, m.index)) ||
          /* Bare, only straight after the correction's opener and before what it was for: "Order
           * was placed for 2 bags" after the correction is a new order (independent review of #449
           * at d1e098e). One place takes each run of space, so a long run of "no" is read in
           * linear time (re-review of #449 at a9e902f). */
          (/^\s*(?:(?:no|sorry|oh|ok|okay)(?![\p{L}\p{N}])(?:\s*[,.!])?\s*)*$/iu.test(
            text.slice(0, m.index),
          ) &&
            /^\s+(?:was|is)\s+(?:for\s+)?\d/iu.test(text.slice(m.index + m[0].length)))) &&
        /^\s+(?:was|is|were|are|should|has|had)(?![\p{L}\p{N}])/iu.test(
          text.slice(m.index + m[0].length),
        )
      ) &&
      /* "For the order" is what a payment was for, the noun, never an order verb (Codex on #449 at
       * 3b30f3a), unless figures follow it before the next verb ("waiting for the order 5 caps at
       * 50k"; independent review of #449 at a8932dc). */
      !(
        /^orders?$/iu.test(m[0]) &&
        /(?<![\p{L}\p{N}])for\s+the\s+$/iu.test(text.slice(0, m.index)) &&
        !orderNounHasFigures(text, m.index + m[0].length)
      ),
  );
  /* A discount clause ends the segment before it, so it never becomes part of that record's text
   * ("Bola paid 40k. I gave her 4k discount"; Codex on #449 at 4b63ca7). */
  const cuts = [...text.matchAll(RECORD_VERB_AT)]
    .filter((m) => holdsDiscount && gaveDiscount(text, m, party, message))
    .map((m) => {
      const before = text.slice(0, m.index);
      /* A comma or point between digits is part of a figure ("paid 40,000 for diesel"), never the
       * clause's boundary (Codex on #449 at bc7d768). */
      const breaks = [...before.matchAll(/[!?;\n]|[.,](?!\d)|(?<!\d)[.,]/gu)];
      const breakAt = breaks.length > 0 ? breaks.at(-1)!.index : -1;
      /* Or the clause's own conjunction and subject ("Bola paid 40k and I gave her 4k discount"),
       * when it comes after the last break (Codex on #449 at 7046dfc). */
      const joined = /(?<![\p{L}\p{N}])(?:and|then)\s+(?:(?:i|we)\s+)?(?:also\s+)?$/iu.exec(before);
      if (joined && joined.index > breakAt) return joined.index;
      return breakAt >= 0 ? breakAt + 1 : m.index;
    });
  return at.map((m, i) => {
    const next = i + 1 < at.length ? at[i + 1]!.index : text.length;
    const cut = cuts.find((c) => c > m.index && c < next);
    return { verb: m[0], index: m.index, text: text.slice(m.index, cut ?? next) };
  });
}

/** Whether a "gave" states the sale's own discount ("gave her 4k discount", "gave a discount of
 * 4k"), a field, never a record (Codex on #449 at f95dd93; `discount-1` in the AI eval dataset). */
function gaveDiscount(
  text: string,
  m: RegExpExecArray | RegExpMatchArray,
  party: readonly (readonly string[])[] | null = null,
  /* The whole message, which may restate the sale to another customer (see `restatedElsewhere`). */
  message: string = text,
): boolean {
  /* Progressive form included ("I am giving her a 5k discount"; Codex on #449 at 5b42f43). */
  if (!/^(?:gave|give|gives|giving)$/iu.test(m[0])) return false;
  const after = text.slice((m.index ?? 0) + m[0].length);
  /* Up to the next record verb: a clause with a verb of its own ("I gave her 4k discount, she paid
   * 40k cash") is a segment of its own, judged as the sale's own payment or as another record (Codex
   * on #449 at c5f075f). */
  const whole = after.split(RECORD_SENTENCE_BREAK)[0] ?? '';
  const nextVerb = RECORD_VERB_FIRST.exec(whole);
  const sentence = nextVerb ? whole.slice(0, nextVerb.index) : whole;
  /* A comma inside a figure ("4,000 discount") is no clause break (CodeRabbit on #449 at 92811e4). */
  const clause =
    sentence.split(
      /[;\n]|,(?!\d{3}(?!\d))|(?<!\d),|(?<![\p{L}\p{N}])(?:and|then)(?![\p{L}\p{N}])/u,
    )[0] ?? '';
  const found = GAVE_DISCOUNT.exec(clause);
  if (!found) return false;
  /* A figure in a later clause of the same sentence ("I gave her 4,000 discount, 2,000 transport")
   * is no part of the discount: the "gave" is then read as a record and asked about (independent
   * review of #449 at cd5c906). */
  if (/\d/u.test(sentence.slice(clause.length))) return false;
  /* Only the sale's own customer receives its discount: no recipient, "her", "him", "them", "the
   * customer", or the held customer by name. Anyone else's discount ("I gave Ada 4k discount" beside
   * Bola's sale) is a record of its own (Codex on #449 at 4ed1a27). */
  const recipient = (found[1] ?? '').toLowerCase().match(/\p{L}+/gu) ?? [];
  const named = recipient.filter((w) => !/^(?:the|our|my|this|that)$/u.test(w));
  if (named.length === 0) return true;
  if (named.length === 1 && /^(?:her|him|them|customer|client|buyer)$/u.test(named[0]!))
    return true;
  /* The held customer is the sale's own only while the message gives the sale no other customer
   * ("Sorry, sold 3 caps at 50k to Ada. I gave Bola 4k discount" is another record; Codex on #449 at
   * 66d2a82), as for a payment. */
  return isParty(named, party) && !restatedElsewhere(message, named);
}

/* A figure, then a passive auxiliary and at most two words, before a record verb ("6k was spent",
 * "3k were paid", "6k was separately spent"; Codex on #449 at 1acad12). */
const PASSIVE_FIGURE =
  /\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?\s+(?:was|were|is|are|been|has\s+been|have\s+been|had\s+been|got)(?:\s+\p{L}+){0,2}\s+$/iu;

/* A figure and a bare passive auxiliary, nothing else, at the end of the text before a verb ("No,
 * 6k was "): the passive form of a corrected head (see `correctionCarriesAnotherRecord`'s opening).
 * A compound auxiliary or "already" is the same head ("6k has been paid", "6k was already paid";
 * Codex on #449 at 5ac1f9e). */
const PASSIVE_HEAD =
  /(^|[\s,.;:!-])((?:₦|NGN|N)?\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?)\s+(?:(?:was|were|is|are)|(?:has|have|had)\s+been)(?:\s+already)?\s+$/iu;

/** A passive payment read as its active form ("No, 4 not 3. 30k was paid" as "… paid 30k"; Codex on
 * #449 at e28c3cd), so it is held to every rule an active payment is. Only when the verb's own text
 * has no figure and no other figure stands before the passive one in its sentence ("6k and 3k was
 * paid" is read as it was). */
function passiveAsActive(
  before: string,
  segment: { verb: string; text: string },
): { before: string; segment: { verb: string; text: string } } {
  if (/\d/u.test(segment.text)) return { before, segment };
  const passive = PASSIVE_HEAD.exec(before);
  if (!passive) return { before, segment };
  const end = passive.index + passive[1]!.length;
  const sentenceStart = before.slice(0, end).search(/[^.!?\n]*$/u);
  if (/\d/u.test(before.slice(sentenceStart, end))) return { before, segment };
  return {
    before: before.slice(0, end),
    segment: {
      ...segment,
      text: `${segment.verb} ${passive[2]}${segment.text.slice(segment.verb.length)}`,
    },
  };
}

/* A figure alone, the whole of a clause, before a verb ("3k paid", "and 3k transfer"), perhaps after
 * a word that adds it ("Also 3,000 paid"; independent review of #449 at 3444bd9). */
const FRONT_FIGURE =
  /^\s*(?:(?:also|plus|another|extra|additional|separately)\s+)?(?:(?:₦|NGN|N)\s*)?\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?\s*$/iu;

/** The last clause of this text: after its last sentence break, comma (never a thousands separator,
 * "6,000"), semicolon, colon (never a time, "10:30"; Codex on #449 at 3444bd9), "&", a spaced dash,
 * "and", "then" or "plus". */
function lastClause(text: string): string {
  return (
    (text.split(RECORD_SENTENCE_BREAK).at(-1) ?? '')
      .split(
        /(?<!\d),|,(?!\d{3}(?!\d))|;|:(?!\d)|&|\s-\s|(?<![\p{L}])(?:and|then|plus)(?![\p{L}])/iu,
      )
      .at(-1) ?? ''
  );
}

/* What may open the correction before its own figure: nothing, or "No,", "Sorry," and the like.
 * Separators stand only between words, which they can never be part of, so it is read in linear time
 * (independent review of #449 at 3444bd9). */
const OWN_OPENING =
  /^[\s,.!:;-]*(?:(?:no|nope|sorry|oh|ok|okay|actually|wait|oops|abeg|biko|please|pls|sir|ma|o|ah|ahh|eh)(?![\p{L}\p{N}])[\s,.!:;-]*)*$/iu;

/** Whether the figure that alone makes up the last clause of `before` is the correction's own
 * opening figure ("No, 6k transfer not 5k"; independent review of #449 at 68fc3de): the text starts
 * the message (`tail`, the rest of the message after this text, is given), only an opener stands
 * before that clause, and no other figure follows in the whole message (outside a correcting
 * phrase). Otherwise it is a record's own ("No, 6k not 5k\n3k paid to Musa",
 * "3k paid to Musa. No, 6k not 5k"; independent review at 3444bd9). */
function ownOpeningFigure(before: string, after: string, tail: string | null): boolean {
  if (tail === null) return false;
  const clause = lastClause(before);
  if (!OWN_OPENING.test(before.slice(0, before.length - clause.length))) return false;
  return !/\d/u.test(`${after}${tail}`.replace(CORRECTING_PHRASE, ' '));
}

/* What follows "gave" when it states a discount: at most a three-word recipient, then "a" and a figure
 * with "discount", or "a discount of" a figure, and nothing after. The recipient is read as short as
 * it can be, so the article is the discount's ("her a 4k discount" names "her"; Codex on #449 at
 * 5713a56). */
const GAVE_DISCOUNT =
  /^\s+(?:(\p{L}+(?:\s+\p{L}+){0,2}?)\s+)??(?:(?:a\s+)?(?:₦|n|ngn\s*)?\d[\d,.]*\s*(?:k|m|naira)?\s+discount|a\s+discount\s+of\s+(?:₦|n|ngn\s*)?\d[\d,.]*\s*(?:k|m|naira)?)\s*[.!]?\s*$/iu;
/* Participles that describe an item after a bare count ("3 used phones", "4 returned bags"). */
const ITEM_PARTICIPLE = /^(?:used|returned)$/iu;

/* Where an addition or removal of stock goes. */
const STOCK_PLACES = ['stock', 'inventory', 'store', 'shelf', 'warehouse'] as const;
/* The same places a stock head may name (CodeRabbit on #449 at 77c1e6d). */
const STOCK_WORD = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:${STOCK_PLACES.join('|')})(?![\p{L}\p{N}])`,
  'iu',
);

/* A share of an amount with no figure ("the rest", "the balance", "in full", "half"), with a
 * possessive ("her remaining balance", "his balance") or no article ("remaining balance") as well
 * (Codex on #449 at 6b1e605; `credit-3` in the AI eval dataset), or bare right after a paying or
 * settling verb ("Ada paid balance", "cleared off balance"; Codex on #449 at 8fde975), or a
 * receiving one ("I received balance from Ada"; Codex on #449 at d951051). A debt cleared with a
 * possessive or an article ("Ada cleared her debt", "settled the debt") is a share too (Codex on #449
 * at 64db4bd). A qualifier before the share ("the full balance", "her entire balance", "full balance")
 * keeps it one (Codex on #449 at 7046dfc). */
const RELATIVE_AMOUNT =
  /(?<![\p{L}\p{N}])(?:(?:the|her|his|their|its|your|my|our)\s+(?:(?:full|entire|whole|total|complete)\s+)?(?:rest|balance|remainder|remaining|outstanding|difference|debts?)|(?:remaining|outstanding)\s+(?:balance|amount|debt)|(?:full|entire|whole)\s+(?:balance|debt)|in\s+full|everything|half|(?<=(?<![\p{L}\p{N}])(?:paid|pay|pays|paying|transferred|transfer|transfers|sent|send|sends|settled|settle|settles|settling|cleared|clear|clears|clearing|received|receive|receives|receiving|collected|collect|collects|collecting)(?:\s+off)?\s+)(?:balance|remainder|difference))(?![\p{L}\p{N}])/iu;
/** Whether a payment segment pays a share with no figure (`RELATIVE_AMOUNT`), or pays in full
 * worded with "fully" or "completely" ("Ada has fully paid", "Ada paid fully"; Codex on #449 at
 * 6e33f44). */
function paysShare(text: string, segment: { index: number; text: string }): boolean {
  return (
    RELATIVE_AMOUNT.test(segment.text) ||
    /(?<![\p{L}\p{N}])(?:fully|completely)\s+$/iu.test(text.slice(0, segment.index)) ||
    /* A recipient of up to five words before the adverb ("paid Ada Ige Okafor fully"; Codex on #449
     * at bc7d768). */
    /^\p{L}+(?:\s+\p{L}+){0,5}\s+(?:fully|completely)(?![\p{L}\p{N}])/iu.test(segment.text)
  );
}
/** Whether the subject before a payment verb is a named payer other than the held customer, the
 * merchant or a pronoun. */
function otherNamedPayer(
  before: string,
  party: readonly (readonly string[])[] | null,
  /* The whole message (see `paysForStatedRecord`; Codex on #449 at ea4f159). */
  message: string = before,
): boolean {
  const words = before.trim().split(/\s+/u);
  while (words.length > 1 && SUBJECT_FILLER.test(words.at(-1) ?? '')) words.pop();
  if (words.length > 1 && /^[-\u2013\u2014]+$/u.test(words.at(-1) ?? '')) words.pop();
  const last = words.at(-1) ?? '';
  const token = last.replace(/[^\p{L}\p{N}]/gu, '');
  /* A payer labelled with a comma is checked like any other ("Ada, paid the balance"; Codex on
   * #449 at ba23d11). */
  const commaLabelled = payerSpan(before);
  if (commaLabelled.comma)
    return !isParty(commaLabelled.words, party) || restatedElsewhere(message, commaLabelled.words);
  if (token === '' || (/[^\p{L}\p{N}]$/u.test(last) && !/:$/u.test(last))) return false;
  if (otherCustomer(words)) return true;
  if (SAME_PAYER.test(token) || HEAD_SUBJECT.test(token) || HEAD_CONNECTOR.test(token))
    return false;
  if (figureBeforeVerb(words)) return false;
  const payer = payerSpan(before).words;
  /* The held customer paying beside a sale restated to another customer pays for a record of their
   * own ("Sorry, sold 3 caps at 50k to Ada. Bola paid the balance"; Codex on #449 at 3ae789f). */
  return payer.length > 0 && (!isParty(payer, party) || restatedElsewhere(message, payer));
}

/** Whether a share paid with no figure goes the other way from the record's own payment ("Customer
 * paid me the rest", "I received the balance" beside an expense; "I paid her the rest" beside a
 * sale; Codex on #449 at 8ece022). */
function relativeWrongWay(
  before: string,
  segment: { verb: string; text: string },
  ownPayment: RegExp | null,
  /* The waiting record's own words ("bought fuel for 6k, paid in full"). */
  heldWords: ReadonlySet<string> | null = null,
): boolean {
  if (ownPayment !== MONEY_OUT && ownPayment !== PAYMENT_VERB) return false;
  const words = before.trim().split(/\s+/u);
  while (words.length > 1 && SUBJECT_FILLER.test(words.at(-1) ?? '')) words.pop();
  /* A payer labelled with a dash ("Customer \u2014 paid the rest"; Codex on #449 at ff81774). */
  if (words.length > 1 && /^[-\u2013\u2014]+$/u.test(words.at(-1) ?? '')) words.pop();
  const token = (words.at(-1) ?? '').replace(/[^\p{L}]/gu, '').toLowerCase();
  /* A figure right before the verb ends the record and names no payer ("bought fuel for 6k, paid in
   * full"), as `paysForStatedRecord` reads it: stripped to its letters, "6k," was read as a payer
   * named "k" (Codex on #449 at 31a51cd). */
  /* Only a figure that nothing names: a payer or record before a suffixed figure ("Ada 10k paid the
   * rest", "Rent 10k paid in full") is still that payer (independent review of #449 at 2e49c23). */
  /* A lead word before the figure ("for 6k", "was 6k") leaves it unnamed only when what comes
   * before the lead is the record's own words, another lead or connector, or nothing: "rent at 10k
   * paid in full" and "Ada was 10k paid the rest" name a record and a payer (verification review of
   * #449 at d0dd3de). */
  const unnamedBefore = (at: number): boolean => {
    const word = words.at(at);
    if (word === undefined || /[^\p{L}\p{N}]$/u.test(word)) return true;
    const bare = word.replace(/[^\p{L}]/gu, '').toLowerCase();
    return (
      FIGURE_LEAD.test(bare) ||
      HEAD_CONNECTOR.test(bare) ||
      figureBeforeVerb(words.slice(0, words.length + at + 1)) ||
      (heldWords !== null && bare !== '' && itemWordHeld(bare, heldWords))
    );
  };
  const prev = words.at(-2);
  const merchant =
    token === '' ||
    token === 'i' ||
    token === 'we' ||
    HEAD_CONNECTOR.test(token) ||
    (figureBeforeVerb(words) &&
      (prev === undefined ||
        /[^\p{L}\p{N}]$/u.test(prev) ||
        (FIGURE_LEAD.test(prev.replace(/[^\p{L}]/gu, '')) && unnamedBefore(-3))));
  const toMe = /^\p{L}+\s+(?:me|us)(?![\p{L}\p{N}])/iu.test(segment.text.trim());
  const moneyIn = MERCHANT_RECEIVES.test(segment.verb) || !merchant || toMe;
  if (ownPayment === MONEY_OUT) {
    /* Beside money going out, a share paid to the merchant is money coming in, straight after the
     * share ("paid the balance to me", "the rest into my account", "the rest back", "half back to
     * me"; independent review of #449 at 2e49c23). Only the share's own "back" or destination counts:
     * "paid in full and drove back" is not (verification review of #449 at d0dd3de). */
    const paidRest = segment.text.trim().slice(segment.verb.length);
    const shareTo = SHARE_TO_MERCHANT.exec(paidRest);
    return (
      moneyIn ||
      (shareTo !== null &&
        (shareTo[1] === undefined ||
          TO_MERCHANT.test(paidRest.slice(shareTo.index + shareTo[0].length))))
    );
  }
  /* Beside money coming in, only "I" or "we" paying out is the other way. */
  /* Settling or clearing a share is paying it out too ("I settled the balance"; Codex on #449 at
   * 1c93b10). */
  return (
    /^(?:i|we)$/u.test(token) &&
    !toMe &&
    (MONEY_OUT.test(segment.verb) || SETTLES.test(segment.verb))
  );
}

/* A share and, straight after it, "back" or the "to"/"into" its destination follows (group 1). The
 * destination is then read with `TO_MERCHANT`. "Fully", "completely" and "the outstanding" are shares
 * too, and a stop may stand before "back to me" (review of #449 at 1bb85a4). */
const SHARE_TO_MERCHANT =
  /(?<![\p{L}\p{N}])(?:rest|balance|remainder|difference|outstanding|half|full|fully|completely|all|everything|it|amount|money)(?:[,.;]?\s+back(?![\p{L}\p{N}])(?![,.;]?\s+(?:to|into)\s)|(?:[,.;]?\s+back)?[,.;]?\s+(to|into)\s+(?=\p{L}))/iu;
/* Where a share is paid when the merchant receives it ("to me", "to my account"). */
/* The destination is the merchant's only when no other noun follows it: "my business partner" or
 * "my shop manager" is someone else (CodeRabbit on #449 at 92811e4). Words that say how, when or
 * why may follow ("to my business by transfer"), and a destination may be compound ("my business
 * account"). */
const MERCHANT_DESTINATION = String.raw`(?:account|bank|acct|shop|business|store|pos|wallet)`;
const TO_MERCHANT = new RegExp(
  String.raw`^(?:me|us|(?:my|our)\s+(?:own\s+)?${MERCHANT_DESTINATION}(?:\s+${MERCHANT_DESTINATION})*)(?![\p{L}\p{N}])(?![^\S\n]+(?!(?:by|via|with|through|in|on|at|today|yesterday|now|already|also|too|and|then|so|cash|transfer|for|from|not|instead|before|after|this|last|earlier|please|pls|sir|ma|o|oh|thanks|abeg)(?![\p{L}\p{N}]))\p{L})`,
  'iu',
);
/* Words straight after "fully paid" that are not a recipient: the merchant, or how, when or why. */
const BARE_NOT_PAYEE =
  /^(?:me|us|to|into|for|in|by|via|with|through|on|at|today|yesterday|already|now|just|also|too|and|then|so|cash|up|off|it|everything|all)$/iu;
/** Whether a share with no figure, beside a record that receives money, is paid to someone other
 * than the merchant: a name before the share ("Bola paid Ada the rest") or "to" anyone but the
 * merchant after it ("Bola paid the rest to him", "to my brother"; independent review of #449 at
 * 990a2b1). */
function relativePaidElsewhere(
  segment: { verb: string; text: string },
  ownPayment: RegExp | null,
  /* The waiting record's own words: its own description before the share is no other purpose ("I
   * paid transport in full" beside transport; Codex on #449 at 9ffd652). */
  heldWords: ReadonlySet<string> | null = null,
): boolean {
  /* Beside a record that pays money out, a bare purpose before the share is another record's ("I
   * paid the electricity bill in full" beside transport; Codex on #449 at 2702c24), as "for
   * electricity" is (`OWN_PURPOSE`). */
  if (ownPayment === MONEY_OUT && !MERCHANT_RECEIVES.test(segment.verb)) {
    const after = segment.text.slice(segment.verb.length);
    const share =
      RELATIVE_AMOUNT.exec(after) ??
      /(?<![\p{L}\p{N}])(?:fully|completely)(?![\p{L}\p{N}])/iu.exec(after);
    if (!share) return false;
    return (
      (
        after
          .slice(0, share.index)
          .toLowerCase()
          .match(/\p{L}+/gu) ?? []
      ).filter(
        (w) =>
          !/^(?:me|us|her|him|them|it|off|the|already|just|also|then|cash|up)$/u.test(w) &&
          !(heldWords && !UNIT_WORDS.has(w) && itemWordHeld(w, heldWords)),
      ).length > 0
    );
  }
  if (ownPayment !== PAYMENT_VERB || MERCHANT_RECEIVES.test(segment.verb)) return false;
  const rest = segment.text.slice(segment.verb.length);
  /* Matched with the verb still in front, so a bare share ("paid balance to Ada") is found and its
   * recipient checked (Codex on #449 at 1c93b10). */
  const found = RELATIVE_AMOUNT.exec(segment.text);
  /* A full payment worded with "fully" or "completely" (`paysShare`) has its recipient checked too:
   * named straight after the verb ("paid Ada fully") or after "to" ("fully paid to Ada"; Codex on
   * #449 at 27da2d1). */
  if (!found) {
    /* A recipient of up to five words ("paid Ada Ige Okafor fully"; Codex on #449 at bc7d768). */
    const payee = /^\s+(\p{L}+(?:\s+\p{L}+){0,4})\s+(?:fully|completely)(?![\p{L}\p{N}])/iu.exec(
      rest,
    );
    if (payee && !/^(?:me|us)$/iu.test(payee[1]!)) return true;
    /* "to" or "into" ("paid the balance into Ada's account"; Codex on #449 at 0a81daa). */
    for (const to of rest.matchAll(/(?<![\p{L}\p{N}])(?:to|into)\s+(?=\p{L})/giu)) {
      if (!TO_MERCHANT.test(rest.slice(to.index + to[0].length))) return true;
    }
    /* With the adverb before the verb, a bare recipient straight after it ("Bola has fully paid
     * Ada", "fully paid my brother"; Codex on #449 at 304aa52). Only the merchant, or a word that
     * says how or when, leaves the payment the record's own. */
    const bare = /^\s+(\p{L}+)/u.exec(rest);
    if (
      bare &&
      !/(?<![\p{L}\p{N}])(?:fully|completely)(?![\p{L}\p{N}])/iu.test(rest) &&
      !BARE_NOT_PAYEE.test(bare[1]!)
    )
      return true;
    return false;
  }
  if (found.index < segment.verb.length) return false;
  const share = { index: found.index - segment.verb.length };
  const before = (
    rest
      .slice(0, share.index)
      .toLowerCase()
      .match(/\p{L}+/gu) ?? []
  ).filter((w) => !/^(?:me|us|already|just|also|then)$/u.test(w));
  if (before.length > 0) return true;
  for (const to of rest
    .slice(share.index)
    .matchAll(/(?<![\p{L}\p{N}])(?:to|into)\s+(?=\p{L})/giu)) {
    if (!TO_MERCHANT.test(rest.slice(share.index + to.index + to[0].length))) return true;
  }
  return false;
}

/** Whether a share is received by someone other than the merchant ("Bola received the balance",
 * "She received the rest"; Codex on #449 at a2d59db): only no subject, "I" or "we" receives. */
function relativeReceivedElsewhere(
  before: string,
  segment: { verb: string; text: string },
  party: readonly (readonly string[])[] | null = null,
  /* The whole message (see `paysForStatedRecord`; Codex on #449 at ea4f159). */
  message: string = before,
): boolean {
  if (!MERCHANT_RECEIVES.test(segment.verb)) return false;
  /* Received "from" someone other than the held customer ("I received the rest from Ada"; Codex on
   * #449 at 30952eb). */
  for (const from of segment.text.matchAll(/(?<![\p{L}\p{N}])from\s+/giu)) {
    const source =
      (
        segment.text
          .slice(from.index + from[0].length)
          .split(
            /[,.;:!?\n]|(?<![\p{L}\p{N}])(?:and|then|so|by|in|via|with|through|as|for|on|today|yesterday)(?![\p{L}\p{N}])/iu,
          )[0] ?? ''
      )
        .toLowerCase()
        .match(/[\p{L}\p{N}_]+/gu) ?? [];
    const named = source.filter((w) => !/^(?:the|our|my)$/u.test(w));
    if (named.length === 0) continue;
    if (named.length === 1 && /^(?:her|him|them|customer|buyer|client)$/u.test(named[0]!)) continue;
    if (!isParty(named, party) || restatedElsewhere(message, named)) return true;
  }
  const words = before.trim().split(/\s+/u);
  while (words.length > 1 && SUBJECT_FILLER.test(words.at(-1) ?? '')) words.pop();
  /* A receiver labelled with a dash ("Bola \u2014 received the balance"; Codex on #449 at 6761911). */
  if (words.length > 1 && /^[-\u2013\u2014]+$/u.test(words.at(-1) ?? '')) words.pop();
  /* A receiver labelled with a comma is someone other than the merchant unless it is "I" or "we"
   * ("Bola, received the balance"; Codex on #449 at 995cc9c), as with a figure. */
  const commaLabelled = payerSpan(before);
  if (commaLabelled.comma) return !commaLabelled.words.every((w) => w === 'i' || w === 'we');
  /* So is a third person labelled with a comma ("She, received the balance"; Codex on #449 at
   * 85c85ca), which `payerSpan` sets aside as a filler. */
  if (pronounCommaLabel(before)) return true;
  const last = words.at(-1) ?? '';
  const token = last.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  if (token === '' || (/[^\p{L}\p{N}]$/u.test(last) && !/:$/u.test(last))) return false;
  return !(token === 'i' || token === 'we' || HEAD_CONNECTOR.test(token));
}

const MAX_OTHER_RECORD_TEXT = 2_000;

/** How many records the text states: a verb with a figure after it, a payment for a record already
 * stated set aside (`paysForStatedRecord`). `afterRecord`: the text follows a correction, whose record
 * its payment may be ("No, price 50k not 40k, she paid 50k", OD-76). */
function recordsStated(
  text: string,
  afterRecord = false,
  ownPayment: RegExp | null = null,
  denied: HeldRecord | null = null,
  /* Whether the record's one payment is already spoken for, by a corrected payment head or an earlier
   * part of the message (Codex on #449 at f61e3b6). */
  payment: {
    paid: boolean;
    party?: readonly (readonly string[])[] | null;
    holdsDiscount?: boolean;
    /* The waiting record's own words, read by `relativePaidElsewhere`. */
    words?: ReadonlySet<string> | null;
  } = { paid: false },
  /* When the text starts the message, the rest of the message after it (see `recordSegments`). */
  tail: string | null = null,
  /* The whole message this text is part of, when it is a part: a sale restated to another customer
   * before a correcting phrase still names the sale's customer for the parts after it ("No, sold 3
   * caps at 50k not 40k to Ada. Bola paid 40k cash"; Codex on #449 at 882e69e). */
  context: string | null = null,
): number {
  let records = 0;
  /* Whether an opening share with no figure was counted as a record (see below). */
  let openingShare = false;
  const whole = context ?? `${text}${tail ?? ''}`;
  for (const segment of recordSegments(
    text,
    tail,
    denied?.party ?? payment.party ?? null,
    denied?.holdsDiscount ?? payment.holdsDiscount ?? true,
    whole,
  )) {
    /* A share someone has not paid ("Bola has not paid the balance", "She hasn't paid the rest")
     * states no payment: neither a record nor the record's own payment (Codex on #449 at 717f688). */
    if (
      !/\d/u.test(segment.text) &&
      (PAYMENT_VERB.test(segment.verb) || SETTLES.test(segment.verb)) &&
      paysShare(text, segment) &&
      /(?:(?<![\p{L}\p{N}])(?:not|never)|n['\u2019]t)(?:\s+(?:yet|fully|already))?\s*$/iu.test(
        text.slice(Math.max(0, segment.index - 40), segment.index),
      )
    )
      continue;
    /* So does a figure someone has not paid ("Bola hasn't paid 50k yet"; Codex on #449 at b5ee0fd):
     * denying a payment states no transaction. */
    if (deniesPaymentFigure(text, segment, denied?.party ?? payment.party ?? null)) continue;
    /* A refund of a share with no figure ("Refunded Ada the balance") is money going out: always
     * a record of its own, as a refund with a figure is (Codex on #449 at b9003e0). So is a share
     * given or lent ("Gave Musa the balance", "Lent Musa the rest"; Codex on #449 at a372066). */
    if (
      !/\d/u.test(segment.text) &&
      /^(?:refund(?:ed|s|ing)?|gave|give|gives|giving|lent|lend|lends|lending)$/iu.test(
        segment.verb,
      ) &&
      RELATIVE_AMOUNT.test(segment.text) &&
      !/(?:(?<![\p{L}\p{N}])(?:not|never)|n['\u2019]t)(?:\s+(?:yet|fully|already))?\s*$/iu.test(
        text.slice(Math.max(0, segment.index - 40), segment.index),
      )
    ) {
      records += 1;
      continue;
    }
    /* Someone else paying a share with no figure ("Ada paid the rest") is a payment of its own
     * (Codex on #449 at 6cd8353; `RecordPayment.relativeAmount`). The held customer or a pronoun
     * paying the rest is left to the record's own payment. */
    if (
      !/\d/u.test(segment.text) &&
      /* Settling a share is paying it ("Ada cleared the balance"; Codex on #449 at 43365f6). */
      (PAYMENT_VERB.test(segment.verb) || SETTLES.test(segment.verb)) &&
      paysShare(text, segment) &&
      (otherNamedPayer(
        /* A promise to pay the rest ("Bola will pay the balance tomorrow") is read by whose it is, as
         * the paid share is (Codex on #449 at 2601444). */
        text.slice(0, segment.index).replace(FUTURE_PAYER_AUXILIARY, ' '),
        denied?.party ?? payment.party ?? null,
        whole,
      ) ||
        relativeWrongWay(
          text.slice(0, segment.index),
          segment,
          ownPayment,
          denied?.words ?? payment.words ?? null,
        ) ||
        /* Or paid to someone else ("Bola paid him the rest"; Codex on #449 at dcde349). */
        payeeElsewhere(segment.text, ownPayment) ||
        relativePaidElsewhere(segment, ownPayment, denied?.words ?? payment.words ?? null) ||
        relativeReceivedElsewhere(
          text.slice(0, segment.index),
          segment,
          denied?.party ?? payment.party ?? null,
          whole,
        ) ||
        /* Or paid for a purpose of its own, or marked as another ("I paid the rest for diesel as
         * well"; Codex on #449 at 8510f8e), as a payment with a figure is. */
        OWN_PURPOSE.test(segment.text) ||
        ON_PURPOSE.test(segment.text) ||
        ADDS_ANOTHER_RECORD.test(segment.text) ||
        ADDS_ANOTHER_RECORD.test(markerSpan(text.slice(0, segment.index))) ||
        /* A record with no payment of its own takes no share either ("No, remove 4 caps from stock
         * not 3. Customer paid the rest"; Codex on #449 at ff81774). */
        ownPayment === NO_PAYMENT ||
        /* A share paid after the record's one payment is spoken for ("No, Bola paid 50k not 40k.
         * Bola paid the rest"; Codex on #449 at a2d59db). A promise to pay the rest later moves no
         * money ("No, Bola paid 50k not 40k. She will pay the balance tomorrow"; Codex on #449 at
         * 961cbaa): whose promise it is was read above. */
        (payment.paid &&
          !(
            /^(?:pay|settle|clear)$/iu.test(segment.verb) &&
            FUTURE_PROMISE.test(text.slice(0, segment.index))
          )))
    ) {
      records += 1;
      continue;
    }
    /* A share the record's own payer pays is that record's one payment: another payment after it
     * is another record ("Bola paid the rest. Bola paid 40k cash"; Codex on #449 at 6761911). */
    if (
      !/\d/u.test(segment.text) &&
      (PAYMENT_VERB.test(segment.verb) || SETTLES.test(segment.verb)) &&
      paysShare(text, segment)
    ) {
      payment.paid = true;
      /* With no record stated before it, it is a record of its own, as a payment with a figure is
       * ("Sorry, Bola paid the balance. Spent 50k on diesel"; Codex on #449 at 882e69e), unless a
       * record in the draft's own verb follows, whose payment it then is ("Sorry, Bola paid the
       * balance. Sold 3 caps at 50k to Bola"; Codex on #449 at ea4f159). */
      if (!(records > 0 || afterRecord)) {
        records += 1;
        openingShare = true;
        continue;
      }
    }
    /* A figure before a passive verb is that clause's own ("6k was spent on diesel"; Codex on #449
     * at f61e3b6). */
    /* So is a figure that alone opens the verb's clause ("3k paid to Musa", "and 3k transfer to
     * Musa"; independent review of #449 at ad95bbc). */
    if (
      !/\d/u.test(segment.text) &&
      !PASSIVE_FIGURE.test(text.slice(0, segment.index)) &&
      !(
        FRONT_FIGURE.test(lastClause(text.slice(0, segment.index))) &&
        !ownOpeningFigure(
          text.slice(0, segment.index),
          text.slice(segment.index + segment.verb.length),
          tail,
        )
      )
    )
      continue;
    /* "I didn't buy 10 ankara" denies the waiting record rather than stating one: its own verb,
     * negated, with only the draft's own figures (Codex on #449 at e08ad4a). */
    if (denied && deniesDraft(text.slice(0, segment.index), segment, denied)) continue;
    /* After a record (one stated here, or the correction this text follows), its own payment is
     * not another record. */
    const stated = records > 0 || afterRecord;
    /* One payment for the record; a second one ("paid 6k cash, then paid 6k cash") is a record of its
     * own (CodeRabbit on #449 at dcaab48). */
    /* Only as the last thing in the message: anything after it is read as before (independent
     * review of #449 at 352ba39). */
    const active = onlyClosingLeft(text.slice(segment.index + segment.text.length))
      ? passiveAsActive(text.slice(0, segment.index), segment)
      : { before: text.slice(0, segment.index), segment };
    if (
      stated &&
      !payment.paid &&
      paysForStatedRecord(
        active.before,
        active.segment,
        ownPayment,
        denied?.party ?? payment.party ?? null,
        whole,
      )
    ) {
      payment.paid = true;
      continue;
    }
    /* A payment stated as a record is its own payment: a second one is another record ("Sorry, Bola
     * paid 60k cash. She paid 50k cash"; Codex on #449 at feaae82). */
    /* Settling counts as that payment too (Codex on #449 at 8ece022). */
    /* Collecting the held goods is the purchase itself, never its payment (Codex on #449 at
     * 9e8baf0). */
    if (
      (PAYMENT_VERB.test(segment.verb) || SETTLES.test(segment.verb)) &&
      !collectsHeldGoods(segment.verb, segment.text, denied)
    )
      payment.paid = true;
    /* The first record in the draft's own verb after an opening share is the record that share
     * paid: counted once between them. */
    if (
      openingShare &&
      denied?.ownVerb?.test(segment.verb) &&
      !(PAYMENT_VERB.test(segment.verb) || SETTLES.test(segment.verb))
    ) {
      openingShare = false;
      continue;
    }
    openingShare = false;
    /* An opening payment with a figure, by the held customer and into the business, is the payment
     * of the record in the draft's own verb that follows, as an opening share is ("Sorry, Bola paid
     * 40k cash. Sold 3 caps at 50k to Bola"; Codex on #449 at 9ffd652). Anyone else paying ("Sorry,
     * Ada paid 40k cash") is a record of its own. */
    if (
      records === 0 &&
      !afterRecord &&
      openingOwnPayment(text.slice(0, segment.index), segment, ownPayment, denied, whole)
    ) {
      records += 1;
      openingShare = true;
      continue;
    }
    records += 1;
  }
  return records;
}

/** Whether a message opens with the held customer's own payment of a figure, with at most how it
 * was paid after it ("Bola paid 40k cash"), into the business. */
function openingOwnPayment(
  before: string,
  segment: { verb: string; text: string },
  ownPayment: RegExp | null,
  held: HeldRecord | null,
  /* The whole message: a sale it restates to another customer is not the one this pays (Codex on
   * #449 at ea4f159). */
  message: string,
): boolean {
  return (
    held !== null &&
    ownPayment === PAYMENT_VERB &&
    !heldPayerRestatedElsewhere(before, segment.verb, held, message) &&
    PAYMENT_VERB.test(segment.verb) &&
    !MERCHANT_RECEIVES.test(segment.verb) &&
    isParty(payerSpan(before).words, held.party) &&
    !payeeElsewhere(segment.text, ownPayment) &&
    OPENING_PAYMENT_ONLY.test(segment.text)
  );
}

/* Between two figures of one restated record: at most an item word, then "at", "for" or "@". */
/* Something must stand between them ("10 ankara for 50k 10 ankara" is the figures twice). */
/* "and" or a comma may part the draft's own lines ("3 caps at 50k and 2 bags"; Codex on #449 at
 * b01e9ee); every figure is still checked against the draft. A word may carry a hyphen ("t-shirts"). */
const HELD_FIGURE_GAP =
  /^(?=[^]*[\p{L}@,])\s*(?:(?:,\s*)?and(?![\p{L}\p{N}])\s*|,\s*)?((?:\p{L}+(?:[-'’]\p{L}+)*\s+)*?)(?:(?:at|for|@)\s*)?(?:₦|NGN|N)?\s*$/iu;

/** Item words with a trailing "to" or "for" the draft's own customer set aside, only beside a sale
 * and with a sale's own verb ("caps to Bola" beside Bola's caps). Otherwise the words as they are. */
function withoutOwnRecipient(words: string, held: HeldRecord, verb: string): string {
  if (held.ownVerb !== OWN_VERBS['RecordSale'] || !held.ownVerb.test(verb)) return words;
  const m = /^(.*?)\s*(?<![\p{L}\p{N}])(?:to|for)\s+(\p{L}+(?:\s+\p{L}+){0,5})\s*$/iu.exec(words);
  if (!m || !isParty(m[2]!.toLowerCase().split(/\s+/u), held.heldParty ?? held.party)) return words;
  return m[1]!;
}

/** `HELD_FIGURE_GAP` on the text with each run of space read as one, so its spaces are scanned once
 * (Codex on #449 at 3444bd9). */
function heldFigureGap(text: string): RegExpExecArray | null {
  return HELD_FIGURE_GAP.exec(text.replace(/\s+/gu, ' '));
}

/* One time phrase among a restated record's item words ("3 caps yesterday at 50k"). Built when first
 * read, after `HEAD_PAYMENT_TIME`. */
let gapTime: RegExp | null = null;
const GAP_TIME = (): RegExp =>
  (gapTime ??= new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:${HEAD_PAYMENT_TIME})(?![\p{L}\p{N}])`,
    'iu',
  ));

/* Words, perhaps hyphenated ("t-shirts"), and nothing else. */
const HELD_WORDS = /^\p{L}+(?:[-'’]\p{L}+)*(?:\s+\p{L}+(?:[-'’]\p{L}+)*)*$/u;

/** Whether every word is one of the draft's item words ("red caps" beside red caps; Codex on #449
 * at a430bed) or a measuring unit ("12 kg", "12 pcs"; Codex on #449 at e08ad4a). No words is true.
 * "Of" joins a measuring unit to the draft's own item ("12 pieces of ankara", "12 metres of ankara";
 * Codex on #449 at 581d12b) and nothing else: "12 of ankara", "pieces of lace" or a second "of" is
 * read as before. */
function itemWordsHeld(text: string | undefined, words: ReadonlySet<string>): boolean {
  const all: readonly string[] = text?.toLowerCase().match(/\p{L}+/gu) ?? [];
  const unitOf = (i: number): boolean =>
    all[i] === 'of' &&
    i > 0 &&
    all.indexOf('of') === all.lastIndexOf('of') &&
    UNIT_WORDS.has(all[i - 1]!) &&
    !['each', 'naira'].includes(all[i - 1]!) &&
    i + 1 < all.length &&
    !UNIT_WORDS.has(all[i + 1]!) &&
    itemWordHeld(all[i + 1]!, words);
  return all.every((w, i) => UNIT_WORDS.has(w) || itemWordHeld(w, words) || unitOf(i));
}

/** Whether a segment denies a payment of a figure ("Bola hasn't paid 50k yet"; Codex on #449 at
 * b5ee0fd): a payment verb with nothing but its figure, negated right before it. Only the denial's
 * own clause is read, up to its sentence end, so the next sentence's subject is no part of it ("No,
 * I didn't pay 5k. I paid 6k"; Codex on #449 at c5f075f, on the owner's instruction of 4 Dec 2026).
 * Whatever follows the denial is read as its own segment: another party's or another kind's record
 * there is still counted (independent review of #449 at 71f7c7b). A denial with more in its own
 * clause ("didn't pay 5k for diesel") denies no bare figure. */
function deniesPaymentFigure(
  text: string,
  segment: { verb: string; text: string; index: number },
  party: readonly (readonly string[])[] | null = null,
) {
  /* A comma ends the denial's clause too ("No, I didn't pay 5k, I paid 6k"; Codex on #449 at 2c5b7a9),
   * but never one inside a figure ("5,000"). */
  const own = /^(?:[^.;!?\n,]|,(?=\d))*(?:[.;!?\n]|,(?!\d))/u.exec(segment.text)?.[0] ?? null;
  /* The denial's own clause alone only when the next sentence is the same payer paying a bare
   * figure the same way ("No, I didn't pay 5k. I paid 6k"); another payer, money coming in, a payee
   * or a purpose there ("Bola paid 3k", "I received 3k", "I paid the mechanic 6k") keeps the whole
   * segment, counted as before. */
  const clause =
    own !== null && replacesDeniedPayment(text, segment, own, party) ? own : segment.text;
  return (
    /\d/u.test(clause) &&
    /* Settlement wording denies a payment too ("Bola hasn't settled 50k yet"; Codex on #449 at
     * cae5c5d), as the positive readers take it. */
    (PAYMENT_VERB.test(segment.verb) || SETTLES.test(segment.verb)) &&
    PAYMENT_ONLY.test(
      clause
        .trim()
        .replace(/\s+/gu, ' ')
        .replace(/\s+yet(?=[\s,.;!:&-]*$)/iu, ''),
    ) &&
    /(?:(?<![\p{L}\p{N}])(?:not|never)|n['\u2019]t)(?:\s+(?:yet|fully|already))?\s*$/iu.test(
      text.slice(Math.max(0, segment.index - 40), segment.index),
    )
  );
}

/** Whether, after a denied payment's own clause, the next sentence is its payer paying a bare
 * figure the same way: the denial's correction, not another record. */
function replacesDeniedPayment(
  text: string,
  segment: { verb: string; text: string; index: number },
  own: string,
  party: readonly (readonly string[])[] | null = null,
): boolean {
  const before = text.slice(0, segment.index);
  const denial =
    /(\p{L}+)\s+(?:(?:did|does|do|has|have|had)\s*n['\u2019]?t|(?:did|does|do|has|have|had)\s+not|never|not)(?:\s+(?:yet|fully|already))?\s*$/iu.exec(
      before,
    );
  const denier = denial?.[1];
  /* The denier stands alone at its clause's start, after at most an opener: "Ada and Bola", "Mama
   * Bola" or "Ada's friend Bola" is someone else, or more than the held customer (independent review
   * of #449 at 3f0a381). */
  const denierAlone =
    denial !== null &&
    /(?:^|[.;!?\n])\s*(?:(?:no+|nope|nah|sorry|correction|oh|ok|okay)\s*[,:!-]?\s*)*$/iu.test(
      before.slice(0, denial.index),
    );
  const payer = segment.text.slice(own.length).trim();
  if (!denier || !/^\p{L}+$/u.test(payer)) return false;
  const same =
    denier.toLowerCase() === payer.toLowerCase() ||
    (/^(?:i|we)$/iu.test(denier) && /^(?:i|we)$/iu.test(payer)) ||
    /* The held customer named, then a pronoun for them ("Bola didn't pay 40k. She paid 50k"; Codex on
     * #449 at 961cbaa). Another named denier ("Ada didn't pay 40k. She paid 50k") is not, nor "they",
     * which may be others. */
    (denierAlone && isParty([denier.toLowerCase()], party) && /^(?:she|he)$/iu.test(payer));
  /* A pronoun, or the held customer's own name again ("Bola didn't pay 40k. Bola paid 50k"; Codex on
   * #449 at 2d806c4). Another party named twice ("Ada didn't pay 40k. Ada paid 50k" beside Bola's
   * sale) keeps the whole segment, counted as before. */
  if (!same || !(/^(?:i|we|she|he|they)$/iu.test(payer) || isParty([payer.toLowerCase()], party)))
    return false;
  const next = text.slice(segment.index + segment.text.length);
  const verb = /^\p{L}+/u.exec(next)?.[0] ?? '';
  if (!PAYMENT_VERB.test(verb) || MERCHANT_RECEIVES.test(verb)) return false;
  const sentence = /^[^.;!?\n]*/u.exec(next)?.[0] ?? next;
  return /\d/u.test(sentence) && PAYMENT_ONLY.test(sentence.trim().replace(/\s+/gu, ' '));
}

/* Words a denial of the waiting record may hold besides its own figures, goods and customer. */
const DENIAL_FILLER = new Set([
  'at',
  'for',
  'to',
  'from',
  'of',
  'the',
  'any',
  'those',
  'these',
  'them',
  'it',
  'each',
  'naira',
  'yet',
  'all',
  'her',
  'him',
  'me',
  'us',
  'cash',
  'transfer',
  'pos',
  'k',
  'm',
  'n',
  'ngn',
]);
/* A negation right before a verb: "didn't buy", "did not buy", "never bought". */
const NEGATED_VERB = /(?:\bdid\s*n['’]?t|\bdid\s+not|\bnever|\bnot)\s*$/iu;

/** Whether a segment denies the waiting record: the draft's own verb, negated, and every figure the
 * draft's own ("No, I didn't buy 10 ankara, I bought 12 ankara" beside 10 ankara). */
function deniesDraft(
  before: string,
  segment: { verb: string; text: string },
  held: HeldRecord,
): boolean {
  if (!held.figures || !NEGATED_VERB.test(before)) return false;
  if (!held.ownVerb) {
    /* A waiting payment has no verb of its own: its payment verb, denied by its own payer or with no
     * payer named ("No, Bola didn't pay 40k, she paid 50k"; Codex on #449 at 30952eb). */
    if (!held.paymentVerb?.test(segment.verb)) return false;
    const subject = before.replace(NEGATED_VERB, '');
    const words = subject.trim().split(/\s+/u);
    const token = (words.at(-1) ?? '').replace(/[^\p{L}\p{N}]/gu, '');
    const merchantReceives = MERCHANT_RECEIVES.test(segment.verb);
    const payerOk =
      token === '' ||
      /[^\p{L}\p{N}]$/u.test(words.at(-1) ?? '') ||
      HEAD_CONNECTOR.test(token) ||
      (merchantReceives
        ? /^(?:i|we)$/iu.test(token)
        : /^(?:she|he|they|customer)$/iu.test(token) ||
          isParty(payerSpan(subject).words, held.party));
    if (!payerOk || otherCustomer(words)) return false;
  } else if (!held.ownVerb.test(segment.verb)) return false;
  /* The denial is its own clause only: a figure after a clause or sentence break ("I never sold 3
   * caps, just 3 hats at 40k", "... 3 caps. 3 hats at 40k to Ada") starts something else, and
   * goods or a customer the draft does not hold ("2 bags at 5k to Ada") are no denial of it
   * (independent review of #449 at 1839929). */
  const own = /^[^,;.!?\n]*(?:\.\d[^,;.!?\n]*)*/u.exec(segment.text)?.[0] ?? segment.text;
  if (/\d/u.test(segment.text.slice(own.length))) return false;
  const words =
    own
      .slice(segment.verb.length)
      .replace(new RegExp(FIGURE_TEXT, 'giu'), ' ')
      .toLowerCase()
      .match(/\p{L}+/gu) ?? [];
  if (
    !words.every(
      (w) =>
        DENIAL_FILLER.has(w) ||
        UNIT_WORDS.has(w) ||
        itemWordHeld(w, held.words) ||
        held.party.some((name) => name.includes(w)),
    )
  )
    return false;
  const figures = [...segment.text.matchAll(ANY_FIGURE)];
  return figures.length > 0 && figures.every((f) => figureHeld(f[1]!.trim(), held.figures!));
}

/* The verbs that state each kind of record, and the payment verbs its own payment may use (money in
 * for a sale or an order; money out for a purchase or an expense). A correction's verb outside them
 * ("returned", "borrowed", "sold" beside a purchase) states another record (independent review of
 * #449 at 07bc563). */
const OWN_VERBS: Readonly<Record<string, RegExp>> = {
  /* Each inflection the record scanner reads (\`RECORD_VERBS\`), so "I was charging 50k not 40k" is
   * the sale's own verb (Codex on #449 at aafb685). */
  RecordSale:
    /^(?:sold|sell|sells|selling|charged|charge|charges|charging|invoiced|invoice|invoices|invoicing)$/iu,
  RecordOrder: /^(?:ordered|order|orders|ordering)$/iu,
  /* Goods collected from a supplier (`supply-1` in the AI eval set; Codex on #449 at dcde349), only
   * with the held goods named (`collectsOtherThanGoods`). */
  /* The progressive forms the gate reads as record verbs are the record's own too ("I was buying 12
   * ankara not 10"; Codex on #449 at 9ffd652). */
  RecordPurchase:
    /^(?:bought|buy|buys|buying|purchased|purchase|purchases|purchasing|collected|collect|collects|collecting|received|receive|receives|receiving)$/iu,
  /* Money used for the expense's own purpose ("I used 6k for fuel not 5k"; Codex on #449 at 7eb47dc);
   * the purpose is still checked against the draft's (`ownQualifiedItem`). */
  /* "Purchased" is "bought" (Codex on #449 at ce2ce1b), with the same purpose and figure checks. */
  RecordExpense:
    /^(?:spent|spend|spends|spending|bought|buy|buys|buying|purchased|purchase|purchases|purchasing|used|use|uses|using)$/iu,
  /* Stock used or taken out (Codex on #449 at b01e9ee). */
  AdjustInventory:
    /^(?:used|use|uses|took|take|takes|added|add|adds|adding|restocked|restock|restocks|restocking|removed|remove|removes|removing)$/iu,
};
/* Collecting is a purchase's own verb only for the held goods: "collected 60k" beside a purchase is
 * money coming in, and "collected 10 lace" other goods. Receiving the held goods is collecting them
 * ("No, I received 12 ankara not 10"; Codex on #449 at 961cbaa); "received 50k" is still money coming
 * in. */
const COLLECTS =
  /^(?:collected|collect|collects|collecting|received|receive|receives|receiving)$/iu;
/** Whether a segment collects the held purchase's own goods: the purchase itself, never its payment
 * (Codex on #449 at 9e8baf0 and dbbe2ad). */
function collectsHeldGoods(verb: string, body: string, held: HeldRecord | null): boolean {
  return (
    held !== null &&
    COLLECTS.test(verb) &&
    held.ownVerb === OWN_VERBS['RecordPurchase'] &&
    !collectsOtherThanGoods(verb, body, held)
  );
}
/** Whether a purchase's head or restatement collects something other than the held goods: no word
 * after the verb is one of the draft's item words. */
function collectsOtherThanGoods(verb: string, body: string, held: HeldRecord): boolean {
  if (!COLLECTS.test(verb) || held.ownVerb !== OWN_VERBS['RecordPurchase']) return false;
  const words =
    body
      .slice(verb.length)
      .toLowerCase()
      .match(/\p{L}+/gu) ?? [];
  return !words.some((w) => !UNIT_WORDS.has(w) && itemWordHeld(w, held.words));
}
/* A stock adjustment's own verbs follow its direction: an addition is never a removal's own head
 * ("No, remove 4 caps from stock not 3 pcs. Add 4 caps to stock not 3 pcs"; Codex on #449 at
 * 24c82a1). */
/* Progressive forms included ("I was using 4 caps"; Codex on #449 at f12d1c8). */
const STOCK_OUT_VERBS =
  /^(?:used|use|uses|using|took|take|takes|taking|removed|remove|removes|removing)$/iu;
/* Restocking is adding (Codex on #449 at 92811e4). */
const STOCK_IN_VERBS = /^(?:added|add|adds|adding|restocked|restock|restocks|restocking)$/iu;
function ownVerbsOf(kind: string, command: Record<string, unknown>): RegExp | null {
  if (kind === 'AdjustInventory') {
    const delta = command['quantityDelta'];
    if (typeof delta === 'number' && delta < 0) return STOCK_OUT_VERBS;
    if (typeof delta === 'number' && delta > 0) return STOCK_IN_VERBS;
  }
  return OWN_VERBS[kind] ?? null;
}

/* No payment verb at all: the payment verbs of a kind that has no payment of its own. */
const NO_PAYMENT = /(?!)/u;
const MONEY_OUT =
  /^(?:paid|pay|pays|paying|transferred|transfer|transfers|transferring|sent|send|sends|sending)$/iu;
const OWN_PAYMENT_VERBS: Readonly<Record<string, RegExp>> = {
  RecordSale: PAYMENT_VERB,
  /* An order carries no payment (`RecordOrder` has no payment field): a payment beside it is
   * another record (Codex on #449 at 8510f8e). */
  RecordOrder: NO_PAYMENT,
  RecordPayment: PAYMENT_VERB,
  RecordPurchase: MONEY_OUT,
  RecordExpense: MONEY_OUT,
};

/** A draft's kind: its intent, or what its fields say (a sale's items, a purchase's product). */
function draftKind(command: Record<string, unknown>): string | null {
  if (typeof command['intent'] === 'string') return command['intent'];
  if (Array.isArray(command['items'])) return 'RecordSale';
  if (typeof command['productMention'] === 'string') return 'RecordPurchase';
  return null;
}

/* Words that add a record rather than restate one. */
/* A clause opened by a word that sets it apart, with an amount of its own. */
const SEPARATE_CLAUSE =
  /(?:^|[.;,!?\n])\s*(?:separately|also|additionally|in\s+addition|plus)(?![\p{L}\p{N}]),?[^.;,!?\n]*?(?:\d|(?<![\p{L}\p{N}])(?:the\s+(?:rest|balance|remainder)|half)(?![\p{L}\p{N}]))/iu;
/* A clause after a sentence break with an amount and a trailing word that adds it ("Diesel 6k as
 * well", "Diesel 6k too"), verb or none (Codex on #449 at 9e8baf0). */
const TRAILING_ADDITION =
  /[.;!?\n][^.;!?\n]*\d[^.;!?\n]*?(?<![\p{L}\p{N}])(?:as\s+well|too|also)\s*(?=$|[.;!?\n])/iu;
const ADDS_ANOTHER_RECORD =
  /(?<![\p{L}\p{N}])(?:also|another|again|too|plus|extra|additional|more|separately|as\s+well)(?![\p{L}\p{N}])/iu;

/** A waiting draft's own figures and the words naming what it records. */
interface HeldRecord {
  /* Null after a correcting phrase: there, no figure is the draft's to repeat. */
  readonly figures: DraftFigures | null;
  readonly words: ReadonlySet<string>;
  /* Each of its item names as words in order (["seven", "up"]), so a name is matched whole rather
   * than from words of different items (Codex on #449 at bca8aaa). */
  readonly names: readonly (readonly string[])[];
  /* The verbs that state this kind of record, if known. */
  readonly ownVerb: RegExp | null;
  /* The payment verbs its own payment may use. */
  readonly paymentVerb: RegExp | null;
  /* Each name of the customer it names, as words in order, if any (["bola", "ige"]). */
  readonly party: readonly (readonly string[])[];
  /* The draft's own customer names before any name this message corrects it to was added to
   * `party` (see `withCorrectedCustomer`). */
  readonly heldParty?: readonly (readonly string[])[];
  /* Whether it can carry a discount the merchant gives: only a sale (or a draft of unknown kind). */
  readonly holdsDiscount: boolean;
  /* Whether it holds a delivery fee of its own: then "Delivery fee 5k" after a correction is that
   * field, not another item (Codex on #449 at c5f075f). */
  readonly holdsDeliveryFee?: boolean;
  /* A purchase's description words ("ankara"), the draft's own only in a head before the first
   * correcting phrase, where its figures are still checked: after one, "bought diesel 20k not 10k"
   * is another record (independent review of #449 at 1228206; Codex on #449 at 8510f8e and
   * 9ffd652). */
  readonly descriptionWords: ReadonlySet<string>;
  /* Whether the message is one clause that ends at its only correcting phrase's figure: only then may
   * a corrected head carry the draft's own purpose or customer (`ownQualifiedItem`; independent review
   * of #449 at 908330b). */
  readonly soleCorrection?: boolean;
  /* Each of a sale's lines: its name's words, its count and its unit price in kobo (see
   * `groupsNameHeldLines`). */
  readonly lines?: readonly HeldLine[];
  /* A purchase's own supplier, as words in order (["musa"]), if it names one. */
  readonly supplier?: readonly string[]; /* Each item name that holds a digit ("A4 paper"), as words with their digits (["a4", "paper"]),
   * so the name's number is never read as a figure (Codex on #449 at b7ed937). */
  readonly digitNames?: readonly (readonly string[])[];
  /* Whether it is a sale with nothing paid, so "on credit" states its own payment (Codex on #449 at
   * b7ed937). */
  readonly onCredit?: boolean;
  /* Each item name with punctuation of its own ("caps (red)", "rice & beans", "rice/beans"),
   * lowercased with its spaces collapsed, so the whole name as typed is the draft's own item (Codex
   * on #449 at cc2a06d). */
  readonly punctuatedNames?: readonly string[];
  /* An expense's stored description as a pattern matched whole, its punctuation kept (see
   * `storedExpensePurpose`). */
  readonly expensePurpose?: RegExp | null;
}

interface HeldLine {
  readonly name: readonly string[];
  readonly quantity: number;
  readonly unitKobo: number;
}

/** The words naming what a draft records: its items' names and a purchase's product. */
function heldRecord(
  command: Record<string, unknown>,
  /* The names this message gives the draft's customer token, resolved by the caller (in production
   * the draft holds a vault token, never a name). */
  customerNames: readonly string[] = [],
): HeldRecord {
  const names: string[] = [];
  const items = Array.isArray(command['items']) ? (command['items'] as unknown[]) : [];
  for (const item of items) {
    const name = item && typeof item === 'object' ? (item as { name?: unknown }).name : null;
    if (typeof name === 'string') names.push(name);
  }
  if (typeof command['productMention'] === 'string') names.push(command['productMention']);
  /* A stock adjustment may say where the stock goes ("remove 4 caps from stock"; Codex on #449 at
   * a903344). */
  const kindOf = draftKind(command);
  /* An expense names what it was for only in its description ("fuel for generator"). */
  if (command['intent'] === 'RecordExpense' && typeof command['description'] === 'string')
    names.push(command['description']);
  const words = new Set<string>();
  for (const name of names) {
    for (const w of name.toLowerCase().match(/\p{L}+/gu) ?? []) words.add(w);
  }
  if (kindOf === 'AdjustInventory') {
    for (const w of ['from', 'to', 'into', 'in', 'on', 'off', 'the', 'our', 'my', ...STOCK_PLACES])
      words.add(w);
  }
  const customer = command['customer'];
  const mention =
    customer && typeof customer === 'object' ? (customer as { mention?: unknown }).mention : null;
  const party = [...(typeof mention === 'string' ? [mention] : []), ...customerNames]
    .map((name) => name.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [])
    .filter((words) => words.length > 0);
  const kind = draftKind(command);
  const descriptionWords = new Set<string>(
    kind === 'RecordPurchase' && typeof command['description'] === 'string'
      ? (command['description'].toLowerCase().match(/\p{L}+/gu) ?? [])
      : [],
  );
  const supplier =
    kind === 'RecordPurchase' && typeof command['supplierMention'] === 'string'
      ? (command['supplierMention'].toLowerCase().match(/\p{L}+/gu) ?? [])
      : [];
  return {
    descriptionWords,
    party,
    ...(supplier.length > 0 ? { supplier } : {}),
    holdsDiscount: kind === null || kind === 'RecordSale',
    holdsDeliveryFee: Number(command['deliveryFee'] ?? 0) > 0,
    onCredit: kind === 'RecordSale' && command['reportedPayment'] === 0,
    digitNames: names
      .map((name) => name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
      .filter((ws) => ws.some((w) => /\d/u.test(w)) && ws.some((w) => /\p{L}/u.test(w))),
    figures: draftFigures(command),
    expensePurpose: storedExpensePurpose(command),
    punctuatedNames: names
      .map(punctuatedNameKey)
      .filter((name) => /[^\p{L}\s'’-]/u.test(name) && /\p{L}/u.test(name)),
    words,
    names: names
      .map((name) => name.toLowerCase().match(/\p{L}+/gu) ?? [])
      .filter((ws) => ws.length > 0),
    ownVerb: kind ? ownVerbsOf(kind, command) : null,
    paymentVerb: kind ? (OWN_PAYMENT_VERBS[kind] ?? null) : null,
    lines: items.flatMap((item): HeldLine[] => {
      if (!item || typeof item !== 'object') return [];
      const { name, quantity, unitPrice } = item as {
        name?: unknown;
        quantity?: unknown;
        unitPrice?: unknown;
      };
      if (typeof name !== 'string' || typeof quantity !== 'number' || typeof unitPrice !== 'number')
        return [];
      if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 10_000_000_000) return [];
      const words = name.toLowerCase().match(/\p{L}+/gu) ?? [];
      return words.length > 0 ? [{ name: words, quantity, unitKobo: nairaToKobo(unitPrice) }] : [];
    }),
  };
}

/* One restated sale line: its count, its item words and its unit price ("3 caps at 40k"). */
const RESTATED_LINE = new RegExp(
  String.raw`(\d[\d,.]*)\s+(\p{L}+(?:[-'’]\p{L}+)*(?:\s+\p{L}+(?:[-'’]\p{L}+)*){0,3}?)\s+(?:at|for|@)\s*((?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?)(?:\s+each)?`,
  'giu',
);

/** Whether a restated body is two or more sale groups ("3 caps at 40k and 2 bags at 5k"), joined
 * only by a comma or "and", each naming one of the draft's lines by its count, item and unit price,
 * and no line twice. What follows the last group is read by `restatesDraft` as before. */
function groupsNameHeldLines(body: string, held: HeldRecord): boolean {
  const lines = held.lines ?? [];
  if (lines.length < 2) return false;
  const used = new Set<number>();
  let at = 0;
  let groups = 0;
  for (const m of body.matchAll(RESTATED_LINE)) {
    const gap = body.slice(at, m.index);
    if (!(groups === 0 ? /^\s*$/u : /^[\s,]*(?:(?:and|&|plus)[\s,]*)?$/iu).test(gap)) break;
    const count = Number(m[1]!.replace(/,/gu, ''));
    const price = figureKobo(m[3]!.trim());
    const words = m[2]!.toLowerCase().match(/\p{L}+/gu) ?? [];
    const line = lines.findIndex(
      (l, i) =>
        !used.has(i) &&
        l.quantity === count &&
        l.unitKobo === price &&
        words.length > 0 &&
        words.every((w, j) =>
          j === words.length - 1
            ? sameItem(w, l.name.join(' ')) || itemWordHeld(w, new Set(l.name))
            : itemWordHeld(w, new Set(l.name)),
        ),
    );
    if (line < 0) return false;
    used.add(line);
    groups += 1;
    at = m.index + m[0].length;
  }
  /* Every figure must fall in a matched group: a figure left after the last one ("... and 2 bags at
   * 5k and 3 caps to Bola", "... at 5k at 40k") is more goods or another price, never the draft
   * restated (independent review of #449 at 1839929). */
  return groups >= 2 && !/\d/u.test(body.slice(at));
}

/** Whether an item word is one of the draft's, singular or plural. */
function itemWordHeld(word: string, words: ReadonlySet<string>): boolean {
  if (words.has(word)) return true;
  for (const w of words) {
    if (pluralOf(word, w) || pluralOf(w, word)) return true;
  }
  return false;
}

/** Whether `word` is a plural of `base`: with "s" or "es" ("wigs", "boxes"), "f" or "fe" as "ves"
 * ("loaves" for "loaf", "knives" for "knife"; Codex on #449 at 6d034af), or a consonant's "y" as
 * "ies" ("batteries" for "battery"). Only the regular English endings: any other word is another
 * word. */
function pluralOf(word: string, base: string): boolean {
  if (base === '') return false;
  if (word === `${base}s` || word === `${base}es`) return true;
  if (/f$/u.test(base) && word === `${base.slice(0, -1)}ves`) return true;
  if (/fe$/u.test(base) && word === `${base.slice(0, -2)}ves`) return true;
  return /[^aeiou]y$/u.test(base) && word === `${base.slice(0, -1)}ies`;
}

/** Whether the draft holds this figure, as a count or as money in kobo. */
function figureHeld(figure: string, held: DraftFigures): boolean {
  const plain = Number(figure.replace(/,/gu, ''));
  const k = figureKobo(figure);
  return (
    (Number.isFinite(plain) && held.quantities.includes(plain)) ||
    (k !== null && held.moneyKobo.includes(k))
  );
}

/* A name corrected for another: "Ada not Bola", "it was Ada, not Bola", or "it was Ada" alone (Codex
 * on #449 at e6eb961). */
const NAME_CORRECTION =
  /(?<![\p{L}\p{N}])(?:(?:change|changed|switch|make)[^\S\n]+(?:the[^\S\n]+|it[^\S\n]+)?(?:customer|buyer|client|name|person|payer)?[^\S\n]*to[^\S\n]+\p{L}+|(?:customer|buyer|client|name|payer)[^\S\n]+(?:should[^\S\n]+be|is|was)[^\S\n]+\p{L}+|\p{L}+[\s,]+not[^\S\n]+(?!(?:yet|fully|completely|paid|sure)(?![\p{L}\p{N}]))\p{L}+|(?:it|that|customer|buyer)[^\S\n]+(?:was|is)[^\S\n]+\p{L}+|it['’]s[^\S\n]+\p{L}+)/iu;

/** Whether a clause after the first record verb corrects a name alone, with no record verb of its
 * own ("Sorry, spent 40k on diesel. Change customer to Ada"; Codex on #449 at 8510f8e): that is the
 * correction, so the record before it is another. */
function trailingNameCorrection(text: string): boolean {
  /* Joined by "and" or "then" as well as by punctuation ("spent 40k on diesel and change customer to
   * Ada"; Codex on #449 at 7440a8c). */
  return text
    .split(/[.;,!?\n]|(?<![\p{L}\p{N}])(?:and|then)(?![\p{L}\p{N}])/iu)
    .some((clause) => NAME_CORRECTION.test(clause) && recordSegments(clause).length === 0);
}

/** Whether a clause is a name change and nothing else ("and change customer to Ada", ". Customer is
 * Ada."): no record verb, no figure, and nothing beyond the change but a connector, punctuation or a
 * closing. A change that carries goods, a figure or another party ("change customer to Ada 2 bags at
 * 5k", "switch to Ada 2 caps for Musa") is not set aside (independent review of #449 at cc18a8a). */
function nameChangeAlone(clause: string, held?: { readonly words: ReadonlySet<string> }): boolean {
  if (/\d/u.test(clause) || recordSegments(clause).length > 0) return false;
  const body = clause.replace(/^[\s.,;:!?]*(?:(?:and|then)(?![\p{L}\p{N}]))?[\s,]*/iu, '');
  const match = NAME_CORRECTION.exec(body);
  if (!match || match.index !== 0) return false;
  /* The rest of the new name: a hyphenated or apostrophized name ("Ada-Ige", "O'Neil") and one more
   * capitalised word ("change customer to Ada Ige"; Codex on #449 at f6131e7). A part that could be
   * a count, a figure, a joiner, a verb, a record's label or the draft's goods ("Ada Two Bags", "Ada
   * With Musa", "Ada Owes Me", "Ada Fuel"; independent review of #449 at f3e3029) is still something
   * else, as is a lower-case or further word. */
  let rest = body.slice(match[0].length);
  /* A name running into a character no reader here takes ("Ada٣", "Ada²", "AdaⅣ") is not a plain
   * name change: asked about, never a crash (Codex on #449 at 514854e). */
  const continuationMatch =
    /^(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{Lu}\p{L}*(?:[-'’]\p{L}+)*)?(?![\p{L}\p{N}])/u.exec(rest);
  if (!continuationMatch) return false;
  const continuation = continuationMatch[0];
  const parts = continuation.toLowerCase().match(/\p{L}+/gu) ?? [];
  if (
    parts.every(
      (part) =>
        !NAME_CONTINUATION_STOP.test(part) &&
        !new RegExp(String.raw`^${NUMBER_WORD}$`, 'iu').test(part) &&
        !UNIT_WORDS.has(part) &&
        !UNIT_WORDS.has(part.replace(/s$/u, '')) &&
        !(held?.words.has(part) ?? false) &&
        !(held?.words.has(part.replace(/s$/u, '')) ?? false),
    )
  )
    rest = rest.slice(continuation.length);
  return onlyClosingLeft(rest);
}

/* Words that never continue a new name (see `nameChangeAlone`). */
const NAME_CONTINUATION_STOP =
  /^(?:one|a|an|and|or|with|plus|also|too|me|us|him|her|them|to|for|from|at|of|on|in|by|not|no|paid|pay|pays|paying|owe|owes|owed|owing|bought|buy|buys|sold|sell|sells|spent|spend|gave|give|got|took|sent|send|received|ordered|order|fee|fees|delivery|transport|fuel|diesel|rent|cash|transfer|pos|deposit|balance|total|each|naira|k|discount|price|amount|quantity|qty|credit|debt|expense|salary|brought|bring)$/iu;

/* A clause that corrects a figure of the draft by naming its field ("Price is 50k", "the amount was
 * 60k", "quantity 4"). */
const FIELD_FIGURE =
  /^\s*(?:(?:no|sorry|and|then|so|ok|okay|also)[\s,]+)*(?:the\s+|its\s+|my\s+)?(?:(?:unit\s+|selling\s+)?price|amount|total|cost|quantity|qty|figure|sum)(?:\s+(?:is|was|should\s+be|=|of|to\s+be))?\s*:?\s*(?:₦|NGN|N)?\s*\d/iu;

/* A field that completes a record already stated rather than correcting another ("total 150k"). */
const TOTAL_FIGURE =
  /^\s*(?:(?:and|then|so|ok|okay)[\s,]+)*(?:the\s+|its\s+|my\s+)?(?:total|amount|sum)(?![\p{L}\p{N}])/iu;

/* A unit price or cost: the restated record's own figure as its per-item price ("Sorry, sold 3 caps
 * to Bola. Unit price is 50k"; Codex on #449 at 4449a0e), as "at 50k" in the same clause is. */
const UNIT_PRICE_CLAUSE =
  /^\s*(?:(?:so|ok|okay)[\s,]+)*(?:the\s+|its\s+|my\s+)?unit\s+(?:price|cost)(?:\s+(?:is|was|of))?\s*[:=]?\s*(?:₦|NGN|N)?\s*\d[\d,]*(?:\.\d+)?(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?(?:\s+each)?\s*$/iu;

/** Whether a clause after the first record verb corrects a figure alone, with no record verb of its
 * own ("Sorry, spent 40k on diesel. Price is 50k"; Codex on #449 at 30952eb): that is the
 * correction, so the record before it is another. `ownRecord`: the first record restates the waiting
 * draft (its own verb and item word, opened by at most an apology), so a total or amount after it
 * is that record's own ("Sorry, sold 3 caps at 50k, total 150k"; Codex on #449 at 6b1e605). */
function trailingFigureCorrection(text: string, ownRecord = false): boolean {
  const clauses = text
    .split(/[;,!?\n]|[.](?!\d)|(?<![\p{L}\p{N}])(?:and|then)(?![\p{L}\p{N}])/iu)
    .slice(1);
  /* The last clause that says anything. */
  const lastSaid = clauses.findLastIndex((clause) => !onlyClosingLeft(clause));
  return clauses.some(
    (clause, i) =>
      FIELD_FIGURE.test(clause) &&
      !(ownRecord && TOTAL_FIGURE.test(clause)) &&
      /* A unit price only as the message's last clause, saying nothing else: "Unit price is 50k. 2
       * bags to Ada 5k each" or "Unit price is 50k for 2 bags to Ada" stays asked about (independent
       * review of #449 at 2c5b7a9). */
      !(ownRecord && i === lastSaid && UNIT_PRICE_CLAUSE.test(clause)) &&
      recordSegments(clause).length === 0,
  );
}

const JOINING_WORD =
  /^(?:for|on|of|to|from|into|in|at|by|with|the|a|an|and|or|my|our|off|stock|inventory|store|shelf|warehouse)$/u;

/** Whether a record segment restates the waiting draft: the draft's own verb, one of its item words,
 * and at most an apology before it. */
function restatesOwnRecord(
  lead: string,
  segment: { verb: string; text: string },
  record: HeldRecord | null,
): boolean {
  if (!record?.ownVerb?.test(segment.verb) || !RESTATEMENT_OPENER.test(lead)) return false;
  /* A joining word the draft's description shares ("for" in "fuel for generator") is no match:
   * only a word naming the goods or purpose is (Codex on #449 at 717f688). */
  return (segment.text.toLowerCase().match(/\p{L}+/gu) ?? []).some(
    (w) => !JOINING_WORD.test(w) && itemWordHeld(w, record.words),
  );
}

/** The text without the joiners that end it (spaces, ",", ";", ":", "&", "-", "and"), scanned from
 * the end so a long run of spaces is read once (Codex on #449 at 3444bd9). */
function withoutTrailingJoiners(text: string): string {
  let end = text.length;
  for (;;) {
    if (end > 0 && /[\s,;:&-]/u.test(text[end - 1]!)) {
      end -= 1;
    } else if (
      end >= 3 &&
      /^and$/iu.test(text.slice(end - 3, end)) &&
      !/[\p{L}\p{N}]/u.test(text[end - 4] ?? '')
    ) {
      end -= 3;
    } else {
      return text.slice(0, end);
    }
  }
}

/* A comma straight after a time word ("today, for diesel", "yesterday, from Ada") does not close the
 * payment's own clause (Codex on #449 at 3e1a2a2): the time qualifies the payment, so what follows
 * is still read as its purpose or party. */
const TIME_COMMA =
  /(?<![\p{L}\p{N}])(today|yesterday|tonight|this\s+morning|this\s+afternoon|this\s+evening|last\s+night|last\s+week|this\s+week|(?:on\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\s*,/giu;
/* A comma after the payment's method ("I paid 6k not 5k by cash, for diesel") keeps what follows in
 * the same clause, like a time word's (Codex on #449 at dbbe2ad), with or without the preposition
 * ("I paid 6k not 5k cash, for diesel"; Codex on #449 at e15278d). */
const METHOD_COMMA =
  /(?<![\p{L}\p{N}])((?:(?:in|by|via|through|with)\s+)?(?:cash|transfer|bank\s+transfer|pos|bank|card))\s*,/giu;
function joinTimeComma(text: string): string {
  return text.replace(TIME_COMMA, '$1 ').replace(METHOD_COMMA, '$1 ');
}

/* A figure as a field correction writes it: "4k", "₦4,000", "4000 naira", with the currency marks
 * `FIGURE_TEXT` reads ("NGN 6000", "₦ 6000"; Codex on #449 at 2fc95ee). */
const HELD_FIELD_FIGURE = String.raw`(?:(?:₦|ngn|n)\s*)?\d[\d,]*(?:\.\d+)?\s*(?:k|m|naira)?`;
/** A correction of a named field the waiting draft holds, its delivery fee or its discount ("delivery
 * fee 4k not 3k", "discount should be 4k"), as a pattern source; null when it holds neither. */
function heldFieldCorrection(stored: Record<string, unknown>): string | null {
  const fields: string[] = [];
  if (Number(stored['deliveryFee'] ?? 0) > 0)
    fields.push(String.raw`(?:delivery|shipping)(?:\s+(?:fee|fees|charge|charges|cost))?`);
  if (Number(stored['discount'] ?? 0) > 0) fields.push('discount');
  if (fields.length === 0) return null;
  const field = String.raw`(?:the\s+)?(?:${fields.join('|')})`;
  return String.raw`(?:${field}\s+(?:(?:is|was)\s+)?${HELD_FIELD_FIGURE}\s*,?\s+(?:not|instead\s+of|rather\s+than)\s+${HELD_FIELD_FIGURE}|${field}\s+(?:should\s+be|is|was)\s+${HELD_FIELD_FIGURE})`;
}

/** Whether a clause only corrects a named field the waiting draft holds ("Discount 3k not 2k"
 * beside a sale with a ₦2,000 discount), at most after an additive word: that clause adds no record,
 * so a correction before it stays sole (Codex on #449 at 0199d2a). */
function heldFieldCorrectionClause(
  clause: string,
  stored: Record<string, unknown> | null,
): boolean {
  const correction = stored ? heldFieldCorrection(stored) : null;
  if (correction === null) return false;
  return new RegExp(
    String.raw`^\s*(?:(?:also|plus|additionally|and),?\s+)?${correction}[\s,]*$`,
    'iu',
  ).test(clause);
}

/** Text with "also", "plus" or "additionally" removed where it opens a clause that only corrects a
 * named field the waiting draft holds: its delivery fee ("Also delivery fee 4k not 3k", "Plus the
 * delivery fee should be 4k") or its discount ("Plus discount 4k not 3k"). A field the draft does not
 * hold ("Also delivery fee 4k" beside a sale with none), or a clause with anything else in it, keeps
 * its additive word and is read as before (Codex on #449 at e146754). */
function withoutAdditiveFieldCorrections(text: string, stored: Record<string, unknown>): string {
  const correction = heldFieldCorrection(stored);
  if (correction === null) return text;
  const additive = new RegExp(
    String.raw`(^|[.;!?\n])(\s*)(?:also|plus|additionally),?\s+(?=${correction}\s*(?:$|[.;!?\n]))`,
    'giu',
  );
  /* Only when every clause is a correction ending at its figure and every later clause is such a
   * field correction: anything else in the message ("Ada 2 hats") keeps the additive word, and the
   * message is read as before (independent review of #449 at 908330b). */
  /* A decimal point is no clause end ("discount 3.5k not 2k"), as `RECORD_SENTENCE_BREAK` reads it
   * (Codex on #449 at fd28d25). */
  const clauses = text.split(/[;!?\n]|\.(?!\d)/u).filter((clause) => clause.trim() !== '');
  const fieldOnly = new RegExp(
    String.raw`^\s*(?:(?:also|plus|additionally),?\s+)?${correction}\s*$`,
    'iu',
  );
  if (
    clauses.length < 2 ||
    !plainCorrectionClause(clauses[0]!) ||
    !clauses.slice(1).every((clause) => fieldOnly.test(clause))
  )
    return text;
  return text.replace(additive, '$1$2');
}

/** Whether a clause is one plain correction and nothing else: at most an opener ("No,"), no joining
 * word, comma (a thousands separator, "6,000", is none; Codex on #449 at 16a35b1) or additive word, one correcting phrase at its end, and at most one figure before it
 * ("No, sold 4 caps to Bola not 3"; "Ada 2 hats and sold 4 caps to Bola not 3" is not; independent
 * review of #449 at 53bebbf). */
function plainCorrectionClause(clause: string, heldFigures: DraftFigures | null = null): boolean {
  const body = clause
    .replace(/^\s*(?:(?:no+|nope|nah|sorry|correction|oh|ok|okay)\s*[,:!-]?\s*)*/iu, '')
    /* A comma setting off the correcting phrase ("to Bola, not 3") joins nothing (Codex on #449 at
     * 5b42f43). */
    .replace(/,\s*(?=(?:not|instead\s+of|rather\s+than|should\s+be)(?![\p{L}\p{N}]))/iu, ' ');
  if (
    /[&+:]|(?<!\d),|,(?!\d{3}(?!\d))|(?<![\p{L}\p{N}])(?:and|then|also|another|plus|too|more|again|extra|additional|separately|as\s+well)(?![\p{L}\p{N}])/iu.test(
      body,
    )
  )
    return false;
  const phrases = [
    ...body.matchAll(
      /(?<![\p{L}\p{N}])(?:not|instead\s+of|rather\s+than|should\s+be)(?![\p{L}\p{N}])/giu,
    ),
  ];
  if (phrases.length !== 1 || !endsAtCorrection(withoutFigureMethodOrTime(body))) return false;
  const figures = body.slice(0, phrases[0]!.index).match(/\d[\d,.]*/gu) ?? [];
  /* Earlier figures the draft already holds restate it ("No, sold 3 caps at 50k to Bola not 40k"
   * beside Bola's 3 caps; Codex on #449 at acc5f96): only the last, the corrected one, may be new.
   * The head reader still checks each against the draft with its item words. */
  return (
    figures.length <= 1 ||
    (heldFigures !== null &&
      figures
        .slice(0, -1)
        .every((figure) => figureHeld(figure.replace(/[.,]+$/u, ''), heldFigures)))
  );
}

/* How or when the replaced figure was paid, after it ("not 5k cash", "not 5k by transfer", "not 5k
 * yesterday"; Codex on #449 at 163ae42): the figure's own, naming no purpose, party or figure. */
const FIGURE_METHOD_OR_TIME = new RegExp(
  String.raw`(?:\s+(?:cash|transfer|pos|${PAYMENT_WHEN}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))+\s*$`,
  'iu',
);
/** The clause without how or when its last figure was paid, read only in its last characters so a
 * long clause is never rescanned. */
function withoutFigureMethodOrTime(clause: string): string {
  const tail = clause.slice(-96);
  const match = FIGURE_METHOD_OR_TIME.exec(tail);
  return match ? clause.slice(0, clause.length - tail.length + match.index) : clause;
}

/** Whether a clause ends at a correcting phrase's figure ("No, price 50k not 40k"), with the
 * pointing words `REPLACED_FIGURE` and `CORRECTING_PHRASE` also allow ("not the 5k"; Codex on #449
 * at 2269231). */
function endsAtCorrection(clause: string): boolean {
  return new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:(?:not|(?:was|is|were|are)n['’]?t|instead\s+of|rather\s+than)(?:\s+(?:the|that|this|it|its|it's|was|paid)){0,2}|should\s+be)\s+${HELD_FIELD_FIGURE}(?:\s+${UNIT_AFTER_FIGURE})?\s*$`,
    'iu',
  ).test(clause);
}
/* A quantity unit after the replaced figure ("not 10 pieces"; Codex on #449 at 961cbaa): a unit of
 * `UNIT_WORDS` names no person, item or record. */
const UNIT_AFTER_FIGURE = String.raw`(?:${[...UNIT_WORDS].join('|')})(?![\p{L}\p{N}])`;

/** Whether the words right after a corrected payment's correcting phrase name someone else as its
 * payer or payee ("I received 50k not 40k from Ada", "Bola paid 50k not 40k to Ada"; Codex on #449
 * at f95dd93). The merchant ("to me", "to my account"), the held customer paying ("from Bola") and a pronoun are the
 * record's own; a method ("by transfer") names nobody. */
function partyAfterCorrection(
  tail: string,
  party: readonly (readonly string[])[] | null | undefined,
  /* The whole message, which may restate the sale to another customer (see `restatedElsewhere`;
   * Codex on #449 at 6e33f44). */
  message: string = tail,
): boolean {
  /* A comma closing the correcting phrase ("received 50k, not 40k, from Ada") opens the same clause
   * (Codex on #449 at 3ae789f). */
  tail = tail.replace(/^\s*,/u, '');
  /* Anywhere in the payment's own clause, not only right after the correcting phrase or its method
   * ("by transfer from Ada"; Codex on #449 at 4b63ca7): a time or a method before the party ("I
   * received 50k not 40k today from Ada") does not hide it (Codex on #449 at ea4f159). Each "from" or
   * "to" is read up to the next one. */
  const clause = joinTimeComma(tail).split(/[,.;:!?\n]/u)[0] ?? '';
  const marks = [...clause.matchAll(/(?<![\p{L}\p{N}])(?:from|to|into)\s+/giu)];
  return marks.some((mark, i) => {
    const span = clause.slice(mark.index + mark[0].length, marks[i + 1]?.index ?? clause.length);
    const rest = span.split(
      /(?<![\p{L}\p{N}])(?:by|via|through|in|on|and|then|today|yesterday|tonight|(?:this|last)\s+(?:morning|afternoon|evening|night|week))(?![\p{L}\p{N}])/iu,
    )[0]!;
    /* Only money going to the merchant ("to me", "into my account") is the merchant's own; money
     * "from my wallet" comes from the merchant, never the customer (Codex on #449 at c311a6d). */
    if (TO_MERCHANT.test(rest.trim())) return /^from\s/iu.test(mark[0]);
    const words = (rest.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? []).filter(
      (w) => !/^(?:the|a|cash|transfer|pos)$/u.test(w),
    );
    if (words.length === 0) return false;
    /* A pronoun is the customer paying ("from her"); money paid "to her" goes to someone other than
     * the merchant (Codex on #449 at 7046dfc). */
    if (
      words.length === 1 &&
      /^from\s/iu.test(mark[0]) &&
      /^(?:her|him|them|customer|client|buyer)$/u.test(words[0]!)
    )
      return false;
    /* The record's own payment comes in, so its customer is only ever the payer ("from Bola"):
     * money paid "to Bola" goes out, a record of its own (Codex on #449 at 574c81d). */
    if (!/^from\s/iu.test(mark[0])) return true;
    return !isParty(words, party) || restatedElsewhere(message, words);
  });
}

/* When or how a payment was made, closing a clause ("yesterday", "in cash", "on Monday"). */
const PAYMENT_QUALIFIER_TAIL = new RegExp(
  String.raw`(?:\s+(?:${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|cash|transfer|pos|already|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))+\s*$`,
  'iu',
);
/* An opening payment's own clause: the verb, its figure, then only when or how it was paid ("Bola
 * paid 40k yesterday", "via Opay"; Codex on #449 at cae5c5d), the grammar `PAYMENT_QUALIFIER_TAIL`
 * reads after a payment elsewhere. A purpose, a party or another figure is still something else. */
/* A comma may stand before how or when it was paid ("Bola paid 40k, cash"; Codex on #449 at
 * fd28d25), as `newFormWithMore` reads one; only before such a word, so "paid 40k, for rent" is
 * still something else. */
const OPENING_PAYMENT_ONLY = new RegExp(
  String.raw`^\p{L}+\s+(?:₦|NGN|N)?\s*\d[\d,.]*\s*[km]?(?![\p{L}\p{N}])(?:(?:\s*,\s*|\s+)(?:${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|cash|transfer|pos|already|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))*[\s.,;:!?]*$`,
  'iu',
);
/** Whether a purpose follows a corrected payment's correcting phrase, perhaps after its method, that
 * is not the waiting record's own ("I paid 6k not 5k for diesel" beside a transport expense; Codex
 * on #449 at 64db4bd): then the payment is for a record of its own. A time ("on Monday") or the
 * record itself ("for it") is no purpose (`OWN_PURPOSE`, `ON_PURPOSE`). */
function purposeAfterCorrection(tail: string, held: HeldRecord | null): boolean {
  /* Anywhere in the payment's own clause, not only right after the correcting phrase: a time or a
   * method before the purpose ("I paid 6k not 5k today for diesel") does not hide it (Codex on #449
   * at 4ed1a27). Each "for" or "on" is read up to the next one. */
  /* A comma closing the correcting phrase ("I paid 6k, not 5k, for diesel") opens the same clause
   * (Codex on #449 at 3ae789f). */
  const own = joinTimeComma(tail.replace(/^\s*,/u, '')).split(/[,.;:!?\n]/u)[0] ?? '';
  const marks = [...own.matchAll(/(?<![\p{L}\p{N}])(?:for|on)\s+/giu)];
  return marks.some((mark, i) => {
    const clause = own.slice(mark.index, marks[i + 1]?.index ?? own.length);
    if (!OWN_PURPOSE.test(clause) && !ON_PURPOSE.test(clause)) return false;
    /* When or how it was paid after the purpose is no part of it ("for fuel yesterday", "for fuel
     * in cash"; Codex on #449 at 166a825). */
    const words = (
      clause
        .replace(/^(?:for|on)\s+/iu, '')
        .replace(PAYMENT_QUALIFIER_TAIL, '')
        .toLowerCase()
        .match(/\p{L}+/gu) ?? []
    ).filter((w) => !/^(?:the|a|an|my|our|his|her|their)$/u.test(w));
    if (words.length === 0) return false;
    return !(held && itemWordsHeld(words.join(' '), held.words));
  });
}

/** Whether the text from a record verb up to the next correcting phrase is that correction's own
 * head ("she paid 50k" before "not 40k", "sold 4 wigs" before ", not 3"): one replacement figure, in
 * the same sentence, with at most one word after it (the item it counts); any figure before it must be
 * the waiting draft's own, unchanged. A purpose or a party after
 * the figure ("Paid 6k for diesel, not 5k", "Paid 6k on diesel, not 5k", "Sold 4 caps to Bola, not
 * 3"), or a second figure, makes it a record of its own (independent review of #449 at f7445d1). */
function opensNextCorrection(
  segment: string,
  held: HeldRecord | null,
  /* The held customer is the head's subject: "Bola bought 3 caps" restates Bola's sale (Codex on
   * #449 at db2bc8a). */
  customerBuys = false,
): boolean {
  const head = withoutTrailingJoiners(segment);
  if (RECORD_SENTENCE_BREAK.test(head)) return false;
  const figures = [...head.matchAll(ANY_FIGURE)];
  if (figures.length === 0) return false;
  /* Figures before the replacement are the corrected record's own only when the waiting draft holds
   * each of them unchanged and nothing but an item word and "at" or "for" stands between them ("No,
   * sold 3 caps at 50k not 40k" beside 3 caps at 40k; Codex on #449 at 48af8d5). A figure the draft
   * does not hold ("No, 4 not 3, sold 2 bags at 10k not 5k" beside 3 bags) or a party between them
   * is another record. */
  /* Nothing between the verb and the first figure but whom it was paid to as a pronoun: "sold Ada 3
   * caps", "sold another 3 caps", "bought from Musa 10 ankara" or "paid Musa 6k" names something else
   * (independent review of #449 at af6baf7 and 4185f07). */
  const verb = /^\p{L}+/u.exec(head)?.[0] ?? '';
  /* Beside a draft, the head's verb is the draft's own kind or its own payment. */
  if (
    held &&
    !held.ownVerb?.test(verb) &&
    !held.paymentVerb?.test(verb) &&
    !(customerBuys && held.ownVerb === OWN_VERBS['RecordSale'] && CUSTOMER_BUYS.test(verb)) &&
    /* Settlement wording for a payment coming in: a waiting payment's own ("Bola cleared 50k not
     * 40k"; Codex on #449 at d8295da, `credit-3` in the AI eval set) or a sale's own payment ("Bola
     * settled 50k not 40k"; Codex on #449 at d951051), or money the merchant pays out ("I settled 6k
     * not 5k" beside an expense; Codex on #449 at 7046dfc). Who settled is checked as for "paid". */
    !((held.paymentVerb === PAYMENT_VERB || held.paymentVerb === MONEY_OUT) && SETTLES.test(verb))
  )
    return false;
  if (held && collectsOtherThanGoods(verb, head, held)) return false;
  /* A word that only qualifies the amount names nothing ("paid just 6k", "paid a total of 6k";
   * Codex on #449 at 82c71f9); whatever stands before it is read as before ("paid Musa just 6k"). */
  const lead = head
    .slice(verb.length, figures[0]!.index)
    .trim()
    .replace(HEAD_AMOUNT_QUALIFIER, '')
    .trim()
    /* A copula alone links the payment to its figure ("the amount I paid was 6k not 5k"; Codex on
     * #449 at 803c7eb). Anything before it is still read ("what I paid for diesel was 6k"). */
    .replace(/^(?:was|is|were|are)$/iu, '')
    /* A payment noun before the amount names nothing either ("received payment of 50k not 40k",
     * "made a payment of 50k"; Codex on #449 at 1b6f6fc): the head's verb is already the draft's
     * own, and whatever follows the figure is still read. */
    .replace(/^(?:(?:a|the)\s+)?payment\s+of$/iu, '')
    /* So does a part payment's noun ("paid a deposit of 30k not 20k", "a part payment of 30k"),
     * which `PAYMENT_PART` already reads after the figure ("paid 30k as deposit"; Codex on #449 at
     * 2fc95ee). */
    .replace(/^(?:(?:a|the|my)\s+)?(?:deposit|down\s*payment|part\s*payment)\s+of$/iu, '')
    /* The definite article pointing straight at the amount names nothing ("No, I paid the 6k not
     * 5k"; Codex on #449 at cae5c5d), as `PAYMENT_ONLY` reads it after a correction. */
    .replace(/^the$/iu, '');
  /* "Paid me", "paid us" is money coming in: a sale's or an order's own payment, another record
   * beside a purchase or an expense. */
  const pronoun =
    held?.paymentVerb === PAYMENT_VERB ? /^(?:her|him|them|me|us)$/iu : /^(?:her|him|them)$/iu;
  /* Or the draft's own item words, then "for", "at", "worth" or "@": "bought fuel for 6k" beside
   * "fuel for generator" (Codex on #449 at 69d4cec), "bought fuel worth 6k" (Codex on #449 at
   * d386adb). A word the draft does not hold ("diesel", "Musa") is something else. */
  const ownWords =
    /^(\p{L}+(?:[-'’]\p{L}+)*(?:\s+\p{L}+(?:[-'’]\p{L}+)*)*?)(?:\s+(?:for|at|worth)|\s*@)?$/iu.exec(
      lead,
    );
  /* An article before the item names nothing ("bought the fuel for 6k" beside "fuel for generator";
   * Codex on #449 at a68bd8b); an article alone stays as it was read. */
  const ownItem = ownWords?.[1]?.replace(/^(?:the|a|an)\s+(?=\p{L})/iu, '');
  /* The draft's own purpose after "for" or "on" ("No, I paid for fuel 6k not 5k" beside a fuel
   * expense; Codex on #449 at 07e4db8), as "paid 6k for fuel" is read after the figure. Only the
   * stored purpose: "paid for rent 6k" beside fuel is something else. */
  const ownPurpose = /^(?:for|on)\s+(?:(?:the|a|an|my|our)\s+)?(\p{L}.*)$/iu.exec(
    ownItem ?? '',
  )?.[1];
  const leadIsOwnItem =
    !!held &&
    !!ownWords &&
    (itemWordsHeld(ownItem, held.words) ||
      (held.figures !== null && itemWordsHeld(ownItem, held.descriptionWords)) ||
      (ownPurpose !== undefined &&
        (itemWordsHeld(ownPurpose, held.words) ||
          (held.figures !== null && itemWordsHeld(ownPurpose, held.descriptionWords)))));
  /* Or the draft's own customer as the sale's indirect object: "No, I sold Bola 4 caps not 3" beside
   * Bola's sale is "sold 4 caps to Bola" (Codex on #449 at f550fa0). Only the draft's own names and
   * only with a sale's own verb: "sold Ada 4 caps" or "paid Bola 6k" is still something else. */
  const leadIsOwnCustomer =
    !!held &&
    held.ownVerb === OWN_VERBS['RecordSale'] &&
    held.ownVerb.test(verb) &&
    isParty(lead.toLowerCase().split(/\s+/u), held.heldParty ?? held.party);
  if (lead !== '' && !pronoun.test(lead) && !leadIsOwnItem && !leadIsOwnCustomer) return false;
  const heldFigures = held?.figures ?? null;
  if (figures.length > 1 && !heldFigures) return false;
  for (let i = 0; i + 1 < figures.length; i += 1) {
    const figure = figures[i]!;
    if (!figureHeld(figure[1]!.trim(), heldFigures!)) return false;
    const gap = heldFigureGap(head.slice(figure.index + figure[1]!.length, figures[i + 1]!.index));
    if (!gap) return false;
    /* The item words, when there are any, are the draft's own ("3 caps" beside caps, never "3
     * shoes" beside bags), perhaps followed by the sale's own customer ("sold 3 caps to Bola at 50k
     * not 40k" beside Bola's sale; Codex on #449 at cab6849). Any other recipient is another record. */
    /* When it was sold or bought may stand there once ("sold 3 caps yesterday at 50k not 40k"; Codex
     * on #449 at 581d12b), as it may before or after the record; the words around it are still the
     * draft's own. */
    const gapWords = withoutOwnRecipient(gap[1] ?? '', held!, verb).replace(GAP_TIME(), ' ');
    if (!itemWordsHeld(gapWords, held!.words)) return false;
  }
  const figure = figures.at(-1)!;
  const after = head.slice(figure.index + figure[1]!.length).trim();
  /* How it was paid may stand after a comma ("No, I paid 6k, cash, not 5k"; Codex on #449 at
   * 7290bf9), as `PAYMENT_ONLY` reads it after a correction. Only a method: any other word after
   * the comma is read as before. `newFormWithMore` holds every such comma method, spaced or not and
   * after a figure in digits or in words, to nothing but its correcting pair, its balance and a
   * closing (independent review of #449 at dff4793). */
  const commaMethod = /^,/u.test(after) ? after.replace(/^,[^\S\n]*/u, '') : null;
  if (
    after === '' ||
    PAYMENT_METHOD_TAIL.test(after) ||
    /^(?:cash|transfer|pos|each|naira)$/iu.test(after) ||
    (commaMethod !== null &&
      (PAYMENT_METHOD_TAIL.test(commaMethod) || /^(?:cash|transfer|pos)$/iu.test(commaMethod))) ||
    /* "Per" one of the draft's own items, as "each" ("sold 3 caps at 50k per cap not 40k"; Codex on
     * #449 at c49d976). Any other item ("per bag" beside caps) is something else. */
    (!!held && /^per\s+\p{L}+$/iu.test(after) && itemWordsHeld(after.slice(3), held.words)) ||
    /* The whole amount named as such ("No, I paid 6k in total not 5k"; Codex on #449 at 856c572),
     * as "a total of 6k" is read before it. Only after the draft's own payment verb. */
    (!!held?.paymentVerb?.test(verb) && HEAD_TOTAL_TAIL.test(after)) ||
    /* When it happened, before the correcting phrase as after it ("No, Bola paid 50k yesterday,
     * not 40k"; Codex on #449 at 9ffd652). */
    HEAD_TIME_TAIL.test(after) ||
    (held?.paymentVerb === PAYMENT_VERB && HEAD_INCOMING_TAIL.test(after)) ||
    /* A part payment on the record's own payment ("No, she paid 40k deposit not 30k"; Codex on #449
     * at f6131e7), as `PAYMENT_ONLY` reads it after a correction. */
    (!!held?.paymentVerb?.test(verb) && HEAD_PAYMENT_PART_TAIL.test(after)) ||
    /* The held customer as the receipt's source ("No, I received 50k from Bola not 30k"; Codex on
     * #449 at 514854e), as `paysForStatedRecord` reads one after the correction. */
    (!!held && MERCHANT_RECEIVES.test(verb) && heldReceiptSource(after, held.party))
  )
    return true;
  /* One word after the figure is the item it counts, so it must be the draft's own ("paid 6k
   * diesel" beside fuel, or "at 50k Ada", names something else). With no draft to read, any one
   * word, as before. */
  /* When it happened may follow the item ("sold 4 caps yesterday, not 3"; Codex on #449 at
   * 174f3f9). */
  const timeless = after.replace(HEAD_ITEM_TIME, '');
  if (!held) return /^\p{L}+$/u.test(timeless);
  /* A purchase bought on credit says how its own goods were paid for, never another item or purpose
   * ("No, bought 12 ankara on credit not 10" beside an unpaid purchase; Codex on #449 at e9119bf).
   * Only with the purchase's own verb, only as the last words before the correcting phrase, and only
   * when nothing follows the correction: "... not 10, I owe 5k for diesel" is asked about
   * (independent review of #449 at 9e0dfa0). */
  /* So does a sale with nothing paid, stated with its own verb or as its customer's purchase ("No,
   * Bola bought 4 caps on credit not 3"; Codex on #449 at b7ed937), under the same conditions. */
  const credited =
    held.soleCorrection === true &&
    ((held.ownVerb === OWN_VERBS['RecordPurchase'] && held.ownVerb.test(verb)) ||
      (held.onCredit === true &&
        held.ownVerb === OWN_VERBS['RecordSale'] &&
        (held.ownVerb.test(verb) || (customerBuys && CUSTOMER_BUYS.test(verb)))))
      ? timeless.replace(HEAD_ON_CREDIT, '')
      : timeless;
  /* The held customer buying from the merchant names the sale's own seller ("No, Bola bought 4 caps
   * from me not 3"; Codex on #449 at df0d790), under the same conditions: only the held customer as
   * subject, only "me" or "us", and only when nothing follows the correction. Another seller ("from
   * Tunde") is still something else. */
  const item =
    held.soleCorrection === true &&
    held.ownVerb === OWN_VERBS['RecordSale'] &&
    customerBuys &&
    CUSTOMER_BUYS.test(verb)
      ? credited.replace(HEAD_FROM_MERCHANT, '')
      : credited;
  if (item === '' && timeless !== '') return true;
  if (HELD_WORDS.test(item) && itemWordsHeld(item, held.words)) return true;
  /* A purchase's own stored description after its own verb ("No, bought 4 bags of rice not 3"
   * beside "bags of rice"; Codex on #449 at 06a7d84), as its lead is read before the figure. Only
   * the description's own words: "bags of beans" beside rice is something else. */
  if (
    held.ownVerb === OWN_VERBS['RecordPurchase'] &&
    held.ownVerb.test(verb) &&
    held.descriptionWords.size > 0 &&
    HELD_WORDS.test(item) &&
    itemWordsHeld(item, held.descriptionWords)
  )
    return true;
  /* The whole held name with its own punctuation ("sold 4 caps (red) not 3"; Codex on #449 at
   * cc2a06d), only exactly as the draft holds it. */
  if (held.punctuatedNames?.includes(punctuatedNameKey(item))) return true;
  return ownQualifiedItem(item, verb, held);
}

/* The whole amount after its figure, alone ("in total", "total", "altogether", "in all"). */
const HEAD_TOTAL_TAIL = /^(?:in[^\S\n]+total|total|altogether|in[^\S\n]+all)$/iu;

/* "And not" (after an optional comma) straight before a figure: the correcting pair. A currency
 * mark may stand apart from its digits ("and not ₦ 5,000"; Codex on #449 at d386adb), as `FIG`
 * reads it. */
const AND_NOT_BEFORE_FIGURE = /,?[^\S\n]+and[^\S\n]+not(?=[^\S\n]+(?:(?:₦|NGN|N)[^\S\n]*)?\d)/giu;
/* "I got" or "we got" straight before a money figure: an amount with "k", "m", "naira", a currency
 * mark (₦, NGN or N, perhaps spaced from its digits: "got N50000", "got ₦ 50000"; Codex on #449 at
 * d386adb) or a thousands separator. */
const MERCHANT_GOT_MONEY =
  /(?<![\p{L}\p{N}])(i|we)([^\S\n]+)got(?=[^\S\n]+(?:(?:₦|NGN|N)[^\S\n]*\d|\d[\d,.]*(?:k|m|[^\S\n]*naira)(?![\p{L}\p{N}])|\d{1,3}(?:,\d{3})+(?![\d,])))/giu;

/* An item name compared whole: lowercased, its spaces collapsed. */
const punctuatedNameKey = (name: string): string => name.toLowerCase().trim().replace(/\s+/gu, ' ');

/* After a corrected head's figure: its item words if any, then a purpose ("on fuel", "for the
 * fuel", "buying fuel", "to buy fuel"; Codex on #449 at 1ee8850), the customer the sale was made to
 * ("to Bola") or the supplier the purchase was made from ("from Musa"). */
const HEAD_QUALIFIER =
  /^(?:(\p{L}+(?:\s+\p{L}+)*?)\s+)?(?:(?:for|on|buy|purchase|buying|purchasing)\s+(?:(?:the|my|our)\s+)?(\p{L}+(?:\s+\p{L}+)*)|to\s+(\p{L}+(?:[-'’]\p{L}+)*(?:\s+\p{L}+(?:[-'’]\p{L}+)*)*)|from\s+(\p{L}+(?:[-'’]\p{L}+)*(?:(?:\s+&)?\s+\p{L}+(?:[-'’]\p{L}+)*)*))$/iu;
const LEADING_PURPOSE =
  /^(?:for|on|buy|purchase|buying|purchasing)\s+(?:(?:the|my|our)\s+)?(\p{L}+(?:\s+\p{L}+)*)$/iu;
/** Whether the words after a corrected head's figure are the draft's own item words followed by the
 * draft's own purpose ("No, I spent 6k on fuel not 5k" beside a fuel expense) or, for a sale stated
 * with its own verb, the draft's own customer ("No, sold 4 caps to Bola not 3" beside Bola's sale;
 * Codex on #449 at e146754). A purpose the draft does not hold ("on diesel"), another customer ("to
 * Ada"), or money paid "to Bola" beside the sale names something else. */
function ownQualifiedItem(item: string, verb: string, held: HeldRecord): boolean {
  /* Only when nothing follows the correction: "…to Bola not 3 and Ada 2 hats" is asked about. */
  if (!held.soleCorrection) return false;
  /* "To buy fuel" is the purpose "buy fuel", never a customer "to …". */
  let qualified = item.replace(/(^|\s)to\s+(buy|purchase)(?=\s)/iu, '$1$2');
  /* A purpose opening the words is read first, whatever stands inside it ("on fuel for generator"
   * beside "fuel for generator"; Codex on #449 at ca24d8a): `HEAD_QUALIFIER` would take "on fuel" as
   * item words and "for generator" as the purpose. */
  /* How it was paid before the purpose is the payment's own ("No, I paid 6k cash for fuel not 5k";
   * Codex on #449 at 2dba92a), only straight before it. */
  qualified = withoutMethodBeforePurpose(qualified);
  /* Money's worth of the purpose is that purpose ("6k worth of fuel"; Codex on #449 at aef2558),
   * read as "for fuel" and still checked against the draft. A bare "of" is left as it was read: "12 of
   * ankara" is asked about. */
  qualified = qualified.replace(/^worth\s+of\s/iu, 'for ');
  /* The expense's own stored purpose, whole and with its own punctuation ("on fuel for the shop's
   * generator", "on fuel (generator)"; Codex on #449 at 0d98b57), as `compoundPassiveSole` reads it
   * after a passive spend. Only after spending, and only when nothing else follows it. */
  if (held.expensePurpose && /^(?:spent|spend|paid|pay)$/iu.test(verb)) {
    const lead = /^(?:for|on)\s+(?:(?:the|my|our)\s+)?/iu.exec(qualified);
    const rest = lead ? qualified.slice(lead[0].length) : null;
    const own = rest === null ? null : held.expensePurpose.exec(rest);
    if (own && rest!.slice(own[0].length).trim() === '') return true;
  }
  const leading = LEADING_PURPOSE.exec(qualified);
  if (leading && itemWordsHeld(leading[1]!, held.words)) return true;
  const m = HEAD_QUALIFIER.exec(qualified);
  if (!m) return false;
  if (m[1] !== undefined && !itemWordsHeld(m[1], held.words)) return false;
  if (m[2] !== undefined) return itemWordsHeld(m[2], held.words);
  /* A purchase's own supplier ("No, I bought 12 ankara from Musa not 10" beside the purchase from
   * Musa; Codex on #449 at 4449a0e), only with the purchase's own verb. Another supplier ("from
   * Tunde") is something else. An ampersand between its words is the name's own ("from Musa & Sons";
   * Codex on #449 at ca24d8a); the words are compared as `heldRecord` reads them. */
  if (m[4] !== undefined) {
    const supplier = (m[4].toLowerCase().match(/\p{L}+/gu) ?? []).join(' ');
    return (
      held.ownVerb === OWN_VERBS['RecordPurchase'] &&
      held.ownVerb.test(verb) &&
      !!held.supplier &&
      held.supplier.join(' ') === supplier
    );
  }
  /* Only the draft's own customer names, never a name this message corrects it to. */
  const party = held.heldParty ?? held.party;
  /* Read as `heldRecord` splits the party's names, at hyphens and apostrophes too ("Ada-Marie",
   * "O'Neil"; Codex on #449 at 7eb47dc). */
  const name = (m[3]!.toLowerCase().match(/\p{L}+/gu) ?? []).join(' ');
  return (
    held.ownVerb === OWN_VERBS['RecordSale'] &&
    !!held.ownVerb?.test(verb) &&
    party.some((words) => words.join(' ') === name)
  );
}

/* A payment method straight before a head's purpose ("6k cash for fuel", "6k by transfer on fuel").
 * Built when first read, after `HEAD_PAYMENT_METHOD`. */
let methodBeforePurpose: RegExp | null = null;
const withoutMethodBeforePurpose = (text: string): string =>
  text.replace(
    (methodBeforePurpose ??= new RegExp(
      String.raw`^${HEAD_PAYMENT_METHOD}\s+(?=(?:for|on|buy|purchase|buying|purchasing)\s)`,
      'iu',
    )),
    '',
  );

/* A purchase's own payment state after the goods a head counts ("12 ankara on credit"). */
const HEAD_ON_CREDIT = /(?:^|\s+)on\s+credit$/iu;
/* What may follow a head's last figure about the payment itself: when ("now", "on Monday"; Codex on
 * #449 at acc5f96), how ("in cash"), and the merchant's own destination ("to me", "into my account"),
 * in any order (Codex on #449 at 8d94cb5). */
/* Any channel `PAYMENT_CHANNEL` reads, a wallet, a named bank or a qualified card included, so a time
 * beside it changes nothing ("paid 6k via Opay yesterday not 5k"; Codex on #449 at 2c5b7a9). */
const HEAD_PAYMENT_METHOD = String.raw`(?:cash|transfer|pos|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL})`;
const HEAD_PAYMENT_TIME = String.raw`(?:${PAYMENT_WHEN}|(?:(?:on|last|this)\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY})`;
/* A time qualifier after the item a head counts, in the vocabulary a payment's time is read in ("sold
 * 4 caps on Monday not 3", "last month", "yesterday evening"; Codex on #449 at cc2a06d). */
/* A weekday only after "on", "last" or "this": a bare one may be a customer's name ("sold 4 caps Sunday
 * not 3"; independent review of #449 at a5e2049). */
const HEAD_ITEM_TIME = new RegExp(
  String.raw`\s+(?:${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY})$`,
  'iu',
);
const HEAD_OWN_DESTINATION = String.raw`(?:(?:to|into)\s+(?:me|us|(?:my|our)\s+(?:own\s+)?(?:account|bank|acct|shop|business|store|pos|wallet)(?:\s+(?:account|bank|acct|wallet))?))`;
const HEAD_TIME_TAIL = new RegExp(
  String.raw`^(?:${HEAD_PAYMENT_METHOD}|${HEAD_PAYMENT_TIME})(?:\s+(?:${HEAD_PAYMENT_METHOD}|${HEAD_PAYMENT_TIME})){0,3}$`,
  'iu',
);
/* A part-payment qualifier with how or when that part was paid, in any order ("40k deposit by
 * transfer", "40k upfront yesterday"; Codex on #449 at 5ac1f9e): the same payment, read only on the
 * record's own payment verb. */
const HEAD_PAYMENT_PART_TAIL = new RegExp(
  String.raw`^(?=.*?(?<![\p{L}\p{N}])${PAYMENT_PART}(?![\p{L}\p{N}]))(?:${PAYMENT_PART}|${HEAD_PAYMENT_METHOD}|${HEAD_PAYMENT_TIME})(?:\s+(?:${PAYMENT_PART}|${HEAD_PAYMENT_METHOD}|${HEAD_PAYMENT_TIME})){0,3}$`,
  'iu',
);
/* The same with the merchant's own destination, read only beside a draft whose own payment comes in
 * (a sale's, a customer's payment): beside an expense "she paid 6k to me" is money in, another record. */
const HEAD_INCOMING_TAIL = new RegExp(
  String.raw`^(?:${HEAD_PAYMENT_METHOD}|${HEAD_PAYMENT_TIME}|${HEAD_OWN_DESTINATION})(?:\s+(?:${HEAD_PAYMENT_METHOD}|${HEAD_PAYMENT_TIME}|${HEAD_OWN_DESTINATION})){0,3}$`,
  'iu',
);

/* The payer, with any auxiliary ("I have", "she has"; Codex on #449 at 35f24f9), that may stand at
 * the end of a restated record, before its corrected payment's verb. */
const PAYER_OUT =
  /(?<![\p{L}\p{N}])(?:(?:i|we)(?:\s+(?:have|had|already|just))*|already|just)\s*$/iu;
const PAYER_IN =
  /(?<![\p{L}\p{N}])(?:(?:she|he|they)(?:\s+(?:has|have|had|already|just))*|already|just)\s*$/iu;

/* A payment method closing a restated record's figures (see `restatesDraft`). */
const RESTATED_METHOD = new RegExp(
  String.raw`(?:^|\s+)(?:cash|transfer|pos|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL})$`,
  'iu',
);

/* What may open a message before a restated record: an apology or a "no", nothing else. */
const RESTATEMENT_OPENER =
  /^[\s,.;:!-]*(?:(?:no+|nope|nah|sorry|correction|oh|ok|okay)[\s,.;:!-]*)?(?:(?:i|we)\s+)?$/iu;

/** Whether the text is the waiting draft restated whole: one record, opened by at most an apology,
 * its verb the draft's own kind, every figure the draft's own, nothing between its verb and its first
 * figure, and no word but the draft's own item word and "at" or "for" around its figures. */
function restatesDraft(text: string, held: HeldRecord): boolean {
  const segments = recordSegments(text);
  if (segments.length !== 1 || !held.figures) return false;
  const segment = segments[0]!;
  /* Restated with the draft's own verb: "returned", "borrowed" or "sold" beside a purchase is
   * another record, whatever its figures (independent review of #449 at 07bc563). */
  if (!held.ownVerb?.test(segment.verb)) return false;
  if (collectsOtherThanGoods(segment.verb, segment.text, held)) return false;
  if (!RESTATEMENT_OPENER.test(text.slice(0, segment.index))) return false;
  const body = segment.text.replace(/[\s,;:&-]+$/u, '');
  if (RECORD_SENTENCE_BREAK.test(body)) return false;
  const figures = [...body.matchAll(ANY_FIGURE)];
  if (figures.length === 0) return false;
  if (body.slice(segment.verb.length, figures[0]!.index).trim() !== '') return false;
  for (let i = 0; i < figures.length; i += 1) {
    const figure = figures[i]!;
    if (!figureHeld(figure[1]!.trim(), held.figures)) return false;
    const end = figure.index + figure[1]!.length;
    if (i + 1 < figures.length) {
      const between = body.slice(end, figures[i + 1]!.index);
      /* A second counted group joined by "and" ("for 50k and 12 for 50k", "and a dozen") is a second
       * record of the same goods, never the draft restated (independent review of #449 at
       * 9cc1112). */
      /* Unless every group names its own one of the draft's lines, each once ("sold 3 caps at 40k
       * and 2 bags at 5k" beside those two lines; Codex on #449 at 6cc5c40). */
      if (
        /^[\s,]*(?:and|&|plus)(?![\p{L}\p{N}])/iu.test(between) &&
        !groupsNameHeldLines(body.slice(segment.verb.length), held)
      )
        return false;
      const gap = heldFigureGap(between);
      if (!gap || !itemWordsHeld(gap[1], held.words)) return false;
    } else {
      /* How the restated record was paid ("for 50k cash", "for 50k by transfer") is no party, purpose
       * or goods of its own (Codex on #449 at e4b2832). */
      let after = body.slice(end).trim().replace(RESTATED_METHOD, '');
      /* The draft's own customer named again ("sold 3 wigs at 30k to Bola, she paid 50k not 40k";
       * Codex on #449 at 9100718); any other name is another record's party. */
      const party =
        /^(.*?)\s*(?<![\p{L}\p{N}])to\s+([\p{L}\p{N}_]+(?:\s+[\p{L}\p{N}_]+){0,5})$/iu.exec(after);
      if (party && isParty(party[2]!.toLowerCase().split(/\s+/u), held.party))
        after = party[1]!.trim().replace(RESTATED_METHOD, '');
      if (
        after !== '' &&
        after.toLowerCase() !== 'naira' &&
        !(HELD_WORDS.test(after) && itemWordsHeld(after, held.words))
      )
        return false;
    }
  }
  return true;
}

/** Whether the words before a correction head leave it the correction's own: no subject of its own
 * ("No, bought 12 ankara not 10"), the merchant, a pronoun or the draft's own customer. Any other name
 * ("No, 12 not 10. Ada bought 12 ankara, not 10") makes it another party's record (CodeRabbit on #449
 * at dcaab48). */
/** The text with the held customer's names taken out, so a digit in a name ("Shop 3") is no figure
 * (Codex on #449 at d8295da). */
function withoutPartyNames(
  text: string,
  parties: readonly (readonly string[])[] | null | undefined,
): string {
  let out = text;
  for (const words of parties ?? []) {
    if (words.length === 0) continue;
    const name = words.map((w) => w.replace(/[^\p{L}\p{N}_]/gu, '')).join(String.raw`\s+`);
    out = out.replace(new RegExp(String.raw`(?<![\p{L}\p{N}])${name}(?![\p{L}\p{N}])`, 'giu'), ' ');
  }
  return out;
}

/* Settling a balance: a waiting payment's own verbs. */
const SETTLES = /^(?:settled|settle|settles|settling|cleared|clear|clears|clearing)$/iu;
/* A customer's buying verbs, a sale's own only with the held customer as subject. */
/* Every inflection the record scanner reads ("purchases", "buying"; Codex on #449 at 2d806c4). */
/* The held customer taking goods is that sale too ("No, Bola took 4 caps not 3"; `new-name-1` and
 * `credit-1` in the AI eval set; Codex on #449 at 4449a0e); taking out of stock stays an adjustment's
 * verb, and is only read so with the held customer as subject. */
/* The merchant as the seller after a held customer's purchase ("caps from me", "caps from us"). */
const HEAD_FROM_MERCHANT = /(?:^|\s+)from\s+(?:me|us)$/iu;
const CUSTOMER_BUYS =
  /^(?:bought|buy|buys|buying|purchased|purchase|purchases|purchasing|took|take|takes|taking)$/iu;
/** Whether the subject before a head is the held customer by name ("Bola bought 3 caps"). */
/* A progressive auxiliary before a gerund is no part of the name ("Bola is buying 4 caps not 3",
 * "Bola has been buying"; Codex on #449 at 9fa85dc), as `headSubject` reads it. */
function customerSubject(before: string, held: HeldRecord | null, verb: string): boolean {
  let subject = before;
  if (/ing$/iu.test(verb)) {
    for (;;) {
      const aux = /(?<![\p{L}\p{N}])(\p{L}+)[^\S\n]*$/u.exec(subject);
      if (!aux || !(PROGRESSIVE_AUXILIARY.test(aux[1]!) || SUBJECT_FILLER.test(aux[1]!))) break;
      subject = subject.slice(0, aux.index);
    }
  }
  const payer = payerSpan(subject).words;
  return payer.length > 0 && isParty(payer, held?.party);
}

/** A contracted auxiliary read as the words it stands for ("I've paid" as "I have paid"; Codex on
 * #449 at df1301c, and before a payment's payer at 1ee8850). */
function expandContractedAuxiliary(text: string): string {
  return (
    text
      .replace(
        /(?<![\p{L}\p{N}])(i|we|you|they)['’](ve|d)(?![\p{L}\p{N}])/giu,
        (_m, subject: string, aux: string) =>
          `${subject} ${aux.toLowerCase() === 've' ? 'have' : 'had'}`,
      )
      /* "She's paid" is "she has paid" only before a past participle of paying (Codex on #449 at
       * 7eb47dc); "she's here" is left as it is. */
      .replace(
        /(?<![\p{L}\p{N}])(she|he)['’]s(?=[^\S\n]+(?:(?:just|already|also|finally|fully)[^\S\n]+)*(?:paid|sent|transferred|settled|cleared|deposited)(?![\p{L}\p{N}]))/giu,
        (_m, subject: string) => `${subject} has`,
      )
  );
}

/** The held customer's contracted name before a payment participle read as "<name> has" ("Bola's
 * paid 50k"; Codex on #449 at e4b2832), as `expandContractedAuxiliary` reads "she's paid". */
function heldNameAuxiliaryExpanded(text: string, parties: readonly (readonly string[])[]): string {
  for (const words of parties) {
    const name = words
      .map((w) => w.replace(/[^\p{L}\p{N}_]/gu, ''))
      .filter((w) => w !== '')
      .join(String.raw`[^\S\n]+`);
    if (name === '') continue;
    text = text.replace(
      new RegExp(
        String.raw`(?<![\p{L}\p{N}])(${name})['’]s(?=[^\S\n]+(?:(?:just|already|also|finally|fully)[^\S\n]+)*(?:paid|sent|transferred|settled|cleared|deposited)(?![\p{L}\p{N}]))`,
        'giu',
      ),
      (_m, held: string) => `${held} has`,
    );
  }
  return text;
}

/* Further corrections of the draft's own fields after a second bare correcting pair, each joined by
 * "and", "&" or a comma and opened by the record's own payment ("paid") or a named field, or by
 * nothing ("… and 50k not 40k and paid 30k not 20k"; Codex on #449 at ca24d8a). A payer, an item or
 * a purpose in one ("and Ada paid 30k", "and bought rice for 2k") is still more. */
const FIELD_CORRECTIONS_AFTER = String.raw`(?:\s*(?:,\s*)?(?:and|&)?\s+(?:(?:paid|${FIELD}|delivery)\s+)?(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?\s+(?:not|instead\s+of|rather\s+than)\s+(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?){0,4}`;
/* A correcting phrase's figure followed by "and" and another figure (see
 * `correctionCarriesAnotherRecord`). */
/* A figure that is itself the first of a second, bare correcting pair ending the message ("… not 10
 * and 60k not 50k") is a second field of the same record, read by the gates below, not goods of its
 * own (Codex on #449 at be7468b). Anything after that pair ("… not 4k from Ada", "… not 1 lace") is
 * still asked about (independent review of #449 at fe9816f). */
/* The second pair may name its field between the figure and the correcting phrase ("and 6k delivery
 * fee not 5k"; Codex on #449 at 514854e); any other word there is still read as goods. */
/* A contracted denial ("wasn't 40k and 10k") is read as "not" is (independent review of #449 at
 * a345316). */
const AND_FIGURE_AFTER_CORRECTION = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:not|(?:was|is|were|are)n['’]?t|instead\s+of|rather\s+than)\s+(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?\s*,?\s*(?:and|&|plus)\s+(?:₦|NGN|N)?\s*\d(?![\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?(?:\s+(?:${FIELD}|delivery))?\s+(?:not|(?:was|is|were|are)n['’]?t|instead\s+of|rather\s+than)\s+(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?${FIELD_CORRECTIONS_AFTER}${PAYMENT_CLOSING}[\s,.;!:&-]*$)`,
  'iu',
);

/* A later clause that only says one of the draft's fields stays as it was, with no figure, party or
 * item of its own ("Price unchanged", "Same price", "Everything else is the same"; Codex on #449 at
 * e4b2832). It leaves the correction sole. */
const UNCHANGED_FIELD_CLAUSE =
  /^\s*(?:(?:the\s+)?(?:price|amount|cost|rate|total|payment|everything\s+else|rest)(?:\s+(?:is|was|stays|remains))?(?:\s+still)?\s+(?:unchanged|the\s+same|same)|same\s+(?:price|amount|cost|rate|total))\s*$/iu;

/** Whether a clause is only a payment by the merchant or a pronoun, with no party or purpose of its
 * own ("I paid 6k cash", "Paid 6k by transfer"). */
function ownPaymentClause(clause: string): boolean {
  /* A contracted subject reads as spelt out ("I've paid in full"; Codex on #449 at 8d94cb5). */
  const rest = expandContractedAuxiliary(clause)
    .trim()
    .replace(/^(?:(?:i|we|she|he|they)(?:\s+(?:have|has|had|already|just))*\s+)?/iu, '');
  return (
    (/^(?:paid|pay|pays|transferred|sent)\s/iu.test(rest) && PAYMENT_ONLY.test(rest)) ||
    OWN_RELATIVE_PAYMENT.test(rest) ||
    OWN_METHOD_PAYMENT.test(rest) ||
    OWN_METHOD_STATEMENT.test(rest)
  );
}

/* The record's own payment described by its method alone, with "it" or "the payment" as the subject
 * and no figure, party or purpose ("It was cash", "It was paid by transfer", "The payment was by
 * transfer"; Codex on #449 at 33ab7d3). A figure, a name or a purpose after the method ("It was 2k
 * cash", "It was cash from Ada", "It was cash for rent") is not matched, so is still asked about. */
const OWN_METHOD_STATEMENT = new RegExp(
  String.raw`^(?:it|that|this|(?:the\s+)?payment)\s+(?:was|is)(?:\s+paid)?(?:\s+(?:cash|transfer|pos|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))+${PAYMENT_CLOSING}[\s,.;!:-]*$`,
  'iu',
);

/* The record's own payment worded by how or when it was made alone, with no figure, party or purpose
 * ("Paid in cash", "I paid by transfer"; Codex on #449 at 6cc5c40). */
/* A correcting pair ("not 40k", "instead of 3") that ends its clause, with nothing after its figure
 * but the clause's end (see `clauseEndsAtCorrectingPair`). */
const CLAUSE_ENDING_PAIR =
  /^[^.,;!?\n]*?(?<![\p{L}\p{N}])(?:not|instead\s+of|rather\s+than)\s+(?:₦|NGN|N)?\s*\d(?:\d|[.,]\d)*(?:\s*[km](?![\p{L}\p{N}]))?(?:\s+naira)?\s*(?:[.,;!?\n]|$)/iu;

/** Whether the clause starting at a text's beginning closes at a correcting pair's figure ("payment
 * from Bola was 50k not 40k."): a noun there names the waiting record's own field. A comma or point
 * between digits is part of a figure, not the clause's end. */
function clauseEndsAtCorrectingPair(after: string): boolean {
  return CLAUSE_ENDING_PAIR.test(after.replace(/(\d)[.,](?=\d)/gu, '$1'));
}

/** Whether a noun's clause closes at a correcting pair, read on through the rest of the message: the
 * text read here may stop before its correcting phrase ("payment from Bola was 50k " then "not
 * 40k"). With only the whole message to go by, every place the clause stands in it must close so. */
function nounClauseEndsAtPair(
  text: string,
  m: RegExpExecArray | RegExpMatchArray,
  tail: string | null,
  context: string | null,
): boolean {
  const end = (m.index ?? 0) + m[0].length;
  if (clauseEndsAtCorrectingPair(`${text.slice(end)}${tail ?? ''}`)) return true;
  if (!context) return false;
  const clause = `${m[0]}${text.slice(end)}`.trimEnd();
  const at: number[] = [];
  for (let i = context.indexOf(clause); i >= 0; i = context.indexOf(clause, i + 1)) at.push(i);
  return (
    at.length > 0 && at.every((i) => clauseEndsAtCorrectingPair(context.slice(i + m[0].length)))
  );
}

/* A trailing clause joined by a comma, "and" or "then" that opens with a payment verb (see
 * `methodFollowUpAsSentence`). */
const JOINED_PAYMENT_TAIL =
  /(?:,|\s(?:and|then))\s+((?:(?:i|we)\s+(?:also\s+)?)?(?:paid|pay|pays)(?:\s[^,.;!?\n]*)?)[\s.!]*$/iu;

/* The comma between a figure and a bare method that ends the message ("not 5k, cash", "6k, by
 * transfer"), with only a closing after it. The figure is read behind the comma, so each comma is
 * tried once. */
const COMMA_BARE_METHOD_TAIL = new RegExp(
  String.raw`(?<=\d(?:[^\S\n]*[km])?(?:[^\S\n]+naira)?)[^\S\n]*,(?=(?:[^\S\n]+(?:cash|transfer|pos|(?:in|by|via|through|with|using)[^\S\n]+${PAYMENT_CHANNEL})(?![\p{L}\p{N}]))+${PAYMENT_CLOSING}[\s.!]*$)`,
  'iu',
);

/** The message with a trailing payment-method-only follow-up joined by "and", "then" or a comma
 * ("No, I spent 6k on fuel not 5k and paid in cash") written as its own sentence, which is already
 * read as the record's own payment. Anything with a figure, party or purpose is left as it is. */
function methodFollowUpAsSentence(text: string): string {
  /* A bare method after a comma at the message's end ("No, I spent 6k on fuel not 5k, cash"; Codex
   * on #449 at 07e4db8) is read as it is without the comma ("… not 5k cash"). */
  text = text.replace(COMMA_BARE_METHOD_TAIL, '');
  const tail = JOINED_PAYMENT_TAIL.exec(text);
  if (!tail || tail.index === 0) return text;
  const clause = tail[1]!.replace(/^(?:(?:i|we)\s+(?:also\s+)?)/iu, '');
  if (!OWN_METHOD_PAYMENT.test(clause)) return text;
  return `${text.slice(0, tail.index)}. ${text.slice(tail.index + tail[0].indexOf(tail[1]!))}`;
}

const OWN_METHOD_PAYMENT = new RegExp(
  String.raw`^(?:paid|pay|pays)(?:\s+(?:it|them|that|this))?(?:\s+(?:cash|transfer|pos|already|${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))+${PAYMENT_CLOSING}[\s,.;!:-]*$`,
  'iu',
);

/* The record's own payment worded as a share with no figure, and nothing else: no party, no purpose
 * ("I paid in full", "Paid the balance", "I paid it in full"; Codex on #449 at acc5f96). */
const OWN_RELATIVE_PAYMENT = new RegExp(
  String.raw`^(?:paid|pay|pays|settled|cleared)(?:\s+(?:it|them|that|this))?\s+(?:in\s+full|fully|completely|everything|(?:the\s+)?(?:(?:full|entire|whole)\s+)?(?:balance|rest|remainder|outstanding(?:\s+balance)?|remaining\s+balance))(?:\s+(?:cash|transfer|pos|already|${PAYMENT_WHEN}|(?:on|last|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY}|(?:in|by|via|through|with|using)\s+${PAYMENT_CHANNEL}))*${PAYMENT_CLOSING}[\s,.;!:-]*$`,
  'iu',
);

function headSubject(rawBefore: string, held: HeldRecord | null, verb: string): boolean {
  const before = expandContractedAuxiliary(rawBefore);
  const words = before.trim().split(/\s+/u);
  /* "Then" is no subject: the one before it is ("Ada then bought"; CodeRabbit on #449 at 77c1e6d). */
  while (words.length > 1 && SUBJECT_FILLER.test(words.at(-1) ?? '')) words.pop();
  /* A progressive auxiliary before a gerund is no subject: the one before it is ("I am buying",
   * "we were buying", "Musa was buying"; Codex on #449 at e4b2832). Without the gerund "was" stays
   * a connector ("it was paid"). */
  /* A stance adverb ("Ada actually paid", "Ada is actually paying") is no subject either: the one
   * before it is checked, so a named party is never accepted through it (independent review of #449
   * at 9cc1112). Alone after an opener ("No, actually bought") the opener ends the head as before. */
  const popFillers = (): void => {
    while (
      words.length > 1 &&
      (SUBJECT_FILLER.test(words.at(-1) ?? '') ||
        STANCE_ADVERB.test(words.at(-1) ?? '') ||
        (/ing$/iu.test(verb) && PROGRESSIVE_AUXILIARY.test(words.at(-1) ?? '')))
    )
      words.pop();
  };
  popFillers();
  /* A subject labelled with a dash ("Ada - paid 50k not 40k") is checked like a colon label (Codex
   * on #449 at 6cd8353). */
  if (words.length > 1 && /^[-\u2013\u2014]+$/u.test(words.at(-1) ?? '')) {
    words.pop();
    if (figureBeforeVerb(words)) return true;
    /* The merchant receiving, labelled ("We - collected 50k not 40k"), is the record's own receipt,
     * as unlabelled (Codex on #449 at 174f3f9). */
    if (MERCHANT_RECEIVES.test(verb) && MERCHANT_SUBJECT.test(words.at(-1) ?? '')) return true;
    return !MERCHANT_RECEIVES.test(verb) && isParty(payerSpan(before).words, held?.party);
  }
  /* The held goods as the subject of their own verb, after nothing but an opener ("No, the caps sold
   * were 4 not 3"; Codex on #449 at 0199d2a): a passive restatement of the waiting record, never
   * another party. Other goods ("the bags sold were 4") stay a record of their own. */
  if (held?.ownVerb?.test(verb) && heldGoodsSubject(words, held.names)) return true;
  /* The payment's amount as the subject of its own passive receipt, after nothing but an opener ("No,
   * the amount received was 50k not 40k"; Codex on #449 at cc2a06d): the record's own figure, never
   * another receiver. A party before it ("the amount Tunde received") is still read as a party. */
  if (/^(?:received|collected)$/iu.test(verb) && amountSubject(words)) return true;
  const last = words.at(-1) ?? '';
  const token = last.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  /* A payer given as a label ("Ada: paid 50k not 40k") is checked like any named payer (Codex on
   * #449 at 919da72). */
  /* Only the merchant receives, labelled or not ("Bola: received 50k not 40k" is Bola's receipt,
   * never the sale's payment; Codex on #449 at 9c01621). */
  if (token !== '' && /:$/u.test(last)) {
    /* "I: received 50k not 40k" is the merchant's own receipt (Codex on #449 at 174f3f9). */
    if (MERCHANT_RECEIVES.test(verb) && /^(?:i|we)$/u.test(token)) return true;
    return !MERCHANT_RECEIVES.test(verb) && isParty(payerSpan(before).words, held?.party);
  }
  /* A numbered payer ("Customer 3 paid 50k not 40k") is a payer of their own (Codex on #449 at
   * e6eb961). */
  if (
    /^\d+$/u.test(token) &&
    /^(?:customer|client|buyer)$/iu.test((words.at(-2) ?? '').replace(/[^\p{L}]/gu, ''))
  )
    return false;
  /* "A different customer paid 50k not 40k" is not the held customer's head (Codex on #449 at
   * 30952eb). */
  if (otherCustomer(words)) return false;
  /* A subject labelled with a comma ("She, received 50k not 40k", "Ada, paid 50k not 40k", "I,
   * paid 50k not 40k") is resolved as it is without the comma: its payer and its direction are
   * checked (Codex on #449 at b9003e0, 5fba889 and 9ffd652). */
  const commaLabel = token !== '' && /,$/u.test(last) && !/[^\p{L}\p{N}],$/u.test(last);
  /* A payer named with a digit ("Shop 3 paid 50k not 40k") is a payer of their own (Codex on #449 at
   * db2bc8a). */
  if (token === '' || (!commaLabel && /[^\p{L}\p{N}]$/u.test(last)) || figureBeforeVerb(words))
    return true;
  /* Only the merchant receives, whatever the held customer's name holds ("Shop 3 received 50k not
   * 40k"; Codex on #449 at ce02569). */
  if (/\d/u.test(token))
    return !MERCHANT_RECEIVES.test(verb) && isParty(payerSpan(before).words, held?.party);
  /* Only the merchant receives or collects ("Bola received 60k not 50k" is not the sale's payment;
   * Codex on #449 at f61e3b6). */
  if (MERCHANT_RECEIVES.test(verb)) return HEAD_CONNECTOR.test(token) || /^(?:i|we)$/iu.test(token);
  /* Money the merchant pays out is never the payment a sale or an order receives ("I paid her 50k not
   * 40k"; Codex on #449 at a5a2c98). */
  /* Settling is paying, so "I settled 50k not 40k" beside a sale is the merchant paying out too
   * (Codex on #449 at d951051). */
  if (
    (PAYMENT_VERB.test(verb) || SETTLES.test(verb)) &&
    held?.paymentVerb === PAYMENT_VERB &&
    /^(?:i|we)$/iu.test(token)
  )
    return false;
  /* Beside a record that pays money out, the customer's payment is money coming in (independent
   * review of #449 at 5f51a5f). */
  if (
    (PAYMENT_VERB.test(verb) || SETTLES.test(verb)) &&
    held?.paymentVerb === MONEY_OUT &&
    /^(?:she|he|they|customer|you)$/iu.test(token)
  )
    return false;
  if (HEAD_SUBJECT.test(token) || HEAD_CONNECTOR.test(token)) return true;
  /* The subject as read once the fillers, stance adverbs and auxiliaries before the verb are set
   * aside ("Bola actually paid"; independent review of #449 at 9cc1112). */
  return isParty(payerSpan(words.join(' ')).words, held?.party);
}
const HEAD_SUBJECT = /^(?:i|we|she|he|they|customer)$/iu;
/** Whether the head's words are "amount" (or "money", "sum", "total"), perhaps after an article,
 * with nothing before them but an opener or connector, and no punctuation inside (see
 * `headSubject`). */
function amountSubject(words: readonly string[]): boolean {
  if (words.slice(1).some((word) => /[^\p{L}\p{N}]/u.test(word))) return false;
  const tokens = words.map((word) => word.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase());
  if (!/^(?:amount|money|sum|total)$/u.test(tokens.at(-1) ?? '')) return false;
  const rest = tokens.slice(0, -1);
  if (/^(?:the|my|our)$/u.test(rest.at(-1) ?? '')) rest.pop();
  return rest.length === 0 || (rest.length === 1 && HEAD_CONNECTOR.test(rest[0]!));
}
/** Whether the head's words are one of the held item names, perhaps after an article, with nothing
 * before them but an opener or connector (see `headSubject`). */
function heldGoodsSubject(
  words: readonly string[],
  names: readonly (readonly string[])[],
): boolean {
  const tokens = words.map((word) => word.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase());
  /* Punctuation inside the subject ("No, the, caps") is not a plain subject. */
  if (words.slice(1).some((word, i) => /[^\p{L}\p{N}]/u.test(word) && i < words.length - 2))
    return false;
  const subjectAlone = (rest: string[]): boolean => {
    if (/^(?:the|my|our|those|these)$/u.test(rest.at(-1) ?? '')) rest.pop();
    return rest.length === 0 || (rest.length === 1 && HEAD_CONNECTOR.test(rest[0]!));
  };
  /* The field the correction names, the draft's quantity ("No, the quantity sold was 4 not 3"; Codex
   * on #449 at f6131e7). */
  if (
    names.length > 0 &&
    QUANTITY_LABEL.test(tokens.at(-1) ?? '') &&
    subjectAlone(tokens.slice(0, -1))
  )
    return true;
  for (const name of names) {
    if (name.length === 0 || name.length >= tokens.length + 1) continue;
    const tail = tokens.slice(tokens.length - name.length);
    if (!tail.every((token, i) => token === name[i])) continue;
    const rest = tokens.slice(0, tokens.length - name.length);
    /* The held goods counted ("the number of caps sold"; Codex on #449 at f6131e7). */
    if (rest.at(-1) === 'of' && QUANTITY_LABEL.test(rest.at(-2) ?? '')) rest.splice(-2);
    if (subjectAlone(rest)) return true;
  }
  return false;
}
/* A label for a record's quantity (see `heldGoodsSubject`). */
const QUANTITY_LABEL = /^(?:quantity|qty|number|count)$/u;
/* The auxiliaries of a progressive head ("I am buying"; see `headSubject`). */
/* Words that only mark the speaker's stance (see `headSubject`). */
const STANCE_ADVERB = /^(?:actually|really|indeed)$/iu;
/* A stance adverb, then any auxiliaries, then a payment or settling verb (see `carriesAnotherRecord`). */
const STANCE_BEFORE_PAYMENT =
  /(?<![\p{L}\p{N}])(?:actually|really|indeed)[^\S\n]+(?=(?:(?:has|have|had|already|just|only|did|fully|now)[^\S\n]+)*(?:paid|pay|pays|paying|transferred|transfer|transfers|transferring|sent|send|sends|sending|received|receive|receives|receiving|collected|collect|collects|collecting|settled|settle|settles|settling|cleared|clear|clears|clearing)(?![\p{L}\p{N}]))/giu;
const PROGRESSIVE_AUXILIARY = /^(?:am|is|are|was|were|be|been)$/iu;
/* The merchant as a subject, with any punctuation around it. */
const MERCHANT_SUBJECT = /^[^\p{L}\p{N}]*(?:i|we)[^\p{L}\p{N}]*$/iu;
const HEAD_CONNECTOR =
  /^(?:and|then|so|ok|okay|yes|yeah|well|no+|nope|nah|sorry|correction|oh|actually|it|was)$/iu;

/* Number words, "one" and "a" only before a scale ("one thousand", "a hundred"): "the one I sold"
 * and "a bag" state no amount. "Half" alone is a share, not an amount ("paid half now"). */
const NUMBER_WORD = String.raw`(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|half)`;
const WRITTEN_AMOUNT = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(?:one|a)[^\S\n]+(?=(?:hundred|thousand|million)(?![\p{L}\p{N}])))?${NUMBER_WORD}(?:(?:[^\S\n]+|-)(?:and[^\S\n]+)?(?:one|${NUMBER_WORD}))*(?![\p{L}\p{N}])`,
  'giu',
);

/* "A dozen", "one dozen" or "half a dozen" (see `writtenAmountsAsFigures`). */
const DOZEN_COUNT = /(?<![\p{L}\p{N}])(?:half[^\S\n]+a|an?|one)[^\S\n]+dozen(?![\p{L}\p{N}])/giu;

/** The text with each amount written in words read as a figure ("spent six thousand naira on
 * diesel"; Codex on #449 at 9c01621): voice transcripts carry them (`voice-2` in the AI eval set).
 * The figure stands for an amount only, never its value, so it is never one of the draft's own
 * figures and a record carrying it is counted (failing closed: asked about once). */
/* The held customer's own name is never an amount, even in number words ("Four Seasons paid 50k";
 * Codex on #449 at ff81774). */
function writtenAmountsAsFigures(
  text: string,
  parties: readonly (readonly string[])[] | null | undefined = null,
  /* The waiting record's own words: a product named in number words ("Seven Up") is no amount
   * (Codex on #449 at 2702c24). */
  heldWords: ReadonlySet<string> | null | undefined = null,
  heldNames: readonly (readonly string[])[] = [],
): string {
  /* "One" right after a record verb counts that record's goods ("Bola ordered one cap"; Codex on #449
   * at 7440a8c); elsewhere ("the one I sold") it is no figure. */
  /* A count of dozens is one count ("a dozen caps" is 12 caps, "half a dozen" 6; Codex on #449 at
   * e4b2832): its article is no quantity of one of its own. */
  text = text.replace(DOZEN_COUNT, (count: string) =>
    /^half/iu.test(count) ? '6' : /^(?:a|an|one)(?![\p{L}\p{N}])/iu.test(count) ? '12' : count,
  );
  text = text.replace(ONE_AFTER_VERB, (_one, verb: string, gap: string) => `${verb}${gap}1`);
  /* "Half" right after a verb that moves goods counts that record's goods ("Sold half a bag of rice
   * to Ada"; Codex on #449 at 4584dfe); elsewhere ("paid half now") it is a share. It counts 0.5, with
   * its "a" (Codex on #449 at acc5f96: as 1 it never matched a half-bag draft). */
  text = text.replace(
    HALF_AFTER_GOODS_VERB,
    (_half, verb: string, gap: string) => `${verb}${gap}0.5`,
  );
  /* So does "a" or "an" after a verb that moves goods ("Bola ordered a cap"; Codex on #449 at
   * 69253bc), its gerund too ("finished buying a cap"; Codex on #449 at 2702c24). */
  text = text.replace(A_AFTER_GOODS_VERB, (_a, verb: string, gap: string) => `${verb}${gap}1`);
  /* The same quantities after a recipient between the verb and the goods ("Sold Ada one cap", "Sold
   * Ada a cap", "Sold Ada half a bag of rice"; Codex on #449 at 15e569d). */
  text = text.replace(
    QUANTITY_AFTER_RECIPIENT,
    (_q, verb: string, gap: string, quantity: string) =>
      `${verb}${gap}${/^half/iu.test(quantity) ? '0.5' : '1'}`,
  );
  /* The held names' places, read after the replacements above shift the text (Codex on #449 at
   * cab6849: "half a" read as 0.5 moved a later "Two Sisters" out of its range). */
  const names: [number, number][] = [];
  for (const words of parties ?? []) {
    const name = words.map((w) => w.replace(/[^\p{L}\p{N}_]/gu, '')).filter((w) => w !== '');
    if (name.length === 0) continue;
    const at = new RegExp(
      String.raw`(?<![\p{L}\p{N}])${name.join(String.raw`\s+`)}(?![\p{L}\p{N}])`,
      'giu',
    );
    for (const m of text.matchAll(at)) names.push([m.index, m.index + m[0].length]);
  }
  /* The figure is the words' own value, so a quantity spelt out reads as the digits would ("sold
   * three caps at 50k not 40k" restates the draft's 3 caps; Codex on #449 at 7bdfd2d, 166a825 and
   * aafb685). Words with no single value stay a figure that is no draft's (failing closed). */
  return text.replace(WRITTEN_AMOUNT, (words, at: number) =>
    NOT_AN_AMOUNT.test(text.slice(at + words.length)) ||
    /^half$/iu.test(words) ||
    names.some(([from, to]) => at < to && at + words.length > from) ||
    (!!heldWords &&
      (words.toLowerCase().match(/\p{L}+/gu) ?? []).every((w) => heldWords.has(w)) &&
      !/^(?:one|a|and)$/iu.test(words) &&
      inHeldName(text, at, at + words.length, heldNames))
      ? words
      : String(writtenValue(words) ?? 1),
  );
}
const SMALL_NUMBERS: Readonly<Record<string, number>> = {
  a: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};
/** The value of an amount in words ("three" 3, "fifty thousand" 50000, "two hundred and five"
 * 205), or null when the words hold no single value ("half", "five six"). */
function writtenValue(words: string): number | null {
  let total = 0;
  let group = 0;
  let last: 'small' | 'hundred' | 'scale' | null = null;
  for (const word of words.toLowerCase().split(/[\s-]+/u)) {
    if (word === 'and') continue;
    const small = SMALL_NUMBERS[word];
    if (small !== undefined) {
      /* "twenty five" adds; "five six" is no one number. */
      if (last === 'small' && !(group % 100 >= 20 && group % 10 === 0 && small < 10)) return null;
      group += small;
      last = 'small';
    } else if (word === 'hundred') {
      if (last === 'hundred') return null;
      group = (group === 0 ? 1 : group) * 100;
      last = 'hundred';
    } else if (word === 'thousand' || word === 'million') {
      total += (group === 0 ? 1 : group) * (word === 'thousand' ? 1_000 : 1_000_000);
      group = 0;
      last = 'scale';
    } else return null;
  }
  const value = total + group;
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}
/* The number words sit inside one held product's whole name, which has a word that is no number
 * word ("Seven Up"). "Ordered seven caps" beside a held "Seven Up" counts caps (Codex on #449 at
 * 4584dfe), and so it does when the draft also holds caps: the words of different items never
 * make a name (Codex on #449 at bca8aaa). */
function inHeldName(
  text: string,
  from: number,
  to: number,
  heldNames: readonly (readonly string[])[],
): boolean {
  const numberWord = new RegExp(`^${NUMBER_WORD}$`, 'iu');
  return heldNames.some((name) => {
    if (name.every((w) => numberWord.test(w))) return false;
    const whole = new RegExp(
      String.raw`(?<![\p{L}\p{N}])${name.join(String.raw`(?:[^\S\n]+|-)`)}(?![\p{L}\p{N}])`,
      'giu',
    );
    for (const m of text.matchAll(whole)) {
      if (m.index <= from && m.index + m[0].length >= to) return true;
    }
    return false;
  });
}
/* "One" after a record verb counts that record's goods ("Sold one cap"), "one more" included ("Sold
 * one more cap to Ada" is a sale of its own, as "Sold a cap to Ada" is; Codex on #449 at 923c7fa). */
const ONE_AFTER_VERB = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(${RECORD_VERBS})((?:[^\S\n]+(?:just|only))?[^\S\n]+)one(?=[^\S\n]+\p{L})(?![^\S\n]+(?:of|another|other|each|days?|weeks?|months?|years?|hours?|minutes?|mins?|times?)(?![\p{L}\p{N}]))`,
  'giu',
);
const HALF_AFTER_GOODS_VERB =
  /(?<![\p{L}\p{N}])(sold|sell|sells|selling|bought|buy|buys|buying|purchased|purchase|purchases|purchasing|supplied|supply|supplies|collected|collect|collects|collecting|ordered|order|orders)((?:[^\S\n]+(?:just|only))?[^\S\n]+)half(?:[^\S\n]+an?(?![\p{L}\p{N}]))?(?=[^\S\n]+\p{L})/giu;
/* A stock movement counts its goods the same way ("Remove a cap from stock"; Codex on #449 at
 * b9003e0), after every stock verb the gate reads ("Took a cap from stock"; Codex on #449 at
 * 07ee47d). */
/* Never an article that only qualifies a count stated after it ("bought a full 12 caps"; Codex on #449
 * at 835e017). */
const A_AFTER_GOODS_VERB =
  /(?<![\p{L}\p{N}])(sold|sell|sells|selling|bought|buy|buys|buying|purchased|purchase|purchases|purchasing|supplied|supply|supplies|collected|collect|collects|collecting|ordered|order|orders|added|add|adds|removed|remove|removes|restocked|restock|restocks|took|take|takes|used|use|uses)((?:[^\S\n]+(?:just|only))?[^\S\n]+)an?(?=[^\S\n]+\p{L})(?![^\S\n]+(?:discount|few|lot|bit|deposit|while|moment|look|break)(?![\p{L}\p{N}]))(?![^\S\n]+(?:full|total|whole|complete)[^\S\n]+\d)/giu;
/* A verb that hands goods to someone, a recipient of one to three words (Codex on #449 at 89347bd), then "one", "half", "a" or
 * "an" before the goods. */
const QUANTITY_AFTER_RECIPIENT =
  /(?<![\p{L}\p{N}])(sold|sell|sells|selling|supplied|supply|supplies|ordered|order|orders)([^\S\n]+(?!(?:a|an|one|half|the|it|this|that|some|more|another|just|only|to|for|at|of|and|then|me|us|by|on|in|with)(?![\p{L}\p{N}]))\p{L}+(?:[^\S\n]+(?!(?:a|an|one|half|just|only)(?![\p{L}\p{N}]))\p{L}+){0,2}(?:[^\S\n]+(?:just|only))?[^\S\n]+)(one|half(?:[^\S\n]+an?(?![\p{L}\p{N}]))?|an?)(?=[^\S\n]+\p{L})(?![^\S\n]+(?:of|more|another|other|each|discount|few|lot|bit|deposit|while|moment|look|break)(?![\p{L}\p{N}]))(?![^\S\n]+(?:full|total|whole|complete)[^\S\n]+\d)/giu;
/* A time, a count of parts or "ago" after number words: no amount ("paid two days ago", "in two
 * parts", "with two transfers"; independent review of #449 at a5eaadb). */
const NOT_AN_AMOUNT =
  /^[^\S\n]+(?:(?:days?|weeks?|months?|years?|hours?|minutes?|mins?|times?|parts?|instal{1,2}ments?|payments?|transfers?|ago)(?![\p{L}\p{N}])|(?:of\s+them))/iu;

/* Words that end a corrected name: what follows it, never part of it. */
const NAME_STOP =
  /^(?:not|and|but|so|then|she|he|they|i|we|her|him|it|paid|pays|pay|is|was|for|to|from|with|by|at|on|in|of|the|a|an|cash|transfer|today|yesterday|now|please|pls|abeg|o|oh|sorry)$/u;
/* Words that introduce a corrected name, never part of it. */
const CORRECTED_NAME_LEAD =
  /^(?:no|nope|sorry|oh|ok|okay|it|its|that|was|is|customer|buyer|client|name|payer|should|be|the)$/u;
/** Whether a word before a corrected name's last three words may still be part of it: never a word
 * that introduces, joins or ends a name, a record verb, or the draft's own item. */
function nameWordBefore(word: string, held: HeldRecord['words']): boolean {
  return !word
    .match(/\p{L}+/gu)!
    .some(
      (part) =>
        CORRECTED_NAME_LEAD.test(part) ||
        NAME_JOINER.test(part) ||
        NAME_STOP.test(part) ||
        RECORD_VERB_WORD.test(part) ||
        itemWordHeld(part, held),
    );
}

/** The waiting draft with the customer this message corrects it to added to its parties ("it was
 * Ada not Bola", "change customer to Ada", "customer is Ada"), so the corrected customer paying is
 * the record's own payment, as "she" is (Codex on #449 at 9ffd652). "X not Y" counts only when Y is
 * the held customer; anyone else paying stays another record. */
function withCorrectedCustomer(text: string, record: HeldRecord): HeldRecord {
  /* An anonymous draft takes a customer assigned outright ("customer is Ada"; Codex on #449 at
   * aafb685); "X not Y" needs a held Y, so it matches nothing then. */
  const heldNames = new Set(record.party.map((name) => name.join(' ')));
  const corrected: string[][] = [];
  /* The corrected name whole, of up to eight words as "customer is" reads it ("it was Ada Ige not
   * Bola"; Codex on #449 at 92811e4; "it was Ada Ngozi Ige Okafor not Bola"; Codex on #449 at
   * 2dba92a), without the words that introduce it. The words after "not" are only looked at, never
   * consumed, so an earlier "not" cannot swallow a later "not Bola" ("it was not Musa it was Ada not
   * Bola"; independent review of #449 at 64f9fba). */
  for (const m of text.matchAll(
    /(?<![\p{L}\p{N}'’-])(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,9})[^\S\n]*,?[^\S\n]+(?:not|instead[^\S\n]+of|rather[^\S\n]+than)[^\S\n]+(?=(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,9})(?![\p{L}\p{N}]))/giu,
  )) {
    /* The held name whole, of up to ten words ("Ada not Bola Ade Ige"; Codex on #449 at 89347bd;
     * "Ada not Bola Ade Ige Okafor"; Codex on #449 at d386adb), a hyphen or an apostrophe part of
     * it ("Ada not O'Neil"; Codex on #449 at a68bd8b). */
    if (heldNamePrefix(m[2]!, heldNames) === null) continue;
    /* Read as held and payer names are, a hyphen or an apostrophe parting words ("Ada-Marie",
     * "O’Neil"; Codex on #449 at c5f075f). */
    const words = m[1]!.toLowerCase().split(/[^\S\n]+/u);
    /* The last three words are read as before; a word before them belongs to the name only back to
     * the nearest word that is no part of one ("yesterday I sold caps to Ada not Bola" keeps "caps
     * to Ada", as the three-word read did). */
    let start = Math.max(0, words.length - 3);
    while (start > 0 && nameWordBefore(words[start - 1]!, record.words)) start -= 1;
    const name = words.slice(start).flatMap((word) => word.match(/\p{L}+/gu) ?? []);
    while (
      name.length > 0 &&
      (CORRECTED_NAME_LEAD.test(name[0]!) ||
        NAME_JOINER.test(name[0]!) ||
        RECORD_VERB_WORD.test(name[0]!) ||
        itemWordHeld(name[0]!, record.words))
    )
      name.shift();
    if (name.length > 0) corrected.push(name);
  }
  for (const m of text.matchAll(
    /(?<![\p{L}\p{N}])(?:(?:change|changed|switch|make)[^\S\n]+(?:the[^\S\n]+|it[^\S\n]+)?(?:customer|buyer|client|name|payer)?[^\S\n]*to|(?:customer|buyer|client|payer)[^\S\n]+(?:should[^\S\n]+be|is|was))[^\S\n]+(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,7})(?![\p{L}\p{N}])/giu,
  )) {
    /* The corrected name whole, as for "X not Y" ("customer is Ada Ige"; Codex on #449 at
     * 15e569d), up to the first word that is no part of a name. */
    const name: string[] = [];
    for (const part of m[1]!.toLowerCase().split(/\s+/u)) {
      if (name.length > 0 && (NAME_STOP.test(part) || RECORD_VERB_WORD.test(part))) break;
      name.push(...(part.match(/\p{L}+/gu) ?? []));
    }
    corrected.push(name);
  }
  const fresh = corrected.filter(
    (name) =>
      !/^(?:it|her|him|them|me|us|the|a|an|my|our|not|no|yes|be)$/u.test(name[0]!) &&
      !RECORD_VERB_WORD.test(name[0]!),
  );
  if (fresh.length === 0) return record;
  return { ...record, party: [...record.party, ...fresh], heldParty: record.party };
}

/** The longest run of the first one to ten words of `spoken` that is a held customer name, with
 * where it ends in `spoken`, or null. */
function heldNamePrefix(
  spoken: string,
  heldNames: ReadonlySet<string>,
): { name: string; end: number } | null {
  /* Up to ten words, longest first: a held name of four or more words is matched whole, never cut
   * short (Codex on #449 at d386adb). */
  const words = [...spoken.matchAll(/\p{L}+/gu)].slice(0, 10);
  for (let k = words.length; k > 0; k -= 1) {
    const name = words
      .slice(0, k)
      .map((w) => w[0].toLowerCase())
      .join(' ');
    if (heldNames.has(name)) return { name, end: words[k - 1]!.index + words[k - 1]![0].length };
  }
  return null;
}

/* What follows a payment verb to deny that anything was paid, as the whole rest of its clause ("Bola
 * paid nothing", "Bola paid no money yet"; Codex on #449 at 82c71f9), perhaps with when as the end of
 * the message ("Bola paid nothing yesterday"; Codex on #449 at 5ac1f9e; anything after it is read as
 * before, independent review of #449 at 352ba39). Anything else after it ("paid
 * nothing yesterday but paid 20k today"), or any payment verb later in the message ("Bola paid nothing.
 * She paid 20k"; independent review of #449 at 06eb7ae), leaves it read as a payment. An explanation
 * after a comma that states no figure and no payment, purchase or order stays part of the denial
 * ("Bola paid nothing, she only asked for the price"; Codex on #449 at acc5f96). */
const DENIED_PAYMENT = String.raw`(?![^\S\n]+(?:nothing|no[^\S\n]+(?:money|kobo|naira|cash|payment))(?:(?:[^\S\n]+(?:yet|at[^\S\n]+all|${PAYMENT_WHEN}|(?:on|last|this)[^\S\n]+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))){1,2}[^\S\n]*[.!]?[^\S\n]*$|(?:[^\S\n]+(?:yet|at[^\S\n]+all))?[^\S\n]*(?:$|[.!?;\n](?![\s\S]*(?<![\p{L}\p{N}])(?:paid|pays|pay|paying|sent|send|sends|transferred|transfers|settled|settles|cleared|clears|deposited)(?![\p{L}\p{N}]))|,(?![\s\S]*(?:\d|(?<![\p{L}\p{N}])(?:paid|pays|pay|paying|sent|send|sends|transferred|transfers|settled|settles|cleared|clears|deposited|bought|buys|buy|buying|purchased|ordered|orders|order|took|takes|collected|sold|owes|owed|owing|gave|give|gives|giving|handed|hands)(?![\p{L}\p{N}]))))))`;

/** A held name's words as a pattern, parted by space, a hyphen or an apostrophe, as the held names
 * are read ("O'Neil" and "O’Neil" are held as "o neil"; Codex on #449 at a68bd8b). The words are
 * letters, digits and underscores only, so they need no escaping. */
function heldNameSource(name: string): string {
  return name.split(' ').join(String.raw`(?:[^\S\n]+|[-'’])`);
}

/** Whether the customer a message corrects away from pays after that correction ("No, it was Ada not
 * Bola. Bola paid 40k cash", "customer is Ada. Bola paid 40k"; CodeRabbit on #449 at 92811e4): the
 * corrected sale is Ada's, so Bola's payment is not its own and is asked about. The held name still
 * recognises the correction itself. */
function replacedCustomerPays(text: string, record: HeldRecord): boolean {
  const party = record.heldParty ?? record.party;
  if (party.length === 0) return false;
  const heldNames = new Set(party.map((name) => name.join(' ')));
  const replaced: { name: string; from: number }[] = [];
  for (const m of text.matchAll(
    /(?<![\p{L}\p{N}])(?:not|instead[^\S\n]+of|rather[^\S\n]+than)[^\S\n]+(?=(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,9})(?![\p{L}\p{N}]))/giu,
  )) {
    /* A hyphen or an apostrophe is part of the replaced name, as in `withCorrectedCustomer` ("not
     * O'Neil"; Codex on #449 at a68bd8b). The name is looked ahead at, never consumed, so every
     * "not" is read (independent review of #449 at 64f9fba). */
    const held = heldNamePrefix(m[1]!, heldNames);
    if (held === null) continue;
    /* Read on from the end of the held name, not of the words captured after it. Every held name
     * is the replaced customer's, so any of them paying is ("not Ada-Marie. Ada paid 30k" beside
     * Ada-Marie, also held as Ada; independent review of #449 at 79ccce3), as for "customer is". */
    const groupStart = m.index + m[0].length;
    for (const name of heldNames) replaced.push({ name, from: groupStart + held.end });
  }
  for (const m of text.matchAll(
    /(?<![\p{L}\p{N}])(?:(?:change|changed|switch|make)[^\S\n]+(?:the[^\S\n]+|it[^\S\n]+)?(?:customer|buyer|client|name|payer)?[^\S\n]*to|(?:customer|buyer|client|payer)[^\S\n]+(?:should[^\S\n]+be|is|was))[^\S\n]+(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,2})(?![\p{L}\p{N}])/giu,
  )) {
    /* The corrected name whole ("customer is Bola Ige" beside Bola Ade is another customer; Codex on
     * #449 at 174f3f9), up to the first word that is no part of a name, read as
     * `withCorrectedCustomer` reads it: a hyphen or an apostrophe parts words ("Bola-Marie" is not
     * Bola Ade; Codex on #449 at a372066). */
    const corrected: string[] = [];
    for (const w of m[1]!.toLowerCase().split(/\s+/u)) {
      if (corrected.length > 0 && (NAME_STOP.test(w) || RECORD_VERB_WORD.test(w))) break;
      corrected.push(...(w.match(/\p{L}+/gu) ?? []));
    }
    if (/^(?:it|her|him|them|me|us|the|a|an|my|our|not|no|yes|be)$/u.test(corrected[0]!)) continue;
    /* The held customer named again, more or less fully ("customer is Bola" beside Bola Ade, or
     * "customer is Bola Ade" beside Bola), is no replacement. */
    const sameCustomer = party.some((name) => {
      const n = Math.min(name.length, corrected.length);
      return name.slice(0, n).join(' ') === corrected.slice(0, n).join(' ');
    });
    if (sameCustomer) continue;
    for (const name of heldNames) replaced.push({ name, from: m.index + m[0].length });
  }
  /* The merchant receiving from that customer is the same payment ("it was Ada not Bola. I received
   * the balance from Bola"; Codex on #449 at 3c6a6a6). */
  /* A denied receipt explains the correction and is no payment ("I received nothing from Bola", "I
   * have not received any payment from Bola"; Codex on #449 at f550fa0), as `DENIED_PAYMENT` reads
   * "Bola paid nothing". */
  const fromReplaced = ({ name, from }: { name: string; from: number }): boolean => {
    const rest = text.slice(from);
    const receipt = new RegExp(
      String.raw`(?<![\p{L}\p{N}])(?:received|receive|receives|receiving|collected|collect|collects|collecting|got|get)(?![\p{L}\p{N}])([^.;!?\n]{0,60}?)(?<![\p{L}\p{N}])from[^\S\n]+${heldNameSource(name)}(?![\p{L}\p{N}])`,
      'giu',
    );
    for (const m of rest.matchAll(receipt)) {
      const what = m[1]!.trim();
      const before = rest
        .slice(0, m.index)
        .split(/[.;!?\n,]/u)
        .at(-1)!;
      const negated = NEGATED_BEFORE.test(before) && RECEIPT_OBJECT_DENIABLE.test(what);
      const nothing = RECEIPT_NOTHING.test(what);
      if (!negated && !nothing) return true;
    }
    return false;
  };
  if (replaced.some(fromReplaced)) return true;
  /* So is a discount given to that customer ("it was Ada not Bola. I gave Bola 4k discount"; Codex
   * on #449 at c311a6d). */
  /* A denied discount explains the correction and gives nothing ("I never gave Bola a discount", "I
   * did not give Bola any discount", "I gave Bola no discount"; Codex on #449 at e9119bf), read as a
   * denied receipt is: the rest of its clause names nothing given, and any other giving to that
   * customer is still read. */
  const discountToReplaced = ({ name, from }: { name: string; from: number }): boolean => {
    const rest = text.slice(from);
    const give = new RegExp(
      String.raw`(?<![\p{L}\p{N}])(?:gave|give|gives|giving)[^\S\n]+${heldNameSource(name)}(?![\p{L}\p{N}])([^.;!?\n,]*)`,
      'giu',
    );
    for (const m of rest.matchAll(give)) {
      const what = m[1]!.trim();
      const before = rest
        .slice(0, m.index)
        .split(/[.;!?\n,]/u)
        .at(-1)!;
      const negated = NEGATED_BEFORE.test(before) && DISCOUNT_DENIABLE.test(what);
      if (!negated && !DISCOUNT_NOTHING.test(what)) return true;
      /* A denial explains only while nothing after it moves money: "I gave Bola nothing, she paid me
       * 2k" is still a payment (independent review of #449 at 9e0dfa0). */
      if (MONEY_MOVES.test(rest.slice(m.index + m[0].length))) return true;
    }
    return false;
  };
  if (replaced.some(discountToReplaced)) return true;
  /* The replaced customer paying in the progressive ("not Bola. Bola was paying 40k"), and a
   * customer replaced with "instead of" or "rather than", read as with "not" and "paid", since
   * `paysForStatedRecord` now sets a progressive auxiliary aside (independent review of #449 at
   * 49713ef). */
  return replaced.some(({ name, from }) =>
    new RegExp(
      String.raw`(?<![\p{L}\p{N}])${heldNameSource(name)}[^\S\n]*[,:]?(?:[^\S\n]+(?:has|have|had|just|only|already|also|fully|completely|finally|is|are|was|were|am|be|been))*[^\S\n]+(?:paid|pays|pay|paying|sent|send|sends|transferred|transfers|settled|settles|cleared|clears|deposited)(?![\p{L}\p{N}])${DENIED_PAYMENT}`,
      'iu',
    ).test(text.slice(from)),
  );
}

/* A verb that moves money or goods, anywhere in the text. */
const MONEY_MOVES =
  /(?<![\p{L}\p{N}])(?:paid|pays|pay|paying|sent|send|sends|transferred|transfers|settled|settles|cleared|clears|deposited|gave|give|gives|giving|bought|sold|ordered|owes|owed|owe|refunded|returned)(?![\p{L}\p{N}])/iu;
/* A negation ending the words before a receipt or a gift ("I have not", "I never", "I didn't"). */
const NEGATED_BEFORE =
  /(?<![\p{L}\p{N}])(?:not|never|didn['’]?t|haven['’]?t|hasn['’]?t|hadn['’]?t|don['’]?t|doesn['’]?t)(?:[^\S\n]+(?:yet|even|been|ever))*[^\S\n]*$/iu;
/* What a negated gift to the replaced customer may name and still deny it: nothing more ("I didn't
 * give Bola"), or a discount ("a discount", "any discount at all"). */
const DISCOUNT_DENIABLE =
  /^(?:(?:a|any|the)[^\S\n]+)?(?:discount|reduction|rebate)?(?:[^\S\n]+(?:yet|at[^\S\n]+all))?$/iu;
/* What a gift to the replaced customer names when it gave nothing ("no discount", "nothing"). */
const DISCOUNT_NOTHING =
  /^(?:nothing|no[^\S\n]+(?:discount|reduction|rebate|money|cash))(?:[^\S\n]+(?:yet|at[^\S\n]+all))?$/iu;
/* What a receipt received when it received nothing ("nothing", "no money", "not a kobo"). */
const RECEIPT_NOTHING =
  /^(?:nothing|no[^\S\n]+(?:payment|money|cash|kobo|naira|transfer)|not[^\S\n]+(?:a[^\S\n]+)?(?:kobo|naira|penny|dime|thing))$/iu;
/* What a negated receipt may name and still deny it: nothing more ("I haven't received from Bola"),
 * anything, or any or the payment ("I have not received any payment from Bola"). */
const RECEIPT_OBJECT_DENIABLE =
  /^(?:|anything|(?:any|a|the|her|his|their|my|our)(?:[^\S\n]+(?:payment|money|cash|transfer|kobo|naira))?|payment|money)$/iu;
/* Words that name a figure of the waiting record, how or when it was paid, or nothing at all, and a
 * customer's title or possessive ("Mr Bola 60k", "Bola's 60k"; review of #449 at ca67800). A field
 * said to be unchanged names nothing either ("Price is still 50k"; Codex on #449 at 2d806c4). */
const NOT_ANOTHER_ITEM =
  /^(?:cash|transfer|bank|pos|card|opay|moniepoint|palmpay|kuda|discount|total|grand|subtotal|sum|figure|altogether|all|new|correct|actual|right|real|amount|price|cost|rate|unit|units|each|one|per|balance|remaining|outstanding|owing|owes|owe|left|paid|payment|deposit|it|its|was|is|the|a|an|now|today|yesterday|naira|still|same|unchanged|remains|remain|stays|stay|quantity|qty|make|should|be|sorry|no|yes|ok|okay|so|and|then|for|at|of|by|via|in|with|only|just|instead|change|changed|to|not|she|he|they|i|we|her|his|my|our|na|abeg|pls|please|o|oh|thank|thanks|you|sir|ma|madam|boss|s|mr|mrs|miss|ms|dr|chief|alhaji|alhaja|mama|papa|baba|aunty|auntie|uncle|oga|iya)$/iu;
/* One clause: an optional count, one to four words, an optional label mark, an amount, and at most
 * how it was paid. */
const VERBLESS_RECORD =
  /^[^\S\n]*(?:\d+[^\S\n]+)?(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,3})[^\S\n]*(?:[:\-\u2013][^\S\n]*)?(?:(?:for|at|@)[^\S\n]+)?(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*[^\S\n]*[km]?(?:[^\S\n]+(?:cash|transfer|pos|card|(?:by|via|in|through|with)[^\S\n]+(?:cash|transfer|bank[^\S\n]+transfer|pos|card)))?[^\S\n]*$/iu;
/* How a verbless record was paid, at its end ("by transfer", "via transfer", "transfer"). */
const PAYMENT_METHOD_SUFFIX =
  /(?<![\p{L}\p{N}])(?:(?:by|via|in|through|with)[^\S\n]+)?(?:cash|transfer|bank[^\S\n]+transfer|pos|card)[^\S\n]*$/iu;
/* How a verbless record was paid, at its start ("Using cash 6k diesel", "I am taking pos 40k for
 * rent"; independent review of #449 at 2672e71). */
const PAYMENT_METHOD_PREFIX =
  /^[^\S\n]*(?:(?:i[^\S\n]+am|i'm|i’m|we[^\S\n]+are|we're|we’re)[^\S\n]+)?(?:using|taking)[^\S\n,]+(?:bank[^\S\n]+transfer|cash|transfer|bank|pos|card)[^\S\n]*,?/iu;
/* A channel used to make a payment, before its payment verb ("is using transfer to pay", "used
 * cash to send"); the verb is kept. */
const PAYMENT_CHANNEL_TO =
  /(?<![\p{L}\p{N}])(?:(?:is|was|are|were|am|be)[^\S\n]+)?(?:using|used|use|uses|taking|took|take|takes)[^\S\n]+(?:bank[^\S\n]+transfer|cash|transfer|bank|pos|card)[^\S\n]+to[^\S\n]+(pay|send|transfer)(?![\p{L}\p{N}])/giu;
/* A delivery fee's own name, with nothing else ("delivery", "delivery fee", "shipping charge"). */
const DELIVERY_FIELD =
  /^(?:the\s+)?(?:delivery|shipping)(?:\s+(?:fee|fees|charge|charges|cost))?$/iu;
/* Words that join the parts of a name and name nothing themselves. */
const NAME_JOINER = /^(?:for|of|the|a|an|to|from|and|in|on|with|at|by|my|our|her|his|their)$/u;
/** Whether a clause after the correction is a verbless record of something else ("Lace 60k", "Lace:
 * 60k cash", "10 lace for 60k"; independent reviews of #449 at 676c5ef and 1bfa2d4): no word of it is
 * the draft's own item, description or customer (a qualifier on the held item, "Ankara fabric 60k",
 * is the draft's), and some word is neither a figure's name, a payment channel nor filler. */
function verblessOtherItem(rest: string, held: HeldRecord): boolean {
  /* "then" joins two verbless records as "and" does ("Diesel 40k then fuel 40k"; Codex on #449 at
   * 5650fa7). */
  const clauses = rest.split(/[.;!?\n]|,|(?<![\p{L}\p{N}])(?:and|plus|then)(?![\p{L}\p{N}])/iu);
  /* The draft holds one delivery fee: a second delivery clause ("Delivery 5k, shipping 3k") is
   * asked about (independent review of #449 at 71f7c7b). */
  const deliveryClauses = clauses.filter((clause) => {
    const m = VERBLESS_RECORD.exec(clause);
    return !!m && DELIVERY_FIELD.test(m[1]!.trim());
  }).length;
  return clauses.some((paidClause) => {
    if (ellipticalOtherRecord(paidClause, held)) return true;
    if (articleCountedOtherItem(paidClause, held)) return true;
    const clause = paidClause.replace(PAYMENT_METHOD_PREFIX, '');
    /* How it was paid is set aside first, so "40k for diesel by transfer" is read as "40k for
     * diesel" (Codex on #449 at 5650fa7). */
    const unpaid = clause.replace(PAYMENT_METHOD_SUFFIX, '');
    if (recordSegments(unpaid).length === 0 && countedOtherRecord(unpaid, held)) return true;
    const m = VERBLESS_RECORD.exec(clause);
    /* How it was paid is no verb of its own: "Diesel 40k by transfer" is as verbless as "Diesel 40k
     * cash" (Codex on #449 at 9adb29c). */
    if (!m || recordSegments(clause.replace(PAYMENT_METHOD_SUFFIX, '')).length > 0) return false;
    /* The draft's own delivery fee named again ("Delivery fee 5k" beside a sale that holds one). */
    if (held.holdsDeliveryFee && deliveryClauses === 1 && DELIVERY_FIELD.test(m[1]!.trim()))
      return false;
    /* The customer's whole name is set aside first: it never makes another item the draft's own
     * ("Bola wig 60k" beside Bola's caps; review of #449 at 9feb7ee). */
    let spoken = ` ${(m[1]!.toLowerCase().match(/\p{L}+/gu) ?? []).join(' ')} `;
    for (const name of held.party) {
      if (name.length > 0) spoken = spoken.split(` ${name.join(' ')} `).join(' ');
    }
    const words = spoken.trim() === '' ? [] : spoken.trim().split(' ');
    /* The item is what comes before a joining "for" or "of": "Diesel for generator 6k" names diesel,
     * not the draft's generator (CodeRabbit on #449 at 92811e4). */
    const joiner = words.findIndex((w, i) => i > 0 && /^(?:for|of)$/u.test(w));
    const head = joiner > 0 ? words.slice(0, joiner) : [];
    const item = head.some(
      (w) => !NAME_JOINER.test(w) && !NOT_ANOTHER_ITEM.test(w) && !UNIT_WORDS.has(w),
    )
      ? head
      : words;
    /* Only a content word of the draft's own names makes it the draft's: "for", "of", "the" join
     * other names too (final review of #449 at c763a51). Of a held name, only its goods count, not a
     * qualifier it shares with other goods: "Red shoes 40k" beside held red caps is another item
     * (Codex on #449 at 7c1e6f0), while "Ankara fabric 40k" beside held ankara names the draft's. */
    const goods = heldGoodsWords(held);
    const heldWord = (w: string): boolean => itemWordHeld(w, goods) || held.descriptionWords.has(w);
    if (item.some((w) => !NAME_JOINER.test(w) && heldWord(w))) {
      /* The held goods "for" or "to" someone other than the draft's customer (the customer's name
       * is set aside above) are another record ("Caps for Ada 40k", "Caps to Ada 40k" beside Bola's
       * caps), as `COUNTED_FOR` reads "3 caps for Ada" (Codex on #449 at 9adb29c and 5650fa7). */
      const recipientAt = words.findIndex((w, i) => i > 0 && /^(?:for|to)$/u.test(w));
      /* A pronoun or a customer word is the held customer, as `COUNTED_FOR` reads it (independent
       * review of #449 at e9065ff). */
      const forWord = (recipientAt > 0 ? words.slice(recipientAt + 1) : []).filter(
        (w) => !/^(?:him|them|customer|client|buyer)$/u.test(w),
      );
      return forWord.some(
        (w) =>
          !NAME_JOINER.test(w) && !NOT_ANOTHER_ITEM.test(w) && !UNIT_WORDS.has(w) && !heldWord(w),
      );
    }
    return words.some((w) => !NOT_ANOTHER_ITEM.test(w) && !UNIT_WORDS.has(w));
  });
}

/* Someone else, with "too", "also" or "as well", or after "same for" ("Ada too", "Same for Ada"). */
const ELLIPTICAL_MARKED =
  /^[^\S\n]*(?:(?:(?:the[^\S\n]+)?same|ditto)[^\S\n]+(?:for|to|with)[^\S\n]+)?(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,2}?)(?:[^\S\n]+(?:too|also|as[^\S\n]+well))?[^\S\n]*$/iu;
/** Whether a clause after the correction names someone else for the same again ("and Ada too",
 * "Same for Ada", "and Ada"; independent review of #449 at f3def6f): a name that is not the draft's
 * customer, item, a figure's label or filler. With no marker, only capitalised words count as a name,
 * so a stray lower-case word ("sorry", "abeg") is never read as one. */
function ellipticalOtherRecord(clause: string, held: HeldRecord): boolean {
  const m = ELLIPTICAL_MARKED.exec(clause);
  if (!m) return false;
  const marked =
    /(?:too|also|well)[^\S\n]*$|^[^\S\n]*(?:the[^\S\n]+)?(?:same|ditto)(?![\p{L}\p{N}])/iu.test(
      clause,
    );
  const spoken = m[1]!.split(/[^\S\n]+/u);
  if (!marked && !spoken.every((w) => /^\p{Lu}/u.test(w))) return false;
  const words = spoken.map((w) => w.toLowerCase());
  if (isParty(words, held.party)) return false;
  const goods = heldGoodsWords(held);
  return words.some(
    (w) =>
      !NAME_JOINER.test(w) &&
      !NOT_ANOTHER_ITEM.test(w) &&
      !UNIT_WORDS.has(w) &&
      !itemWordHeld(w, goods) &&
      !held.descriptionWords.has(w),
  );
}

/* One of something, or half of one, by its article and no figure ("a bag", "one bag", "another
 * bag", "half a bag"; Codex on #449 at f6131e7). "Half" with no article after it ("half now") is a
 * share of the payment and is not matched. */
const ARTICLE_COUNTED =
  /^[^\S\n]*(?:a|an|one|another|half[^\S\n]+an?)[^\S\n]+(\p{L}+(?:[-'’]\p{L}+)*(?:[^\S\n]+\p{L}+(?:[-'’]\p{L}+)*){0,3})[^\S\n]*$/iu;
/** Whether a clause after the correction counts one of an item the draft does not hold ("and a
 * bag", "and one bag" beside caps; found beside Codex on #449 at 835e017): its first word, the goods,
 * is neither the draft's own goods nor a figure's label, filler or a measure of time or degree. */
function articleCountedOtherItem(clause: string, held: HeldRecord): boolean {
  const m = ARTICLE_COUNTED.exec(clause);
  if (!m) return false;
  const first = m[1]!.toLowerCase().split(/[^\S\n]+/u)[0]!;
  if (
    /^(?:few|lot|bit|little|while|moment|look|break|total|sum|discount|deposit|balance|part|half|quarter|day|week|month|time|minute)$/u.test(
      first,
    )
  )
    return false;
  const goods = heldGoodsWords(held);
  return (
    !NAME_JOINER.test(first) &&
    !NOT_ANOTHER_ITEM.test(first) &&
    !UNIT_WORDS.has(first) &&
    !itemWordHeld(first, goods) &&
    !held.descriptionWords.has(first)
  );
}

/** The words of the draft's own names that name its goods rather than qualify them: the last word
 * of each item name, and the word before a joining "of" or "for" ("bag of rice": bag, rice), with any
 * held word that is in no name (a fused product name, a purchase's product). With no item names, every
 * held word. */
function heldGoodsWords(held: HeldRecord): ReadonlySet<string> {
  if (held.names.length === 0) return held.words;
  const inNames = new Set(held.names.flat());
  const goods = new Set([...held.words].filter((w) => !inNames.has(w)));
  for (const name of held.names) {
    const content = name.filter((w) => !NAME_JOINER.test(w));
    if (content.length > 0) goods.add(content[content.length - 1]!);
    const joiner = name.findIndex((w, i) => i > 0 && /^(?:for|of)$/u.test(w));
    if (joiner > 0) goods.add(name[joiner - 1]!);
  }
  return goods;
}

/* A count, the goods, "for" or "to" someone, and at most a price ("2 caps for Ada", "3 caps for Ada
 * at 50k"). */
const COUNTED_FOR =
  /^[^\S\n]*\d+[^\S\n]+(\p{L}+(?:[^\S\n]+\p{L}+){0,3}?)[^\S\n]+(?:for|to)[^\S\n]+(\p{L}+(?:[^\S\n]+\p{L}+){0,2}?)(?:[^\S\n]+(?:at|for|@)[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*[^\S\n]*[km]?)?[^\S\n]*$/iu;
/* Whom the goods went to, a count, the goods and at most a price ("Ada 2 caps", "to Ada 2 caps at
 * 40k"): the same record as "2 caps for Ada", spoken recipient first (review of the fix for #449 at
 * f550fa0). */
const RECIPIENT_COUNTED =
  /^[^\S\n]*(\p{L}+(?:[^\S\n]+\p{L}+){0,2}?)[^\S\n]+\d+[^\S\n]+(\p{L}+(?:[^\S\n]+\p{L}+){0,3}?)(?:[^\S\n]+(?:at|for|@)[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*[^\S\n]*[km]?)?[^\S\n]*$/iu;
/* An amount, then what it was spent on, after "on" or "for" ("50k on diesel") or directly ("6k
 * diesel"; Codex on #449 at a372066). */
const AMOUNT_ON =
  /^[^\S\n]*(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*[^\S\n]*[km]?[^\S\n]+(?:(?:on|for)[^\S\n]+)?(\p{L}+(?:[^\S\n]+\p{L}+){0,3})[^\S\n]*$/iu;
/** Whether a verbless clause after a correction counts goods for someone other than the draft's
 * customer, or goods the draft does not hold ("2 caps for Ada", "3 hats for Ada" beside Bola's caps),
 * or spends an amount on something the draft does not name ("50k on diesel"; independent review of
 * #449 at 2c6342c). */
function countedOtherRecord(clause: string, held: HeldRecord): boolean {
  const content = (words: readonly string[]): string[] =>
    words.filter((w) => !NAME_JOINER.test(w) && !NOT_ANOTHER_ITEM.test(w) && !UNIT_WORDS.has(w));
  /* Only the held goods, not a qualifier they share ("40k red shoes" beside red caps; Codex on #449
   * at 6e5b8b1). */
  const goodsWords = heldGoodsWords(held);
  const heldWord = (w: string): boolean =>
    itemWordHeld(w, goodsWords) || held.descriptionWords.has(w);
  const counted = COUNTED_FOR.exec(clause);
  if (counted) {
    const goods = content(counted[1]!.toLowerCase().split(/\s+/u));
    const recipient = counted[2]!.toLowerCase().split(/\s+/u);
    const own =
      isParty(recipient, held.party) ||
      (recipient.length === 1 && /^(?:her|him|them|customer|client|buyer)$/u.test(recipient[0]!));
    return !own || (goods.length > 0 && !goods.some(heldWord));
  }
  const toWhom = RECIPIENT_COUNTED.exec(clause);
  if (toWhom) {
    const recipient = toWhom[1]!
      .toLowerCase()
      .split(/\s+/u)
      .filter((w, i) => i > 0 || !/^(?:to|for)$/u.test(w));
    const goods = content(toWhom[2]!.toLowerCase().split(/\s+/u));
    const own =
      isParty(recipient, held.party) ||
      (recipient.length === 1 && /^(?:her|him|them|customer|client|buyer)$/u.test(recipient[0]!));
    if (own) return goods.length > 0 && !goods.some(heldWord);
    /* A recipient only when some word of it names someone: not a figure's label, a unit or the
     * draft's own goods ("Total 2 bags", "Caps 4 pieces"). */
    if (content(recipient).some((w) => !heldWord(w))) return true;
  }
  const spent = AMOUNT_ON.exec(clause);
  if (spent) {
    const on = content(spent[1]!.toLowerCase().split(/\s+/u));
    return on.length > 0 && !on.some(heldWord);
  }
  return false;
}

/** The draft's own customer names that hold a digit ("Shop 3") fused, wherever the message names
 * them whole, into one word with no digit, so the name's number is never read as a figure ("sold 3
 * caps at 50k not 40k to Shop 3"; Codex on #449 at 6e5b8b1). A different name ("Shop3" beside a held
 * "Shop") is not the held name, and keeps its digit. */
function heldPartiesWithDigitsFused(
  text: string,
  record: HeldRecord,
): { text: string; record: HeldRecord } {
  const fuse = (words: readonly string[]): readonly string[] =>
    words.some((w) => /\d/u.test(w))
      ? [`${words.join('').replace(/\d/gu, (d) => 'abcdefghij'[Number(d)]!)}xnum`]
      : words;
  let changed = false;
  for (const words of record.party) {
    if (!words.some((w) => /\d/u.test(w))) continue;
    const whole = new RegExp(
      String.raw`(?<![\p{L}\p{N}])${words.map((w) => w.replace(/[^\p{L}\p{N}_]/gu, '')).join(String.raw`[^\S\n]+`)}(?![\p{L}\p{N}])`,
      'giu',
    );
    const token = fuse(words)[0]!;
    text = text.replace(whole, () => {
      changed = true;
      return token;
    });
  }
  /* So are the draft's own item names that hold a digit ("A4 paper"; Codex on #449 at b7ed937),
   * plural or not, and the fused word joins the draft's item words and names. */
  const items = new Set<string>();
  /* Only when the message is one correcting pair with nothing after it but a closing: the trailing-
   * record reader does not yet see a record with no figure ("… not 3 and bought rice"), and the
   * name's digit kept such a message asked about (independent review of #449 at 6c67b82). */
  const pairs = [...text.matchAll(CORRECTING_PAIR_SOURCE())];
  const last = pairs.length === 1 ? pairs[0]! : null;
  const nothingAfter = !!last && onlyClosingLeft(text.slice(last.index + last[0].length));
  /* And nothing before it but one clause with at most one record verb, after a leading "no": a
   * record with no figure before the correction ("Bought rice. No, I sold 4 A4 paper not 3") is not
   * seen either (independent review of #449 at 6c67b82). */
  const before = last
    ? text.slice(0, last.index).replace(/^\s*(?:no|nope|sorry|oops)(?![\p{L}\p{N}])[\s,.!]*/iu, '')
    : '';
  const oneClause =
    !RECORD_SENTENCE_BREAK.test(before) &&
    !/[;,]/u.test(before) &&
    [...before.matchAll(RECORD_VERB_AT)].length <= 1;
  for (const words of nothingAfter && oneClause ? (record.digitNames ?? []) : []) {
    const whole = new RegExp(
      String.raw`(?<![\p{L}\p{N}])${words.join(String.raw`[^\S\n]*`)}(?:e?s)?(?![\p{L}\p{N}])`,
      'giu',
    );
    const token = fuse(words)[0]!;
    text = text.replace(whole, () => {
      items.add(token);
      return token;
    });
  }
  if (!changed && items.size === 0) return { text, record };
  return {
    text,
    record: {
      ...record,
      ...(changed
        ? {
            party: record.party.map(fuse),
            ...(record.heldParty ? { heldParty: record.heldParty.map(fuse) } : {}),
          }
        : {}),
      ...(items.size > 0
        ? {
            words: new Set([...record.words, ...items]),
            names: [...record.names, ...[...items].map((token) => [token])],
          }
        : {}),
    },
  };
}

/* A word that states a record when it stands alone. */
const RECORD_VERB_WORD = new RegExp(String.raw`^${RECORD_VERBS}$`, 'iu');
/* A word that adds a record or joins two clauses when it stands alone ("plus size shirts", "extra
 * virgin olive oil"; Codex on #449 at 7bdfd2d and 166a825). */
const NAME_BREAK_WORD =
  /^(?:also|another|again|too|plus|extra|additional|more|separately|and|then)$/iu;
/** The waiting draft's own product names that hold a record verb ("order books", "transfer paper",
 * "return labels") or a word that adds a record or joins clauses ("plus size shirts") fused into one word wherever the message names them whole, and that word added
 * to the draft's item words, so the name is never read as another record's verb (Codex on #449 at
 * 9ffd652). A verb outside the held name ("Ada ordered 2 caps") is still read. */
function heldNamesWithVerbsFused(
  text: string,
  record: HeldRecord,
): { text: string; record: HeldRecord } {
  const fused = new Set<string>();
  for (const name of record.names) {
    if (name.length < 2 || !name.some((w) => RECORD_VERB_WORD.test(w) || NAME_BREAK_WORD.test(w)))
      continue;
    const whole = new RegExp(
      /* The name's words as the message may join them: space, or the punctuation the stored name
       * may carry ("order-books", "pre-order books"; Codex on #449 at 296ba1c): a hyphen or an
       * apostrophe inside a word only, never a full stop, a slash or a spaced dash, which may end a
       * sentence that states another record (independent review of #449 at 856c572). */
      String.raw`(?<![\p{L}\p{N}])${name.join(String.raw`(?:[-\u2010\u2011'’]|[^\S\n]+)`)}(?:e?s)?(?![\p{L}\p{N}])`,
      'giu',
    );
    const joined = name.join('');
    text = text.replace(whole, () => {
      fused.add(joined);
      return joined;
    });
  }
  /* The customer's own names likewise ("More Blessings", "Extra Value Stores"): a word in the name
   * never adds a record (Codex on #449 at 5713a56). Fused into one word in the message and in the
   * record's names alike, so the name is still matched as the customer's. */
  /* Only the draft's own names, never one this message corrects to ("to Ada then Tunde not Bola"
   * may be two customers), and never a name whose last word is the break word ("Mama Plus"): there
   * the word may join the next record ("to Mama plus 6k for diesel"; independent review of #449 at
   * 2f49040). */
  let partyFused = false;
  const own = new Set((record.heldParty ?? record.party).map((words) => words.join(' ')));
  const fuseParty = (words: readonly string[]): readonly string[] =>
    words.length >= 2 &&
    own.has(words.join(' ')) &&
    words.some((w) => NAME_BREAK_WORD.test(w)) &&
    !NAME_BREAK_WORD.test(words.at(-1)!)
      ? [words.join('')]
      : words;
  for (const words of record.heldParty ?? record.party) {
    if (fuseParty(words) === words) continue;
    const whole = new RegExp(
      String.raw`(?<![\p{L}\p{N}])${words.map((w) => w.replace(/[^\p{L}\p{N}_]/gu, '')).join(String.raw`[^\S\n]+`)}(?![\p{L}\p{N}])`,
      'giu',
    );
    text = text.replace(whole, () => {
      partyFused = true;
      return words.join('');
    });
  }
  const party = partyFused
    ? {
        party: record.party.map(fuseParty),
        ...(record.heldParty ? { heldParty: record.heldParty.map(fuseParty) } : {}),
      }
    : {};
  if (fused.size === 0 && !partyFused) return { text, record };
  /* The fused name is also one of the draft's names, so a correction whose subject is the held goods
   * still finds them ("No, the order books sold were 4 not 3"; Codex on #449 at e27d18b). */
  return {
    text,
    record: {
      ...record,
      ...party,
      words: new Set([...record.words, ...fused]),
      names: [...record.names, ...[...fused].map((joined) => [joined])],
    },
  };
}

/**
 * Whether a correction also states another record (OD-79; owner ruling OWN-102(2): a correction
 * mixed with another instruction is asked about). The replacement would show only the corrected
 * record, so another one it carries would be dropped, even when its figures are the draft's
 * (`correctionHoldsOtherFigures` cannot see that). Read from the correcting phrases, never from
 * punctuation (independent review of #449 at af4d7b6: "No 4 not 3 sold 4 caps at 50k to Bola"):
 *  - a record verb with a figure after the correcting phrase it follows, or between two of them
 *    ("No, 6k not 5k. Paid 6k for diesel as well", "No, 4 not 3. Sold 4 caps at 50k to Bola");
 *  - a record in its own sentence before the correction ("Paid 6k for diesel. No, 6k not 5k");
 *  - with no correcting phrase, more than one record ("Sorry, bought fuel for 6k. Paid 6k for
 *    diesel"); one restated whole is the replacement itself ("Sorry, bought fuel for 6k cash",
 *    OWN-103(1)), its payment included ("Sorry, sold 3 wigs for 90k, she paid 50k").
 * A verb before its own correcting phrase is the correction's ("No, she paid 60k, not 50k"), and a
 * verb with no figure after it states no record ("it was 60k not 50k, paid by transfer"). A bare
 * payment after the correction is the corrected record's own ("No, 4 not 3. I paid 50k").
 */
/* A supplier named after "from": up to twelve words, never another "from", a name's own hyphen or
 * apostrophe kept, and an ampersand between its words ("Musa & Sons"; Codex on #449 at ca24d8a). A
 * stored supplier's name may be longer than three words ("Musa Trading Company Limited"; Codex on
 * #449 at e28c3cd). */
const FROM_NAME =
  /(?<![\p{L}\p{N}])from\s+(\p{L}+(?:[-'’]\p{L}+)*(?:\s+(?!from(?![\p{L}\p{N}]))(?:\p{L}+(?:[-'’]\p{L}+)*|&(?=\s+\p{L}))){0,11})/giu;
/* The longest supplier name a command carries (`supplierMention`, 80 characters). */
const MAX_SUPPLIER_NAME = 80;
/** The names a message may give a purchase's supplier ("from Musa", "from Musa Ventures"): each
 * "from" with each run of the words after it, from the first, up to the longest name a supplier may
 * have, at most twelve in all. A stored purchase
 * keeps only its supplier's vault id, so the caller compares these with it by match key and hands
 * the one that matches to `correctionCarriesAnotherRecord` as the draft's `supplierMention`, in
 * memory only (Codex on #449 at c49d976). */
export function supplierMentionsIn(text: string): string[] {
  const out: string[] = [];
  const scanned = text.slice(0, MAX_OTHER_RECORD_TEXT);
  const runs = (pattern: RegExp, into: string[]): void => {
    for (const m of scanned.matchAll(pattern)) {
      const words = m[1]!.split(/\s+/u);
      for (let n = 1; n <= words.length && into.length < 12; n += 1) {
        /* A name never ends at its ampersand ("Musa &"). */
        if (words[n - 1] === '&') continue;
        const name = words.slice(0, n).join(' ');
        if (name.length > MAX_SUPPLIER_NAME) break;
        if (!out.includes(name) && !into.includes(name)) into.push(name);
      }
      if (into.length >= 12) break;
    }
  };
  runs(FROM_NAME, out);
  /* The purchase's own payment may name its supplier as the payee instead ("I paid 50k to Musa";
   * Codex on #449 at cc2a06d), so those names are offered too, after every "from" name and at most
   * twelve more. Only the one whose match key is the stored supplier's is ever handed on. */
  const payees: string[] = [];
  runs(PAID_TO_NAME, payees);
  runs(PAID_NAME_FIRST, payees);
  return [
    ...out,
    ...punctuatedSupplierMentions(scanned, out, FROM_OPENER),
    ...payees,
    /* A payee's own punctuation too ("I paid 50k to Musa (Nig) Ltd"; Codex on #449 at 6705f89),
     * and before the figure ("I paid Musa (Nig) Ltd 50k"; Codex on #449 at fa7b6d4), where the name
     * ends at the first figure. */
    ...punctuatedSupplierMentions(scanned, [...out, ...payees], PAID_TO_OPENER),
    ...punctuatedSupplierMentions(scanned, [...out, ...payees], PAID_NAME_FIRST_OPENER, true),
  ];
}

/* A payee after a past payment verb and its figure ("paid 50k to Musa", "sent 50,000 to Musa Bello").
 * A decimal point between digits is part of the figure ("paid 40,000.00 to Musa"; Codex on #449 at
 * 09035ce); any other stop still ends the clause. A promise ("will pay 20k to Musa") offers none (independent review of #449 at a5e2049). */
const PAID_TO_NAME =
  /(?<![\p{L}\p{N}])(?:paid|sent|transferred)\s+(?:[^\s.]|\.(?=\d)){1,24}(?:\s+(?:[^\s.]|\.(?=\d)){1,24}){0,3}?\s+to\s+(\p{L}+(?:[-'’]\p{L}+)*(?:\s+(?!from(?![\p{L}\p{N}]))(?:\p{L}+(?:[-'’]\p{L}+)*|&(?=\s+\p{L}))){0,11})/giu;
/* A payee named before the figure ("paid Musa 40k", "sent Musa Bello ₦40,000"; Codex on #449 at
 * fc4f060): the words between the payment verb and a figure that follows them. */
const PAID_NAME_FIRST =
  /(?<![\p{L}\p{N}])(?:paid|sent|transferred)\s+(\p{L}+(?:[-'’]\p{L}+)*(?:\s+(?:\p{L}+(?:[-'’]\p{L}+)*|&(?=\s+\p{L}))){0,11}?)(?=\s+(?:₦|NGN|N)?\s*\d)/giu;

/* Where a supplier's name starts: after "from", or after a past payment's "to" (as `PAID_TO_NAME`). */
const FROM_OPENER = /(?<![\p{L}\p{N}])from\s+/giu;
/* A payee named straight after a past payment verb, before its figure (as `PAID_NAME_FIRST`). */
const PAID_NAME_FIRST_OPENER = /(?<![\p{L}\p{N}])(?:paid|sent|transferred)\s+(?=\p{L})/giu;
/* A figure word ("50k", "₦50,000", "N50k", "NGN"): where a name before its figure ends. */
const FIGURE_WORD = /^(?:₦|NGN|N)?\d|^(?:₦|NGN)$/u;
const PAID_TO_OPENER =
  /(?<![\p{L}\p{N}])(?:paid|sent|transferred)\s+(?:[^\s.]|\.(?=\d)){1,24}(?:\s+(?:[^\s.]|\.(?=\d)){1,24}){0,3}?\s+to\s+/giu;
/* A word of a supplier's name with its own punctuation ("(Nig)", "Ltd.", "Musa,"). */
const PUNCTUATED_NAME_WORD = /^[\p{L}\p{N}&().,'’-]+$/u;
/* A stop or a comma a name's own last word may carry that a sentence also ends with. */
const NAME_END_STOP = /[.,]+$/u;

/** The names after "from" that keep their own punctuation ("from Musa (Nig) Ltd", "from Musa
 * Trading Ltd.", "from Musa, Bello & Co"), at most twelve more. A stored supplier's match key keeps
 * its punctuation (`normaliseFacet('supplier_name')`), so only the name as typed can match it (Codex
 * on #449 at 7290bf9 and d7da10c). Each run of words from the first is offered whole and, when it
 * ends with a stop or a comma, without it ("from Musa (Nig) Ltd. Thanks" beside "Musa (Nig) Ltd").
 * Only a run with punctuation the plain names cannot carry is added; the caller compares each with
 * the stored supplier and never logs or stores them. */
function punctuatedSupplierMentions(
  text: string,
  plain: readonly string[],
  opener: RegExp,
  beforeFigure = false,
): string[] {
  const out: string[] = [];
  /* Names whose only mark is a figure are kept apart, with a cap of their own, so a figured run
   * earlier in the message never crowds out a punctuated name after it (independent review of #449
   * at 2e49c23). */
  const figuredOut: string[] = [];
  const full = (): boolean => out.length >= 12 && figuredOut.length >= 12;
  const offer = (name: string): void => {
    if (name.length === 0 || name.length > MAX_SUPPLIER_NAME) return;
    /* An unspaced ampersand is a name's own punctuation too ("Musa&Sons"; Codex on #449 at
     * 2e16331): the plain reader splits it. */
    /* So is a figure inside a name ("3 Brothers", "Musa 2000 Ventures"; Codex on #449 at 31a51cd),
     * which the plain reader cannot carry, when the name ends with a word: "Musa not 10" ends at the
     * replaced figure. */
    const punctuated = /[().,]|[\p{L}\p{N}]&|&[\p{L}\p{N}]/u.test(name);
    const figured = /\p{N}/u.test(name) && /\p{L}[^\s]*$/u.test(name);
    if (!(punctuated || figured) || !/\p{L}/u.test(name)) return;
    if (plain.includes(name) || out.includes(name) || figuredOut.includes(name)) return;
    const into = punctuated ? out : figuredOut;
    if (into.length < 12) into.push(name);
  };
  for (const m of text.matchAll(opener)) {
    const words: string[] = [];
    for (const word of text.slice(m.index + m[0].length).split(/\s+/u, 12)) {
      if (!PUNCTUATED_NAME_WORD.test(word) || /^from$/iu.test(word)) break;
      if (beforeFigure && FIGURE_WORD.test(word)) break;
      words.push(word);
    }
    /* Before its figure, only a name the figure follows is a payee ("paid Musa (Nig) Ltd 50k"). */
    if (beforeFigure) {
      const after = text.slice(m.index + m[0].length).split(/\s+/u, 13)[words.length];
      if (after === undefined || !FIGURE_WORD.test(after)) continue;
    }
    for (let n = 1; n <= words.length && !full(); n += 1) {
      if (words[n - 1] === '&') continue;
      const name = words.slice(0, n).join(' ');
      if (name.length > MAX_SUPPLIER_NAME + 4) break;
      offer(name);
      offer(name.replace(NAME_END_STOP, ''));
    }
    if (full()) break;
  }
  return [...out, ...figuredOut];
}

/* The one word a waiting purchase's own supplier is read as after "from" (see
 * `heldSupplierSetAside`): letters only, no number word, verb, joiner or unit. */
const HELD_SUPPLIER_WORD = 'Heldsupplier';

/* "Use" before a named field and its figure is an instruction to edit that field ("No, use quantity
 * 12 not 10", "use the amount 60k not 50k"; Codex on #449 at 163ae42), never goods used up: the
 * field and its figure are read as if "use" were not there, only when it opens the message (after
 * any "No,") and its correcting phrase follows the figure. "Use 12 ankara", "Use quantity 5 for the
 * fence" and "use" in any later clause are still read as a record verb (independent review of #449
 * at 313fdb3). */
const USE_FIELD_DIRECTIVE =
  /use[^\S\n]+(?=(?:the[^\S\n]+)?(?:quantity|qty|amount|price|cost|total)[^\S\n]+(?:(?:₦|NGN|N)[^\S\n]*)?\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?[^\S\n]*,?[^\S\n]*(?:not|instead[^\S\n]+of|rather[^\S\n]+than)(?![\p{L}\p{N}]))/iuy;
/* A payer label written with a space or a stray mark before its colon ("Ada : paid 30k", "Ada-:",
 * "Ada':") is read as the plain label ("Ada: paid 30k"), so its payer is still read (independent
 * review of #449 at d61d07f). */
const LABEL_MARK_BEFORE_COLON = /([\p{L}\p{N}])(?:['’-]+|[^\S\n]+)(?=:)/gu;
/* A label before a debt ("Ada: owes 5k", "Tunde - owes 5k") is read as the plain sentence ("Ada owes
 * 5k"), as that sentence already is (independent review of #449 at d61d07f). */
/* A name label before a figure ("Ada: 2 hats" after a correction; independent review of #449 at
 * b5d740c) is read as the plain verbless line ("Ada 2 hats"), which is already read as another
 * record. A money label ("Received: 20k", "Paid: 40k", "Total: 50k") is left to its own readers. */
const LABEL_BEFORE_FIGURE =
  /(?<![\p{L}\p{N}])(?!(?:received|paid|total|amount|balance|deposit|price|cost|qty|quantity|discount|delivery|fee|change)[^\S\n]*:)(\p{L}+)[^\S\n]*:[^\S\n]*(?=(?:₦|NGN|N)?[^\S\n]*\d)/giu;
const LABEL_BEFORE_DEBT =
  /([\p{L}\p{N}])[^\S\n]*(?::|[^\S\n][-\u2013\u2014]+)[^\S\n]*(?=(?:owes|owe|owed|owing)(?![\p{L}\p{N}]))/giu;
/* One opener before a correction ("No,", "Sorry -"), read one at a time so a long run of them stays
 * linear. */
const USE_FIELD_OPENER =
  /(?:no+|nope|nah|sorry|correction|oh|ok|okay)(?![\p{L}\p{N}])[^\S\n]*[,:!-]?[^\S\n]*/iuy;
/** The text without a "use" directive that opens it (see `USE_FIELD_DIRECTIVE`). */
function withoutUseFieldDirective(text: string): string {
  let at = /^[^\S\n]*/u.exec(text)![0].length;
  for (;;) {
    USE_FIELD_OPENER.lastIndex = at;
    const opener = USE_FIELD_OPENER.exec(text);
    if (!opener) break;
    at += opener[0].length;
  }
  USE_FIELD_DIRECTIVE.lastIndex = at;
  const use = USE_FIELD_DIRECTIVE.exec(text);
  return use ? text.slice(0, at) + text.slice(at + use[0].length) : text;
}

/* How or when the stored supplier was paid, straight after the payee's name or the figure ("cash",
 * "by transfer", "yesterday", "on Monday"; Codex on #449 at 923c7fa), one or two of them (read by
 * `heldSupplierSetAside`): the grammar `PAYMENT_QUALIFIER_TAIL` reads after a payment elsewhere. */
const PAYEE_QUALIFIERS = String.raw`(?:[^\S\n]+(?:cash|transfer|pos|(?:in|by|via|through|with|using)[^\S\n]+${PAYMENT_CHANNEL}|${PAYMENT_WHEN}|(?:on|last|this)[^\S\n]+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)${PART_OF_DAY})(?![\p{L}\p{N}])){1,2}`;

/* Where the payee's clause ends after how or when it was paid: a stop, the end, or a comma before only
 * a closing ("I sent Musa 40k in cash, thanks"). A comma before anything else may lead a record with
 * no figure ("… cash, bought rice"; independent review of #449 at 3b00748, Codex on #449 at
 * 923c7fa), so that is still asked about. */
const PAYEE_QUALIFIED_END = String.raw`[^\S\n]*(?:[.;!?]|$|,[^\S\n]*(?:thanks|thank[^\S\n]+(?:you|u)|thx|please|pls|abeg|o|oh|sir|ma)(?![\p{L}\p{N}])[^\S\n]*(?:[.;!?]|$))`;

/* The figure the payee's payment corrects, straight after the name or the figure ("I paid Musa 50k
 * not 40k", "I paid 50k to Musa, not 40k"; Codex on #449 at 9fa85dc): the payment's own correcting
 * phrase, read as it is read with no payee ("I paid 50k not 40k"). It is left in the text. One way to
 * read each run of space, so a long run is read in linear time. */
/* The figure corrected may be written in words ("I paid Musa 50k not forty thousand"; Codex on #449 at
 * 5edd5cc), as the correction with no payee already reads it. */
const PAYEE_CORRECTED = String.raw`(?:(?:[^\S\n]+(?:,[^\S\n]*)?|,[^\S\n]*)(?:not|instead[^\S\n]+of|rather[^\S\n]+than)[^\S\n]+(?:(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?|${WRITTEN_AMOUNT.source})(?:[^\S\n]+naira)?(?![\p{L}\p{N}]))?`;

/* The payee's payment figure, in digits or written in words ("I paid forty thousand to Musa"; Codex on
 * #449 at 961cbaa), as the payment with no payee already reads it. */
const PAYEE_FIGURE = String.raw`(?:(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?|${WRITTEN_AMOUNT.source})`;

/* A total qualifier straight after the stored supplier's payment figure ("I paid Musa 50k in total not
 * 40k"; Codex on #449 at 6d034af), as `HEAD_TOTAL_TAIL` reads one after the payment with no payee. It
 * is left in the text, so "I paid 50k in total not 40k" is read as before. */
const PAYEE_TOTAL = String.raw`(?:[^\S\n]+(?:in[^\S\n]+total|total|altogether|in[^\S\n]+all)(?![\p{L}\p{N}]))?`;

/** The message with the waiting purchase's own supplier, named after "from", read as one plain word,
 * and the draft with that word as its supplier. The name is the supplier's own however it is spelt:
 * an ampersand ("Musa & Sons") is no joiner and a number word ("Two Brothers") no quantity (Codex on
 * #449 at 1b6f6fc and ca24d8a). Only the whole stored name, its words in order, is set aside; any
 * other supplier ("from Three Brothers", "from Musa & Daughters") is read as before. */
function heldSupplierSetAside(
  text: string,
  stored: Record<string, unknown> | undefined,
): { text: string; stored: Record<string, unknown> | undefined } {
  if (!stored || draftKind(stored) !== 'RecordPurchase') return { text, stored };
  const mention = stored['supplierMention'];
  if (typeof mention !== 'string' || mention.length > MAX_SUPPLIER_NAME) return { text, stored };
  const parts = mention.match(/[\p{L}\p{N}]+|&/gu) ?? [];
  /* A name with no letters, or only "&", is left as it is. */
  if (!parts.some((part) => /\p{L}/u.test(part))) return { text, stored };
  const words = parts.map((part) => part.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'));
  /* The name's own punctuation between its words and after its last ("Musa (Nig) Ltd", "Musa
   * Trading Ltd."; Codex on #449 at 2fc95ee) is the name's, so the whole name is set aside: a
   * stop left after it would end the clause before its correction. A stop after the name is taken
   * only when the stored name ends with one, and only before a correcting phrase, a comma or the
   * end of the message: before anything else it still ends the sentence ("from Musa Ltd. Rent 5k";
   * independent review of #449 at 95d93b4). A comma joins the name's words only when the stored
   * name has one ("from Musa, Bello" beside "Musa Bello" is a list). */
  const trailing = /[.)]$/u.test(mention)
    ? `(?:[^\\S\\n]*\\${mention.at(-1)}(?=[^\\S\\n]*(?:(?:not|instead[^\\S\\n]+of|rather[^\\S\\n]+than)(?![\\p{L}\\p{N}])|,|$)))?`
    : '';
  /* Spaces, or marks with spaces either side, or nothing: one way to read each run, so a long run of
   * space between the name's words is read in linear time (independent review of #449 at fb6d3e2). */
  const marks = mention.includes(',') ? `[-'’.(),]{1,2}` : `[-'’.()]{1,2}`;
  const joiner = String.raw`(?:[^\S\n]*${marks}[^\S\n]*|[^\S\n]+|)`;
  const name = new RegExp(
    String.raw`(?<![\p{L}\p{N}])(from[^\S\n]+)${words.join(joiner)}${trailing}(?![\p{L}\p{N}])`,
    'giu',
  );
  /* The purchase's own payment may name its supplier as the payee ("I paid 50k to Musa"; Codex on
   * #449 at 581d12b; "sent" and "transferred" too, as `PAID_TO_NAME` reads them; Codex on #449 at
   * 0c3d668): the whole stored name, then nothing but the clause's end. That payment is read
   * as the same payment with no payee; another payee ("to Tunde", "to Musa Bello") or more after the
   * name ("to Musa and bought rice") is read as before. How it was paid may follow the name ("I paid
   * 40k to Musa by transfer"; Codex on #449 at 15f479f), and when ("yesterday"; Codex on #449 at
   * 923c7fa), as in `payeeFirst`, and is left in the text. With or without them only
   * `PAYEE_QUALIFIED_END` ends the clause: a comma there may lead a record with no figure ("… by
   * transfer, bought rice"; independent review of #449 at 3b00748; "… to Musa, bought rice",
   * independent review of #449 at 3f0a381), so that is still asked about. */
  const payee = new RegExp(
    String.raw`(?<![\p{L}\p{N}])((?:paid|pay|sent|transferred)[^\S\n]+${PAYEE_FIGURE}(?:[^\S\n]+naira)?)[^\S\n]+to[^\S\n]+${words.join(joiner)}(?=${PAYEE_CORRECTED}(?:${PAYEE_QUALIFIED_END}|${PAYEE_QUALIFIERS}${PAYEE_QUALIFIED_END}))`,
    'giu',
  );
  /* The same payment with the stored supplier named before its figure ("I paid Musa 40k"; Codex on
   * #449 at fc4f060) is read as "I paid 40k": the whole stored name, the figure, perhaps how it was
   * paid ("I paid Musa 40k cash", "by transfer"; Codex on #449 at bcf6754) or when ("yesterday";
   * Codex on #449 at 923c7fa), then nothing but the clause's end; after a method or a time that is
   * `PAYEE_QUALIFIED_END`, so "… cash, bought rice" is still asked about (Codex on #449 at 923c7fa).
   * An amount qualifier before the figure ("I paid Musa exactly 50k", "the full 50k"; Codex on #449
   * at 86de42f) stays with the figure, as "I paid exactly 50k" is read.
   * The method is left in the text, so "I paid 40k cash" is read as the main reader reads it. Another payee ("paid Ade 40k", "paid Musa Bello 40k") or more after the figure or its
   * method ("… 40k for rice", "… 40k cash for rice") is read as before. */
  const payeeFirst = new RegExp(
    String.raw`(?<![\p{L}\p{N}])(paid|pay|sent|transferred)[^\S\n]+${words.join(joiner)}[^\S\n]+((?:(?:exactly|only|just|the[^\S\n]+full)[^\S\n]+)?${PAYEE_FIGURE}(?:[^\S\n]+naira)?)(?=${PAYEE_TOTAL}${PAYEE_CORRECTED}(?:${PAYEE_QUALIFIED_END}|${PAYEE_QUALIFIERS}${PAYEE_QUALIFIED_END}))`,
    'giu',
  );
  const head = text.slice(0, MAX_OTHER_RECORD_TEXT);
  const named = name.test(head);
  const paid = payee.test(head);
  const paidFirst = payeeFirst.test(head);
  if (!named && !paid && !paidFirst) return { text, stored };
  return {
    text: text
      .replace(payeeFirst, '$1 $2')
      .replace(payee, '$1')
      .replace(name, `$1${HELD_SUPPLIER_WORD}`),
    stored: { ...stored, supplierMention: HELD_SUPPLIER_WORD },
  };
}

/* The merchant charged, with the merchant named: "I was charged", "we got charged", "they charged
 * me". A subjectless "6k has been charged" is left to the compound passive checks (independent
 * review of #449 at 3d8d79c). */
const PASSIVE_CHARGE =
  /(?<![\p{L}\p{N}])(?:i|we)[^\S\n]+(?:was|were|got|get|gets|(?:has|have|had)[^\S\n]+been)[^\S\n]+charged(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])(?:(?:they|he|she|it)[^\S\n]+)?charged[^\S\n]+(?:me|us)(?![\p{L}\p{N}])/giu;

/* A payment noun between a payment verb and its figure ("I received payment of 50k", "received a
 * payment of ₦50,000"; Codex on #449 at 685b20d), and "made a payment of", read as the verb alone, as
 * `opensNextCorrection` already reads one in a correction's own head. "A bank transfer of 40k" is
 * the same payment by its method (Codex on #449 at 296ba1c). Only "a" or "the" may stand
 * before the noun: "another payment of 50k" is still a payment of its own. The space before the figure
 * is one run, so a long run is read in linear time (independent review of #449 at 4a20beb). */
const PAYMENT_NOUN_OF =
  /(?<![\p{L}\p{N}])(received|receive|receives|got|collected|paid|pay|pays|(?:made|make|makes))[^\S\n]+(?:(?:a|the)[^\S\n]+)?(?:payment|deposit|(?:bank[^\S\n]+)?transfer)[^\S\n]+of(?=[^\S\n]*(?:(?:₦|NGN|N)[^\S\n]*)?\d)/giu;
/* An order placed or made ("Bola placed an order for 4 caps", "made an order for"; Codex on #449 at
 * 07e4db8), read as the verb "ordered" it states, so the noun "order" is not read as a record verb
 * with "an" as its subject. Whatever follows is still read as after "ordered". */
const PLACED_ORDER_FOR =
  /(?<![\p{L}\p{N}])(?:placed|made|put[^\S\n]+in)[^\S\n]+(?:an|the|a|my|her|his|their)[^\S\n]+order[^\S\n]+for(?![\p{L}\p{N}])/giu;
/* A labelled paid amount ("Total paid is 40k", "Amount paid was ₦40,000", "Total amount paid: 40k";
 * Codex on #449 at 923c7fa; the bare "Paid: 40k", Codex on #449 at 663efbf) is read as the bare "paid 40k" it states, which is read as the record's
 * own payment as before. Only a label, never a payer, stands before "paid"; a purpose, a party or a
 * record after the figure is still read as before. */
const LABELLED_PAID =
  /(?<![\p{L}\p{N}])(?:(?:the[^\S\n]+)?(?:total(?:[^\S\n]+amount)?|amount)[^\S\n]+paid(?:[^\S\n]+(?:is|was)|[^\S\n]*[:=])|paid[^\S\n]*[:=])(?=[^\S\n]*(?:(?:₦|NGN|N)[^\S\n]*)?\d)/giu;
/* A labelled receipt ("Payment received is 50k", "Amount received was ₦50,000", "Total received:
 * 50k"; Codex on #449 at 06a7d84) is read as the bare "received 50k" it states, as `LABELLED_PAID`
 * is. Only a label stands before "received"; a payer, a purpose or a record after the figure is
 * still read as before. */
const LABELLED_RECEIVED =
  /(?<![\p{L}\p{N}])(?:(?:the[^\S\n]+)?(?:payment|total(?:[^\S\n]+amount)?|amount)[^\S\n]+received(?:[^\S\n]+(?:is|was)|[^\S\n]*[:=])|received[^\S\n]*[:=])(?=[^\S\n]*(?:(?:₦|NGN|N)[^\S\n]*)?\d)/giu;
/* A figure, perhaps with its "k" or "m", then only a stop or a comma and space: what a labelled
 * receipt must follow to be read as the correction's own. */
const LABEL_AFTER_FIGURE = /\d[\d,.]*(?:[^\S\n]*[km])?[^\S\n]*[.,;]?\s*$/iu;
/* Money handed to the merchant ("Bola gave me 60k", "she has given us 60k"; Codex on #449 at
 * 86de42f), read as "paid me" beside a record whose own payment comes in (a sale's, a payment's).
 * Who gave it is then read as "paid" is; beside an expense or a purchase it is read as before. */
const GAVE_MERCHANT =
  /(?<![\p{L}\p{N}])(?:gave|gives|(?:has|have|had)[^\S\n]+given)[^\S\n]+(me|us)(?![\p{L}\p{N}])/giu;
/* A comma between a figure and a one-word method straight before the expense's own stored purpose
 * ("I paid 6k, cash for fuel not 5k"; Codex on #449 at 663efbf) is read as no comma, as "I paid 6k
 * cash for fuel not 5k" is. Only the whole stored purpose: "…, cash for rent" keeps its comma. */
const COMMA_METHOD_BEFORE_PURPOSE =
  /(\d(?:[^\S\n]*[km](?![\p{L}\p{N}]))?)[^\S\n]*,[^\S\n]*(cash|transfer|pos)([^\S\n]+(?:for|on)[^\S\n]+(?:the[^\S\n]+)?)/giu;
function withoutCommaBeforeOwnPurpose(text: string, stored?: Record<string, unknown>): string {
  const purpose = storedExpensePurpose(stored);
  if (!purpose) return text;
  return text.replace(
    COMMA_METHOD_BEFORE_PURPOSE,
    (whole, figure: string, method: string, lead: string, at: number) =>
      purpose.test(text.slice(at + whole.length)) ? `${figure} ${method}${lead}` : whole,
  );
}
/* A held line the merchant leaves as it is, joined by "and" ("No, 4 caps not 3 and 2 bags
 * unchanged" beside 3 caps and 2 bags; Codex on #449 at 86de42f), states no goods of its own, as the
 * same clause after a semicolon does not. Only a line the draft holds with that very count: "3 bags
 * unchanged" or "2 shoes unchanged" beside 2 bags is still more. */
const UNCHANGED_HELD_LINE =
  /[^\S\n]+(?:and|&)[^\S\n]+(\d+)[^\S\n]+(\p{L}+(?:[^\S\n]\p{L}+){0,3}?)[^\S\n]+(?:unchanged|(?:remains?|stays?|is|are)[^\S\n]+(?:unchanged|the[^\S\n]+same))(?=[^\S\n]*(?:[.;!?,]|$))/giu;
function withoutUnchangedHeldLine(text: string, stored?: Record<string, unknown>): string {
  const items = stored?.['items'];
  if (!Array.isArray(items) || items.length < 2) return text;
  return text.replace(UNCHANGED_HELD_LINE, (whole, count: string, name: string) =>
    items.some(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        (item as Record<string, unknown>)['quantity'] === Number(count) &&
        String((item as Record<string, unknown>)['name'] ?? '').toLowerCase() ===
          name.toLowerCase().replace(/\s+/gu, ' '),
    )
      ? ''
      : whole,
  );
}
/* A partitive count of goods ("4 of the caps"; Codex on #449 at 4db60df): the count, "of" and a
 * determiner, then a name. */
const PARTITIVE_COUNT =
  /(\d+)[^\S\n]+of[^\S\n]+(?:(?:the|those|these)[^\S\n]+)?(\p{L}+(?:[^\S\n]+\p{L}+){0,3})(?![\p{L}\p{N}])/giu;
/** "4 of the caps" beside a draft that holds caps is read as "4 caps". Only an item name the draft
 * holds whole, read longest first: "4 of the hats" or "4 of Ada's caps" stays as written. */
function withoutPartitiveOfHeld(text: string, stored?: Record<string, unknown>): string {
  const items = stored?.['items'];
  if (!Array.isArray(items)) return text;
  const names = new Set(
    items
      .map((item: unknown) =>
        typeof item === 'object' && item !== null
          ? String((item as Record<string, unknown>)['name'] ?? '')
              .toLowerCase()
              .trim()
              .replace(/\s+/gu, ' ')
          : '',
      )
      .filter((name) => name !== ''),
  );
  if (names.size === 0) return text;
  return text.replace(PARTITIVE_COUNT, (whole, count: string, run: string) => {
    const words = run.split(/[^\S\n]+/u);
    for (let n = words.length; n >= 1; n -= 1) {
      const name = words.slice(0, n).join(' ');
      if (names.has(name.toLowerCase()))
        return `${count} ${name}${whole.slice(whole.length - run.length + name.length)}`;
    }
    return whole;
  });
}
/* A payment, its figure and perhaps how it was paid, then "for" and a name ("Bola paid 40k for the
 * caps"; Codex on #449 at b5980b6). One way to read each run of space, so a long run is read in
 * linear time. */
const PAYMENT_FOR_GOODS =
  /((?<![\p{L}\p{N}])(?:paid|pay|pays|paying|settled|sent|transferred)[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?(?:[^\S\n]+naira)?(?:[^\S\n]+(?:cash|transfer|pos))?[^\S\n]+for[^\S\n]+)(?:(?:the|those|these)[^\S\n]+)?(\p{L}+(?:[^\S\n]+\p{L}+){0,3})(?![\p{L}\p{N}])/giu;
/* What may follow the held name after "for": nothing more, a stop or comma, or how or when it was
 * paid, as `PAYMENT_ONLY` reads them after "for them". Any other word ("restock", "order", "and
 * hats") keeps the text as written. */
const PAYMENT_FOR_GOODS_END = new RegExp(
  String.raw`^(?:[^\S\n]*(?:[.,;!?]|$)|[^\S\n]+(?:cash|transfer|pos|already|in[^\S\n]+full|${PAYMENT_WHEN}|(?:on|last|this)[^\S\n]+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:in|by|via|through|with|using)[^\S\n]+${PAYMENT_CHANNEL})(?![\p{L}\p{N}]))`,
  'iu',
);
/* The payer words that name a payer for `withoutPaymentForHeldGoods`. */
const NAMED_PAYER_SKIP = /^(?:has|have|had|already|just|only|did|fully|now|was|is|were|been)$/iu;
/** Whether the text before a payment verb ends with a payer of its own: a pronoun for the customer
 * ("she", "he", "they") or a word that may be a name, never the merchant ("I", "we"), a joiner or
 * nothing. Whose payment it is is then checked as for any payment. */
function namedPayerBefore(before: string): boolean {
  const words = before.trim().split(/[^\S\n]+/u);
  while (words.length > 1 && NAMED_PAYER_SKIP.test(words.at(-1) ?? '')) words.pop();
  const last = words.at(-1) ?? '';
  if (!/^\p{L}+$/u.test(last)) return false;
  return !/^(?:i|we|me|us|you|and|then|so|ok|okay|also|no|yes|sorry|not|or|but|plus)$/iu.test(last);
}
/** "Bola paid 40k for the caps" beside a sale or order that holds caps is read as "Bola paid 40k for
 * them", as `PAYMENT_ONLY` already reads the back-reference: the payment for the record's own goods.
 * Only an item name the draft holds whole, its last word perhaps plural ("caps" for "cap"), read
 * longest first; other goods ("for the hats", "for Ada's caps") stay as written. Who paid is still
 * checked as for any payment. */
function withoutPaymentForHeldGoods(text: string, stored?: Record<string, unknown>): string {
  const items = stored?.['items'];
  if (!Array.isArray(items)) return text;
  const names = items
    .map((item: unknown) =>
      typeof item === 'object' && item !== null
        ? (String((item as Record<string, unknown>)['name'] ?? '')
            .toLowerCase()
            .match(/\p{L}+/gu) ?? [])
        : [],
    )
    .filter((name) => name.length > 0);
  if (names.length === 0) return text;
  const held = (words: readonly string[]): boolean =>
    names.some(
      (name) =>
        name.length === words.length &&
        name.every((w, i) =>
          i === name.length - 1 ? w === words[i] || pluralOf(words[i]!, w) : w === words[i],
        ),
    );
  return text.replace(
    PAYMENT_FOR_GOODS,
    (whole: string, lead: string, run: string, at: number, all: string) => {
      /* Only with a payer named before the verb ("Bola", "she"): a bare "Paid 2k for transport" may
       * be the merchant's own spending (independent review of #449 at 62153b3). */
      if (!namedPayerBefore(all.slice(0, at))) return whole;
      const words = run.toLowerCase().split(/[^\S\n]+/u);
      for (let n = words.length; n >= 1; n -= 1) {
        if (!held(words.slice(0, n))) continue;
        const kept = new RegExp(String.raw`^\p{L}+(?:[^\S\n]+\p{L}+){${n - 1}}`, 'u').exec(run)![0];
        const after = all.slice(at + whole.length - run.length + kept.length);
        /* Only where the held name ends the phrase: "the caps restock" or "the caps order" is
         * another noun, perhaps the merchant's own purchase (independent review of #449 at
         * 62153b3). */
        if (!PAYMENT_FOR_GOODS_END.test(after)) return whole;
        return `${lead}them${whole.slice(whole.length - run.length + kept.length)}`;
      }
      return whole;
    },
  );
}
const PAYMENT_NOUN_VERB: Readonly<Record<string, string>> = {
  made: 'paid',
  make: 'pay',
  makes: 'pays',
};

/** The message with the waiting record's own customer (its stored mention and the names the caller
 * resolved for the draft's own customer token), named with full stops in at most two words ("Bola
 * Ltd.", "Mama T."), read without them, so a stop inside the name ends no sentence (Codex on #449 at 5edd5cc).
 * Only the whole held name, its words in order, is read so. A stop after its last word is the name's
 * own only when the held name ends with one and the name ends the message, stands before a comma or a
 * correcting phrase, or is the subject of a clause straight before a word in lower case ("No, Bola
 * Ltd. bought 4 caps not 3"); before anything else ("… to Bola Ltd. Sold 2 hats to Ada") it still ends
 * the sentence, as `heldSupplierSetAside` reads a supplier's. */
function heldCustomerStopsRead(
  text: string,
  stored: Record<string, unknown> | undefined,
  customerNames: readonly string[],
): string {
  if (!stored) return text;
  const customer = stored['customer'];
  const mention =
    customer && typeof customer === 'object' ? (customer as { mention?: unknown }).mention : null;
  for (const raw of [...(typeof mention === 'string' ? [mention] : []), ...customerNames]) {
    if (!raw.includes('.') || raw.length > MAX_SUPPLIER_NAME) continue;
    const words = raw.match(/[\p{L}\p{N}]+/gu) ?? [];
    /* Two words at most ("Bola Ltd.", "Mama T."): a longer name read without its stops reaches the
     * older run-on recipient read ("… to B O Stores rent 5k" as one correction), which the stops kept
     * asked about (independent review of #449 at 16064c7), so it is left as it is. */
    if (words.length > 2 || !words.some((w) => /\p{L}/u.test(w))) continue;
    const trailing = /\.\s*$/u.test(raw) ? String.raw`([^\S\n]*\.)?` : '()';
    const name = new RegExp(
      String.raw`(?<![\p{L}\p{N}])${words.join(String.raw`(?:[^\S\n]*\.[^\S\n]*|[^\S\n]+)`)}${trailing}(?![\p{L}\p{N}])`,
      'giu',
    );
    text = text.replace(
      name,
      (whole: string, stop: string | undefined, at: number, all: string) => {
        const after = all.slice(at + whole.length);
        const before = all.slice(Math.max(0, at - 40), at);
        const ownStop =
          !stop ||
          /^[^\S\n]*(?:,|$|(?:not|instead[^\S\n]+of|rather[^\S\n]+than)(?![\p{L}\p{N}]))/iu.test(
            after,
          ) ||
          (/(?:^|[.!?;\n,])[^\S\n]*$/u.test(before) && /^[^\S\n]+\p{Ll}/u.test(after));
        const plain = whole
          .slice(0, whole.length - (stop?.length ?? 0))
          .replace(/[^\S\n]*\.[^\S\n]*/gu, ' ');
        return ownStop ? plain : `${plain}${stop}`;
      },
    );
  }
  return text;
}

export function correctionCarriesAnotherRecord(
  text: string,
  stored?: Record<string, unknown>,
  customerNames: readonly string[] = [],
): boolean {
  text = heldCustomerStopsRead(text, stored, customerNames);
  text = text.replace(PAYMENT_NOUN_OF, (_, verb: string) => {
    return PAYMENT_NOUN_VERB[verb.toLowerCase()] ?? verb;
  });
  /* With a space after it, so "paid=40k" is read as "paid 40k" and what follows is still read
   * (independent review of #449 at d1e098e). */
  text = text.replace(LABELLED_PAID, 'paid ');
  /* Only straight after a figure (the correcting pair's own, "… not 3. Payment received is 50k"):
   * a figureless record before the label ("… Sold hats to Ada. Payment received is 20k") is never
   * folded into the correction (independent review of #449 at 4db60df). */
  text = text.replace(LABELLED_RECEIVED, (label: string, at: number, whole: string) =>
    LABEL_AFTER_FIGURE.test(whole.slice(Math.max(0, at - 40), at)) ? 'received ' : label,
  );
  text = text.replace(PLACED_ORDER_FOR, 'ordered');
  ({ text, stored } = heldSupplierSetAside(text, stored));
  text = withoutUseFieldDirective(text);
  text = text
    .replace(LABEL_MARK_BEFORE_COLON, '$1')
    .replace(LABEL_BEFORE_DEBT, '$1 ')
    .replace(LABEL_BEFORE_FIGURE, '$1 ');
  /* Beside an expense, the merchant being charged is the expense's own spending ("No, I was charged
   * 6k not 5k", "they charged me 6k"; Codex on #449 at 6705f89), read as "spent". Anywhere else
   * "charged" is a sale's own verb and is read as before. */
  if (stored && draftKind(stored) === 'RecordExpense')
    text = text.replace(PASSIVE_CHARGE, 'I spent');
  text = withoutCommaBeforeOwnPurpose(text, stored);
  text = withoutUnchangedHeldLine(text, stored);
  text = withoutPartitiveOfHeld(text, stored);
  text = withoutPaymentForHeldGoods(text, stored);
  if (stored && (draftKind(stored) === 'RecordSale' || draftKind(stored) === 'RecordPayment'))
    if (
      /* A credit card is how it was paid, never a loan (Codex on #449 at 4db60df). */
      !/(?<![\p{L}\p{N}])(?:loan|gift|lent|lend|borrow\p{L}*|dash|credit(?![^\S\n]+card))(?![\p{L}\p{N}])/iu.test(
        text,
      ) &&
      (text.match(GAVE_MERCHANT) ?? []).length === 1
    )
      /* Not a loan or a gift, and not when something else was given too (independent review of
       * #449 at d1e098e). */
      text = text.replace(GAVE_MERCHANT, 'paid $1');
  if (carriesAnotherRecord(text, stored, customerNames)) return true;
  /* "Another 20k", "an extra 20k" after the correction is a second movement of money, whoever it is
   * from ("… not 30k and another 20k from Bola"; independent review of #449 at aae8dad). */
  if (anotherFigureAfterCorrection(text)) return true;
  /* A part payment or a quantity named in the corrected head (Codex on #449 at f6131e7) is one
   * correction only with nothing after the replaced figure: the trailing-record reader does not yet
   * see a record with no figure ("…, also bought rice", "… to Ada"), so these heads must not make that
   * reachable (independent review of #449 at f3e3029). */
  if (compoundPassiveWithMore(text, stored)) return true;
  if (newFormWithMore(text)) return true;
  return newHeadWithMore(text, stored);
}

/* How or when a payment was made, in a run ("cash", "by transfer", "yesterday", "in full"). */
const METHOD_RUN = (): string =>
  String.raw`(?:[^\S\n]+(?:cash|transfer|pos|already|in[^\S\n]+full|${PAYMENT_PART}|(?:in|by|via|through|with|using)[^\S\n]+${PAYMENT_CHANNEL}|${HEAD_PAYMENT_TIME})(?![\p{L}\p{N}]))+`;
/* A comma between a figure and how or when it was paid ("I paid 6k, cash"; Codex on #449 at
 * 2601444). */
let commaMethod: RegExp | null = null;
/* The correcting pair straight after a comma-led method, perhaps after a comma ("…, cash, not 5k").
 * Built when first read, after `CORRECTING_PAIR_SOURCE`'s words. */
let commaMethodPairSource: RegExp | null = null;
/* How or when the replaced figure was paid, straight after the correcting pair. */
let commaMethodOwnRun: RegExp | null = null;
const commaMethodPair = (): RegExp =>
  (commaMethodPairSource ??= new RegExp(
    String.raw`^[^\S\n]*,?[^\S\n]*${CORRECTING_PAIR_SOURCE().source}`,
    'iu',
  ));
/* The balance a payment leaves, straight after its method or its correcting pair. */
/* The balance may be written in words ("balance one hundred and thirty thousand", a voice
 * transcript's form), as `carriesAnotherRecord` reads it (Codex on #449 at b7ed937). */
const COMMA_METHOD_BALANCE = new RegExp(
  String.raw`^[\s,;.-]+(?:balance|remaining|outstanding|left)(?:\s+(?:is|of))?\s*(?:(?:₦|NGN|N)?\s*\d[\d,.]*(?:\s*[km](?![\p{L}\p{N}]))?|${WRITTEN_AMOUNT.source})(?:\s+(?:left|remaining|outstanding))?`,
  'iu',
);
/* A promise to pay or settle ("Bola will pay the balance tomorrow"; Codex on #449 at 2601444). */
const PROMISED_PAYMENT =
  /(?<![\p{L}\p{N}])(?:will|would|shall|go|gonna|going[^\S\n]+to)[^\S\n]+(?:pay|settle|clear)(?![\p{L}\p{N}])/giu;

/** Whether a comma before the record's own payment method, or a promise to pay the rest, has
 * anything after it: the trailing-record reader does not yet see a record with no figure ("…, cash
 * and bought rice", "… will pay the balance then I bought rice"), so these forms are one correction
 * only with nothing but how or when it was paid and a closing after them (independent review of #449
 * at 0afef4c). */
/* Further corrections of the draft's own named fields after a comma method's correction, each a
 * field label, its figure and its correcting pair ("…, cash, not 40k, price 60k not 50k"; Codex on
 * #449 at cc2a06d), at most four. The correcting pair is optional: the merchant need not repeat the
 * old value ("…, cash, discount 5k"; Codex on #449 at 0c3d668), and an unchanged field may be named
 * as such ("price is still 50k"; Codex on #449 at 09035ce). Only a named field: a payer, an item, a purpose or a bare figure
 * after it is still more. The figures themselves are the earlier figure gates'. Built when first
 * read, after `FIELD`. */
let fieldCorrectionsRun: RegExp | null = null;
/* No run of space may stand next to another that can take the same spaces, so a long run is read in
 * linear time (independent review of #449 at fb6d3e2; Codex on #449 at 09035ce). */
const FIGURE_RUN = String.raw`(?:(?:₦|NGN|N)[^\S\n]*)?\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?(?:[^\S\n]+naira)?`;
/* A unit word after a field's figure ("price 60k each", "60k per unit"; Codex on #449 at fc4f060):
 * the field's own figure, never another item ("60k per bag of rice" is still more). */
const FIGURE_UNIT = String.raw`(?:[^\S\n]+(?:each|apiece|per[^\S\n]+(?:unit|piece|item|one))(?![\p{L}\p{N}]))?`;
const namedFieldCorrections = (): RegExp =>
  (fieldCorrectionsRun ??= new RegExp(
    String.raw`^(?:[^\S\n]*(?:[,.;][^\S\n]*)?(?:(?:and|&)[^\S\n]+)?(?:the[^\S\n]+)?${FIELD}(?:[^\S\n]+(?:is|was)(?![\p{L}\p{N}]))?(?:[^\S\n]+still(?![\p{L}\p{N}]))?[^\S\n]*(?::[^\S\n]*)?${FIGURE_RUN}${FIGURE_UNIT}(?:[^\S\n]+(?:not|instead[^\S\n]+of|rather[^\S\n]+than)[^\S\n]+${FIGURE_RUN}${FIGURE_UNIT})?(?![\d,.]*\d)){1,4}`,
    'iu',
  ));

/* A sentence end straight after the comma-led method, and any space after it. */
const METHOD_SENTENCE_END = /^[^\S\n]*(?:[.!?](?!\d)|\n)\s*/u;
/* A word or mark that joins a second record or detail onto a sentence. */
const RESTATEMENT_JOINER =
  /[,;:&]|(?<![\p{L}\p{N}])(?:and|also|plus|then|additionally|another|more|again)(?![\p{L}\p{N}])/iu;
/** Whether what follows a comma-led method is the record itself restated in a sentence of its own,
 * and then nothing but a closing ("Sorry, Bola paid 40k, cash. Sold 4 caps at 40k to Bola"; Codex on
 * #449 at fd28d25): a new sentence that opens with its one record verb (perhaps after "I" or "we"),
 * states a figure and joins nothing to it. Whether that restatement is the draft's own (its customer,
 * its items, its figures) stays the main reader's and the figure gates' check, as for the same
 * message with no comma; a figureless record, someone else's, or anything joined to it is still
 * more. */
function restatedRecordSentence(rest: string): boolean {
  const end = METHOD_SENTENCE_END.exec(rest);
  if (!end) return false;
  const body = rest.slice(end[0].length);
  const stop = body.search(RECORD_SENTENCE_BREAK);
  const sentence = stop < 0 ? body : body.slice(0, stop);
  if (stop >= 0 && !onlyClosingLeft(body.slice(stop))) return false;
  if (!/\d/u.test(sentence) || RESTATEMENT_JOINER.test(sentence)) return false;
  const verbs = sentence.match(RECORD_VERB_AT) ?? [];
  if (verbs.length !== 1) return false;
  const opening = /^(?:(?:i|we)[^\S\n]+)?(\p{L}+)/iu.exec(sentence);
  return opening !== null && opening[1]!.toLowerCase() === verbs[0]!.toLowerCase();
}

function newFormWithMore(text: string): boolean {
  /* A figure in digits or in words ("six thousand, cash"), and a comma with or without a space
   * after it ("6k,cash"), as the corrected head reads them (independent review of #449 at
   * dff4793). */
  commaMethod ??= new RegExp(
    String.raw`(?:\d(?:[^\S\n]*[km](?![\p{L}\p{N}]))?|(?<![\p{L}\p{N}])(?:one|${NUMBER_WORD}))(?:[^\S\n]+naira)?[^\S\n]*,(${METHOD_RUN()})`,
    'giu',
  );
  text = text.replace(/,(?=\p{L})/gu, ', ');
  for (const m of text.matchAll(commaMethod)) {
    /* The correcting pair the method's figure replaces ("I paid 6k, cash, not 5k"; Codex on #449 at
     * 7290bf9) and the balance the payment leaves ("She paid 50k, cash, balance 110k", as
     * `PAYMENT_ONLY` reads it; Codex on #449 at d7da10c) are the payment's own, once each, in that
     * order. Anything else after them is still more. */
    /* The replaced figure may carry its own method or time ("…, cash, not 5k cash"; Codex on #449
     * at b7ed937), once, before the balance. */
    const rest = text
      .slice(m.index + m[0].length)
      .replace(commaMethodPair(), '')
      .replace((commaMethodOwnRun ??= new RegExp(`^${METHOD_RUN()}`, 'iu')), '')
      .replace(COMMA_METHOD_BALANCE, '')
      .replace(namedFieldCorrections(), '');
    if (!onlyClosingLeft(rest) && !restatedRecordSentence(rest)) return true;
  }
  const verb = new RegExp(RECORD_VERB_AT.source, 'iu');
  const method = new RegExp(METHOD_RUN(), 'giu');
  for (const m of text.matchAll(PROMISED_PAYMENT)) {
    /* The promise's own figure, once, straight after the verb ("Bola will pay 50k tomorrow"; Codex on
     * #449 at 1b6f6fc): any other figure or record verb after it is still more. */
    const rest = text
      .slice(m.index + m[0].length)
      .replace(
        /^[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?(?:[^\S\n]+naira)?/iu,
        ' ',
      )
      .replace(method, ' ');
    if (/\d/u.test(rest) || verb.test(rest)) return true;
  }
  return false;
}

/* A compound passive head ("6k has been paid", "6k was already paid"; Codex on #449 at 5ac1f9e). */
const COMPOUND_PASSIVE =
  /\d(?:[^\S\n]*[km](?![\p{L}\p{N}]))?(?:[^\S\n]+naira)?[^\S\n]+(?:(?:has|have|had)[^\S\n]+been|(?:is|was|were|are)[^\S\n]+already)[^\S\n]+\p{L}/iu;

/** Whether a compound passive head has anything but how it was paid after the last correcting pair:
 * those heads are one correction only with nothing after it, as `newHeadWithMore`'s heads are
 * (independent review of #449 at 352ba39). */
function compoundPassiveWithMore(text: string, stored?: Record<string, unknown>): boolean {
  if (!COMPOUND_PASSIVE.test(text)) return false;
  const last = lastCorrectingPair(text);
  if (last === 'ambiguous') return true;
  if (!last) return !compoundPassiveSole(text, stored);
  return !onlyClosingLeft(text.slice(last.index + last[0].length).replace(NEW_HEAD_METHOD, ''));
}

/* With no correcting pair, a compound passive head is one correction only as a plain restatement:
 * one figure, the participle, at most one purpose of up to three words after "on" or "for", how or
 * when it was paid, and a closing ("Sorry, 6k has been spent on fuel"; Codex on #449 at 0c3d668).
 * A joiner, a payee, a record verb or a second figure is still more. The purpose itself is the
 * ordinary restatement checks', as for "6k was spent on fuel". */
/* An expense draft's stored description as its words in order, matched whole from where it starts
 * (case aside, any run of space between its words). Null for any other draft. */
function storedExpensePurpose(stored?: Record<string, unknown>): RegExp | null {
  if (!stored || draftKind(stored) !== 'RecordExpense') return null;
  const description = stored['description'];
  /* The contract's 200-character limit: a longer one is never matched whole, so it cannot build an
   * oversized pattern (independent review of #449 at 07cad30). */
  if (typeof description !== 'string' || description.length > 200) return null;
  const parts = description.toLowerCase().split(/(\p{L}+)/u);
  if (parts.length < 3) return null;
  /* Its punctuation kept between its words ("fuel for the shop's generator", "fuel (generator)";
   * Codex on #449 at cae5c5d): a straight or curly apostrophe reads alike, a run of space as any
   * run, and a mark closing the description may close it in the message too. */
  const gap = (g: string): string =>
    g
      .trim()
      .split(/(\s+)/u)
      .map((piece) =>
        /^\s+$/u.test(piece)
          ? String.raw`[^\S\n]+`
          : [...piece]
              .map((c) =>
                /['\u2019]/u.test(c) ? "['\u2019]" : c.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'),
              )
              .join(''),
      )
      .join('');
  let source = '';
  for (let i = 1; i < parts.length; i += 2) {
    if (i > 1) {
      const between = parts[i - 1]!;
      source += /^\s+$/u.test(between)
        ? String.raw`[^\S\n]+`
        : String.raw`[^\S\n]*${gap(between)}[^\S\n]*`;
    }
    source += parts[i]!.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  }
  const closing = parts.at(-1)!.trim();
  if (closing !== '') source += String.raw`(?:[^\S\n]*${gap(closing)})?`;
  return new RegExp(String.raw`^${source}(?![\p{L}\p{N}])`, 'iu');
}
const COMPOUND_PASSIVE_SOLE_JOINER =
  /^(?:and|also|then|plus|but|to|from|with|by|via|through|using|in)$/iu;
const COMPOUND_PASSIVE_SOLE = new RegExp(
  String.raw`^\p{L}+(?:[^\S\n]+(?:on|for)[^\S\n]+(\p{L}+(?:[^\S\n]+\p{L}+){0,3}))?`,
  'iu',
);
function compoundPassiveSole(text: string, stored?: Record<string, unknown>): boolean {
  const m = COMPOUND_PASSIVE.exec(text);
  if (!m) return false;
  /* One figure in the message: the head's own. */
  if ((text.match(/\d[\d,.]*/gu) ?? []).length !== 1) return false;
  const rest = text.slice(m.index + m[0].length - 1);
  if (!COMPOUND_PASSIVE_SOLE.test(rest)) return false;
  /* The participle itself ("spent", "paid") is the head's own verb; any record verb after it is
   * more, though how it was paid ("by transfer") is no record of its own. */
  const participle = /^\p{L}+/u.exec(rest)?.[0].length ?? 0;
  if (onlyClosingLeft(rest.slice(participle).replace(NEW_HEAD_METHOD, ''))) return true;
  /* The purpose is the shortest run of its words with only how it was paid and a closing after it
   * ("6k has been spent on fuel by transfer", "on fuel in cash"; Codex on #449 at 6705f89): a method
   * the purpose would otherwise swallow is the payment's own, never a joiner. */
  const lead = /^[^\S\n]+(?:on|for)[^\S\n]+(?:the[^\S\n]+)?/iu.exec(rest.slice(participle));
  if (!lead) return false;
  let at = participle + lead[0].length;
  /* The expense's own stored purpose, whole and of any length, is the head's own ("6k has been spent
   * on fuel for the office generator"; Codex on #449 at c8ebca7): only how it was paid and a closing
   * may follow it. Any other purpose keeps the three-word limit below. */
  const purpose = storedExpensePurpose(stored);
  /* Only spending reaches that purpose: money received, refunded or lent beside an expense may be a
   * record of its own (independent review of #449 at 29fb425). */
  if (purpose && /^(?:spent|paid)$/iu.test(rest.slice(0, participle))) {
    const own = purpose.exec(rest.slice(at));
    if (own && onlyClosingLeft(rest.slice(at + own[0].length).replace(NEW_HEAD_METHOD, '')))
      return true;
  }
  for (let n = 0; n < 3; n += 1) {
    const word = /^\p{L}+/u.exec(rest.slice(at));
    if (!word || COMPOUND_PASSIVE_SOLE_JOINER.test(word[0]) || COMMA_LABEL_VERB.test(word[0]))
      return false;
    at += word[0].length;
    if (onlyClosingLeft(rest.slice(at).replace(NEW_HEAD_METHOD, ''))) return true;
    const gap = /^[^\S\n]+/u.exec(rest.slice(at));
    if (!gap) return false;
    at += gap[0].length;
  }
  return false;
}

/* The corrected heads added in the f6131e7 round: a part-payment qualifier anywhere in the message
 * (before a comma, "and not" or "instead of" too; re-review of #449 at 8025d06), or a quantity label
 * as the subject. */
const NEW_HEAD = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:${PAYMENT_PART}|(?:quantity|qty|number|count)(?:[^\S\n]+of[^\S\n]+\p{L}+)?[^\S\n]+\p{L}+[^\S\n]+(?:was|were|is|are))(?![\p{L}\p{N}])`,
  'iu',
);

/* A correcting pair: "not", "instead of" or "rather than", past one word that only points at its
 * figure ("not the 30k"; Codex on #449 at e28c3cd; never "paid" or "was", so "Ada has not paid 20k"
 * stays a record after it, independent review of #449 at 352ba39), then a figure in
 * digits or in words ("not thirty thousand", "not three"; re-review of #449 at cfd7e5c). Built when first read, after
 * `NUMBER_WORD`. */
let correctingPair: RegExp | null = null;
const CORRECTING_PAIR_SOURCE = (): RegExp =>
  (correctingPair ??= new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:not|instead[^\S\n]+of|rather[^\S\n]+than)(?:[^\S\n]+(?:the|that|this))?[^\S\n]+(?:(?:₦|NGN|N)?[^\S\n]*\d[\d,.]*(?:[^\S\n]*[km](?![\p{L}\p{N}]))?|(?:one|${NUMBER_WORD})(?:[^\S\n]+(?:one|${NUMBER_WORD}|k))*(?![\p{L}\p{N}]))(?:[^\S\n]+naira)?`,
    'giu',
  ));

/* Any pair with up to two words that point at its figure, "paid", "was" and "it" too ("not paid
 * 30k"). Never read as the correcting pair ("Ada has not paid 20k" is a record), only to see one. */
let pointedPair: RegExp | null = null;
const POINTED_PAIR_SOURCE = (): RegExp =>
  (pointedPair ??= new RegExp(
    CORRECTING_PAIR_SOURCE().source.replace(
      String.raw`(?:[^\S\n]+(?:the|that|this))?`,
      String.raw`(?:[^\S\n]+(?:the|that|this|it|its|it's|was|paid)(?![\p{L}\p{N}])){0,2}`,
    ),
    'giu',
  ));

/** The last correcting pair, or `ambiguous` when a pair with another pointing word ("not paid 30k",
 * "not it 30k") stands after it, or with none before it: which figure is corrected cannot then be
 * read, so the caller asks (independent re-review of #449 at 2a7361b). */
function lastCorrectingPair(text: string): RegExpExecArray | 'ambiguous' | undefined {
  const last = [...text.matchAll(CORRECTING_PAIR_SOURCE())].at(-1);
  const pointed = [...text.matchAll(POINTED_PAIR_SOURCE())].at(-1);
  if (pointed && (!last || pointed.index > last.index)) return 'ambiguous';
  return last;
}

/** Whether one of those heads stands before the last correcting "not <figure>" ("instead of" and
 * "rather than" too) and anything but punctuation or a closing follows it. A part payment after the
 * correction ("No, 60k not 50k. I paid 40k deposit") is read as before. */
let figureUnitLead: RegExp | null = null;
let fieldBeforePair: RegExp | null = null;
/* A named field and its figure, then the start of its correcting pair, at the end of the text. */
const namedFieldBeforePair = (): RegExp =>
  new RegExp(
    String.raw`(?<![\p{L}\p{N}])${FIELD}(?:[^\S\n]+(?:is|was)(?![\p{L}\p{N}]))?(?:[^\S\n]+still(?![\p{L}\p{N}]))?[^\S\n]*(?::[^\S\n]*)?${FIGURE_RUN}${FIGURE_UNIT}[^\S\n]*$`,
    'iu',
  );
function newHeadWithMore(text: string, stored?: Record<string, unknown>): boolean {
  if (!NEW_HEAD.test(text)) return false;
  const last = lastCorrectingPair(text);
  if (last === 'ambiguous') return true;
  if (!last || !NEW_HEAD.test(text.slice(0, last.index))) return false;
  /* How the replaced payment was made is that payment's own ("No, Bola paid 40k deposit not 30k
   * cash"; Codex on #449 at 4449a0e); a party, a purpose or another instruction after it is not. */
  /* So is the balance it leaves ("No, Bola paid 40k deposit not 30k, balance 110k"; Codex on #449
   * at 2dba92a), once, after its method, as the same payment without "deposit" reads it. */
  /* A unit word after the replaced figure is that figure's own when the pair corrects a named field
   * ("… price 60k not 50k each"; Codex on #449 at fc4f060). After a payment's pair it may spread the
   * payment over several payers ("Bola and Ada paid 40k deposit not 30k each"), so there it is still
   * more (independent review of #449 at e9e877d). Only the text just before the pair is read. */
  let rest = text.slice(last.index + last[0].length);
  if (
    (fieldBeforePair ??= namedFieldBeforePair()).test(
      text.slice(Math.max(0, last.index - 120), last.index),
    )
  )
    rest = rest.replace((figureUnitLead ??= new RegExp(`^${FIGURE_UNIT}`, 'iu')), '');
  rest = rest.replace(NEW_HEAD_METHOD, '').replace(COMMA_METHOD_BALANCE, '');
  /* The sale's own delivery fee named again, once, after it, at the figure the draft holds ("No, Bola
   * paid 40k deposit not 30k. Delivery fee 5k"; Codex on #449 at 581d12b), as the main reader reads
   * it beside a sale that holds one (`holdsDeliveryFee`). A fee the draft does not hold, another
   * figure for it ("Delivery fee 8k"; independent review of #449 at fb6d3e2), a second one or
   * anything after it is read as before. */
  const heldFee = Number(stored?.['deliveryFee'] ?? 0);
  const fee = heldFee > 0 ? HELD_DELIVERY_CLAUSE.exec(rest) : null;
  if (fee && figureKobo(fee[1]!.replace(/\s+/gu, '')) === Math.round(heldFee * 100))
    rest = rest.slice(fee[0].length);
  /* The draft's own named fields after it, as after a comma-led method ("… deposit not 30k, price
   * 60k", "price is still 50k"; Codex on #449 at 09035ce), at most four. Their figures are the
   * earlier figure gates'; a payer, an item, a purpose or anything else after them is still more. */
  /* A delivery fee is read only as above, at the figure the draft holds: another figure for it is
   * still asked about (independent review of #449 at fb6d3e2). */
  const fields = namedFieldCorrections().exec(rest);
  if (fields && !/(?<![\p{L}\p{N}])(?:delivery|shipping)(?![\p{L}\p{N}])/iu.test(fields[0]))
    rest = rest.slice(fields[0].length);
  /* A clause that only says one of the draft's fields stays as it was ("… not 10. Price unchanged",
   * "Same price"; Codex on #449 at 685b20d), as the main reader reads it (`UNCHANGED_FIELD_CLAUSE`),
   * at most twice. A figure, party, item or record in or after it is still more. */
  for (let i = 0; i < 2; i++) {
    const clause = UNCHANGED_CLAUSE_LEAD.exec(rest);
    if (!clause || !UNCHANGED_FIELD_CLAUSE.test(clause[1]!)) break;
    rest = rest.slice(clause[0].length);
  }
  /* The record's own payment in a clause of its own after it ("… not 10. I paid 40k cash", "Paid in
   * cash"; Codex on #449 at bcf6754), as the main reader leaves it beside a sole correction
   * (`ownPaymentClause`) and then reads its figure against the draft's. Only the merchant's own or a
   * subjectless payment, once: a third party's ("She paid 40k", "Ade paid 40k"), a payee, a purpose
   * or anything after it is still more. */
  /* A comma or point between digits is the figure's own ("I paid 40,000 cash", "40000.00"; Codex on
   * #449 at 15f479f). A pronoun paying is the customer's beside a sale or a customer's payment, where
   * money comes in ("She paid 40k cash"; Codex on #449 at 15f479f); beside a purchase or an expense
   * it is a third party's and still more. */
  const payment = OWN_PAYMENT_CLAUSE_LEAD.exec(rest);
  const moneyIn =
    stored !== undefined && OWN_PAYMENT_VERBS[draftKind(stored) ?? ''] === PAYMENT_VERB;
  if (
    payment &&
    (moneyIn || !/^\s*(?:she|he|they)(?![\p{L}\p{N}])/iu.test(payment[1]!)) &&
    ownPaymentClause(payment[1]!)
  )
    rest = rest.slice(payment[0].length);
  return !onlyClosingLeft(rest);
}

/* The next clause after punctuation, up to the next stop or comma (read by `newHeadWithMore`). */
const UNCHANGED_CLAUSE_LEAD = /^[\s.,;:]+([^.,;:!?\n]+)/u;

/* The same, with a comma or point between digits read as the figure's own ("I paid 40,000.00 cash"). */
const OWN_PAYMENT_CLAUSE_LEAD = /^[\s.,;:]+((?:[^.,;:!?\n]|(?<=\d)[.,](?=\d))+)/u;

/* A delivery fee clause straight after the replaced figure ("… not 30k. Delivery fee 5k"), its figure
 * captured. Each run of space stands where no other run can take it, so a long run is read in linear
 * time (independent review of #449 at fb6d3e2). */
const HELD_DELIVERY_CLAUSE =
  /^[\s.,;]+(?:and[^\S\n]+)?(?:the[^\S\n]+)?(?:delivery|shipping)(?:[^\S\n]+(?:fee|fees|charge|charges|cost)(?![\p{L}\p{N}]))?(?:[^\S\n]+(?:is|was)(?![\p{L}\p{N}]))?[^\S\n]*(?::[^\S\n]*)?((?:(?:₦|NGN|N)[^\S\n]*)?\d[\d,]*(?:\.\d+)?(?:[^\S\n]*[km](?![\p{L}\p{N}]))?)(?:[^\S\n]+naira)?(?![\p{L}\p{N}])/iu;

/* A payment method straight after the replaced figure ("cash", "by transfer", "with her card"), or
 * when it was paid ("… upfront not 30k on Monday"; Codex on #449 at c49d976), as a corrected head
 * reads either (`HEAD_TIME_TAIL`). */
const NEW_HEAD_METHOD = new RegExp(
  String.raw`^(?:[^\S\n]+(?:cash|transfer|pos|(?:in|by|via|through|with|using)[^\S\n]+${PAYMENT_CHANNEL}|${HEAD_PAYMENT_TIME}))+(?![\p{L}\p{N}])`,
  'iu',
);

/* A word that adds a figure of its own, then that figure ("another 20k", "an extra ₦20,000"). */
const ANOTHER_FIGURE =
  /(?<![\p{L}\p{N}])(?:another|extra|additional|further)[^\S\n]+(?:₦|NGN|N)?[^\S\n]*\d/iu;

/** Whether the text after the last correcting "not <figure>" ("instead of", "rather than") adds a
 * figure of its own. */
function anotherFigureAfterCorrection(raw: string): boolean {
  /* Each run of space read as one, and the correcting pairs scanned only when such a figure is there
   * at all, so a long run of spaces is never rescanned (CI on #449 at a704d5a). */
  const text = raw.replace(/[^\S\n]+/gu, ' ');
  if (!ANOTHER_FIGURE.test(text)) return false;
  const last = lastCorrectingPair(text);
  if (last === 'ambiguous') return true;
  return !!last && ANOTHER_FIGURE.test(text.slice(last.index + last[0].length));
}

function carriesAnotherRecord(
  text: string,
  /* The waiting draft's command, whose unchanged figures a restated record may repeat. */
  stored?: Record<string, unknown>,
  /* The names this message gives the draft's own customer (its token's display values), so "no, Ada
   * paid 150k not 180k" is that customer's payment (CI on #449 at 77c1e6d). */
  customerNames: readonly string[] = [],
): boolean {
  /* Each run of space read as one (a line break kept as one), so no pattern below scans the same
   * space twice (Codex on #449 at db2bc8a and d8295da). */
  /* A message this long is no plain correction: asked about at once, so no reader below runs on
   * unbounded text (Codex on #449 at 8ece022; a WhatsApp text is at most 4,096 characters). */
  if (text.length > MAX_OTHER_RECORD_TEXT) return true;
  /* Read every run of space as one before any reader below, the customer-name readers included: a
   * long run of spaces made them quadratic (CI on #449 at 44d3808). */
  text = text.replace(/\s+/gu, (space) => (space.includes('\n') ? '\n' : ' '));
  /* A channel used "to pay" is how that payment was made, so its payer stands before the channel
   * ("Ada is using transfer to pay 40k" is read as "Ada pay 40k"; bounded review of #449 at
   * e354c3a: "to" ended the payer, so another party's payment was not counted). */
  text = text.replace(PAYMENT_CHANNEL_TO, '$1');
  /* A contracted subject reads as spelt out everywhere below ("I've paid in full" as "I have paid in
   * full"; Codex on #449 at 8d94cb5), as the payment readers already read it. */
  text = expandContractedAuxiliary(text);
  /* "And not" straight before a figure is the correcting pair itself ("No, I spent 6k on fuel and not
   * 5k" reads as "… on fuel not 5k"; Codex on #449 at 0d98b57), never a joiner of another record.
   * Any other "and" in the message is still read as one. */
  text = text.replace(AND_NOT_BEFORE_FIGURE, ' not');
  /* The merchant who "got" money with a money figure received it ("No, I got 50k from Bola not 40k"
   * reads as "I received 50k from Bola not 40k"; Codex on #449 at 0d98b57), so its source and
   * direction are checked as any receipt's. Only after "I" or "we" and before a money figure: goods
   * ("got 5 bags") and anyone else's "got" are read as before. */
  text = text.replace(MERCHANT_GOT_MONEY, '$1$2received');
  /* A stance adverb before a payment verb states nothing ("Bola actually paid 30k" reads as "Bola
   * paid 30k", "she has really settled it" as "she has settled it"; Codex on #449 at e27d18b), so every
   * reader below sees the payer as it sees one without it (independent review of #449 at e88a8a4). */
  text = text.replace(STANCE_BEFORE_PAYMENT, '');
  /* The held customer's own name contracted before a payment participle ("Bola's paid 50k") is
   * "Bola has paid", as "she's paid" already is (Codex on #449 at e4b2832). Anyone else's
   * contraction is left as it is, so still read as another party. */
  if (stored) text = heldNameAuxiliaryExpanded(text, heldRecord(stored, customerNames).party);
  const named = stored
    ? heldNamesWithVerbsFused(text, withCorrectedCustomer(text, heldRecord(stored, customerNames)))
    : null;
  const numbered = named ? heldPartiesWithDigitsFused(named.text, named.record) : null;
  if (numbered) text = numbered.text;
  /* One clause ending at its only correcting phrase's figure (see `HeldRecord.soleCorrection`). */
  /* A decimal point inside a figure ("6.5k") ends no clause, as `RECORD_SENTENCE_BREAK` (Codex on #449
   * at f12d1c8). */
  /* Written amounts read as figures first, so a sole correction may end at one ("not five thousand";
   * Codex on #449 at 16a35b1). A joining "and" before that reading still rules a sole correction out:
   * "six thousand and two thousand" would otherwise be read as one figure (independent review of #449
   * at e35626b). */
  /* A payment-method follow-up joined by "and" or a comma at the message's end reads as its own
   * sentence ("… not 5k and paid in cash" as "… not 5k. paid in cash"), as that sentence is already
   * read (Codex on #449 at be7468b). Only a follow-up with no figure, party or purpose is moved. */
  text = methodFollowUpAsSentence(text);
  const joinedBeforeFigures = /(?<![\p{L}\p{N}])and(?![\p{L}\p{N}])/iu.test(text);
  text = writtenAmountsAsFigures(
    text.replace(/\s+/gu, (space) => (space.includes('\n') ? '\n' : ' ')),
    numbered?.record.party,
    numbered?.record.words,
    numbered?.record.names,
  );
  /* A closing that states nothing after the correction ("… not 5k. Thanks", ", please") leaves it
   * one correction (Codex on #449 at 1a8f588). */
  /* Read only in the message's last characters, so a long run of punctuation is never rescanned. */
  const closing = CORRECTION_CLOSING.exec(text.slice(-64))?.[0].length ?? 0;
  const messageClauses = text
    .slice(0, text.length - closing)
    .split(/[;!?\n]|\.(?!\d)/u)
    .filter((clause) => clause.trim() !== '');
  /* A later clause that is only a payment, with no party or purpose of its own ("I paid 6k cash"),
   * leaves the correction sole (Codex on #449 at 970df5a): that payment is still read on its own
   * below, as the record's payment or another record. */
  const soleCorrection =
    !joinedBeforeFigures &&
    messageClauses.length >= 1 &&
    plainCorrectionClause(messageClauses[0]!, numbered?.record.figures ?? null) &&
    messageClauses
      .slice(1)
      .every(
        (clause) =>
          ownPaymentClause(clause) ||
          UNCHANGED_FIELD_CLAUSE.test(clause) ||
          heldFieldCorrectionClause(clause, stored ?? null),
      );
  const record = numbered ? { ...numbered.record, soleCorrection } : null;
  /* "Also" or "plus" opening a correction of the draft's own named field ("Also delivery fee 4k not
   * 3k" beside a sale holding a ₦3,000 delivery fee) adds no record: read as that correction alone
   * (Codex on #449 at e146754). */
  if (stored) text = withoutAdditiveFieldCorrections(text, stored);
  /* A word that adds a record ("also sold 3 caps", "another 10") never restates the draft. */
  /* Its words always; its figures only where nothing says another record is added. */
  const wordsOnly = record && { ...record, figures: null };
  const held = record && !ADDS_ANOTHER_RECORD.test(text) ? record : wordsOnly;
  if (record && replacedCustomerPays(text, record)) return true;
  const phrases = [...text.matchAll(CORRECTING_PHRASE)];
  /* A bare count joined by "and" after the correcting phrase's figure ("… not 50k and 6", "and half
   * a dozen") adds goods of its own: another record (independent review of #449 at 9cc1112). */
  if (AND_FIGURE_AFTER_CORRECTION.test(text)) return true;
  /* After a correction, a clause opened by "separately", "also", "in addition" with an amount of its
   * own, a figure or a share ("Separately, fuel 6k cash", "Separately, Bola paid the rest"), is
   * another record, verb or none (Codex on #449 at 74f4334). */
  /* With no correcting phrase, after the correction's first record or from the start ("Sorry, bought
   * fuel for 6k. Separately, fuel 6k cash"; Codex on #449 at 43365f6). */
  const separateFrom = phrases[0]?.index ?? recordSegments(text)[0]?.index ?? 0;
  if (SEPARATE_CLAUSE.test(text.slice(separateFrom))) return true;
  if (TRAILING_ADDITION.test(text.slice(separateFrom))) return true;
  /* A known kind with no payment of its own (a stock adjustment) takes none: a payment beside it is
   * another record ("No, quantity was 4000. Paid 3000 cash"; CodeRabbit on #449 at 46023f2). */
  const ownPayment = record ? (record.paymentVerb ?? (record.ownVerb ? NO_PAYMENT : null)) : null;
  if (phrases.length === 0) {
    /* The waiting draft restated whole, then its customer changed in a clause of its own ("Sorry,
     * sold 3 caps at 40k. Change customer to Ada"): one correction (Codex on #449 at 9ffd652). Any
     * other record before the change ("Sorry, spent 40k on diesel. Change customer to Ada") is not
     * the draft restated, and stays counted below. */
    if (held?.figures && trailingNameCorrection(text)) {
      /* Split where `trailingNameCorrection` does, "and" and "then" included, so a change joined by
       * a conjunction ("sold 3 caps at 40k and change customer to Ada") is set aside as one after a
       * full stop is (Codex on #449 at 0199d2a). */
      const withoutChange = text
        .split(/(?<=[.;,!?\n])|(?=[^\S\n]+(?:and|then)(?![\p{L}\p{N}]))/iu)
        .filter((clause) => !nameChangeAlone(clause, held))
        .join('');
      if (withoutChange !== text && restatesDraft(withoutChange.replace(/[\s.,;:!?]+$/u, ''), held))
        return false;
    }
    /* A figure before the first record verb, not that verb's own passive figure, is the correction's
     * own clause ("No, fuel was 6k. Paid 6k for diesel as well"; Codex on #449 at a903344). */
    const first = recordSegments(text)[0];
    const lead = first ? text.slice(0, first.index) : '';
    /* Only the figure of a passive clause right before the verb is that verb's own; a figure in an
     * earlier clause is still the correction's ("No, fuel was 6k. 6k was spent on diesel";
     * CodeRabbit on #449 at 77c1e6d). */
    /* So is a correction of a name alone ("No, it was Ada not Bola. Spent 50k on diesel"; Codex on
     * #449 at 3444bd9). */
    const leadClause =
      first &&
      (/\d/u.test(withoutPartyNames(lead, record?.party).replace(PASSIVE_FIGURE, '')) ||
        NAME_CORRECTION.test(lead) ||
        trailingNameCorrection(text.slice(first.index)) ||
        trailingFigureCorrection(text.slice(first.index), restatesOwnRecord(lead, first, record)))
        ? 1
        : 0;
    /* Its own payment may follow it ("No, price was 50k, Bola paid 40k cash"; Codex on #449 at
     * 77c1e6d). */
    /* A waiting payment corrected by that clause is itself the record's one payment: another
     * payment after it is another record ("Sorry, amount was 60k. Bola paid 50k cash"; Codex on
     * #449 at 46023f2). */
    const leadPaid = leadClause === 1 && !!stored && draftKind(stored) === 'RecordPayment';
    /* A verbless record after the clause that carries the correction's first figure ("No, fuel was
     * 6k. Diesel 6k cash"; CodeRabbit on #449 at 92811e4), as after a correcting phrase. */
    if (record) {
      const figure = /\d/u.exec(text);
      const rest = figure ? text.slice(figure.index) : '';
      const cut = /[.;!?\n,]|(?<![\p{L}\p{N}])(?:and|plus)(?![\p{L}\p{N}])/iu.exec(
        rest.replace(/^[\d,.]+/u, (digits) => ' '.repeat(digits.length)),
      );
      /* After a restated record ("Sorry, sold 4 caps at 50k to Bola, delivery charge 5k") one
       * delivery clause is its own field; any other verbless record after it is still another
       * ("No, sold 4 caps at 40k to Bola. Diesel 40k"; Codex on #449 at 7c1e6f0). */
      const restatedHead =
        !!cut && recordSegments(text.slice(0, (figure?.index ?? 0) + cut.index)).length > 0;
      if (
        cut &&
        verblessOtherItem(
          rest.slice(cut.index + cut[0].length),
          restatedHead ? { ...record, holdsDeliveryFee: true } : record,
        )
      )
        return true;
      /* A correction of a name alone carries no figure: a verbless record in the clause after it is
       * still another ("No, it was Ada not Bola. Diesel 40k"; Codex on #449 at 9adb29c). */
      const named = NAME_CORRECTION.exec(text.slice(0, figure?.index ?? text.length));
      if (named) {
        const after = text.slice(named.index + named[0].length);
        const end = /[.;!?\n,]|(?<![\p{L}\p{N}])(?:and|plus|then)(?![\p{L}\p{N}])/iu.exec(after);
        if (
          end &&
          recordSegments(text.slice(0, named.index + named[0].length + end.index)).length === 0 &&
          verblessOtherItem(after.slice(end.index + end[0].length), record)
        )
          return true;
      }
    }
    return (
      leadClause +
        recordsStated(
          text,
          leadClause === 1,
          ownPayment,
          held,
          {
            paid: leadPaid,
            party: record?.party ?? null,
            holdsDiscount: record?.holdsDiscount ?? true,
          },
          '',
        ) >
      1
    );
  }
  /* A corrected payment head ("Bola paid 60k not 50k") is the record's one payment: a payment after
   * it is another (Codex on #449 at f61e3b6). The allowance is shared by every part of the message. */
  const payment = {
    paid: false,
    party: record?.party ?? null,
    holdsDiscount: record?.holdsDiscount ?? true,
    words: record?.words ?? null,
  };
  for (let i = 0; i < phrases.length; i += 1) {
    const start = i === 0 ? 0 : phrases[i - 1]!.index + phrases[i - 1]![0].length;
    const head = recordSegments(text.slice(start, phrases[i]!.index)).at(-1);
    /* A settled head is that payment too ("Bola settled 50k not 40k"; Codex on #449 at 637ad46). */
    if (!head || !(PAYMENT_VERB.test(head.verb) || SETTLES.test(head.verb))) continue;
    /* Collecting the held goods is the purchase itself, never its payment, at a corrected head too
     * ("No, collected 10 ankara for 60k not 50k. I paid 50k not 40k"; Codex on #449 at dbbe2ad). */
    if (collectsHeldGoods(head.verb, head.text, held)) continue;
    /* A second corrected payment head is a second payment ("No, Bola paid 60k not 50k. Then paid
     * 50k not 40k"; Codex on #449 at 3cbdce6). */
    if (payment.paid) return true;
    payment.paid = true;
  }
  /* A waiting payment is itself the payment: one after its correction is another ("No, 60k not 50k.
   * Then she paid 50k cash"; Codex on #449 at aeea6c2). */
  /* After a leading negation ("No, not 50k, Bola paid 60k"; Codex on #449 at a903344) the payment
   * that follows is the replacement itself. */
  if (
    stored &&
    draftKind(stored) === 'RecordPayment' &&
    /\d/u.test(text.slice(0, phrases[0]!.index))
  )
    payment.paid = true;
  /* After each correcting phrase, up to the next one or the end. Before a next one, the last verb
   * may open that correction ("price 60k not 50k, she paid 50k not 40k", Codex on #449 at a90eef3). */
  /* The correcting phrases whose head was taken as the record's own corrected payment. */
  const paymentHeads = new Set<number>();
  for (let i = 0; i < phrases.length; i += 1) {
    const from = phrases[i]!.index + phrases[i]![0].length;
    const to = i + 1 < phrases.length ? phrases[i + 1]!.index : text.length;
    let slice = text.slice(from, to);
    if (
      paymentHeads.has(i) &&
      ownPayment === PAYMENT_VERB &&
      partyAfterCorrection(slice, record?.party, text)
    )
      return true;
    /* Or a purpose of its own ("I paid 6k not 5k for diesel"; Codex on #449 at 64db4bd). */
    if (paymentHeads.has(i) && purposeAfterCorrection(slice, record)) return true;
    if (i + 1 < phrases.length) {
      const last = recordSegments(slice).at(-1);
      /* Only a record restated before the first correcting phrase may repeat the draft's figures;
       * after one, a second record whose figures match the draft's would be waved through
       * (independent review of #449 at af6baf7). */
      if (
        last &&
        headSubject(slice.slice(0, slice.length - last.text.length), record, last.verb) &&
        /* "Also, I bought 12 ankara, not 10" adds a record (CodeRabbit on #449 at 77c1e6d). */
        !ADDS_ANOTHER_RECORD.test(slice.slice(0, slice.length - last.text.length)) &&
        /* A payment to someone else is not the record's own ("Bola paid him 50k not 40k"). */
        !payeeElsewhere(last.text, ownPayment) &&
        /* Nor the held customer's, when the message restates the sale to another customer ("No,
         * sold 3 caps at 50k not 40k to Ada. Bola paid 50k not 40k"; Codex on #449 at 9e8baf0). */
        !heldPayerRestatedElsewhere(
          slice.slice(0, slice.length - last.text.length),
          last.verb,
          record,
          text,
        ) &&
        opensNextCorrection(
          last.text,
          wordsOnly,
          customerSubject(slice.slice(0, slice.length - last.text.length), record, last.verb),
        )
      ) {
        slice = slice.slice(0, slice.length - last.text.length);
        if (PAYMENT_VERB.test(last.verb) || SETTLES.test(last.verb)) paymentHeads.add(i + 1);
      }
    }
    /* The waiting record denied after the correction ("No, 4 not 3. I never sold 3 caps") states
     * none, as before it (Codex on #449 at 6cc5c40). Its party, words and discount are the ones
     * `payment` already carries; `deniesDraft` sets aside only a negated verb with the draft's own
     * figures, so every positive record after the correction is still counted. */
    if (recordsStated(slice, true, ownPayment, held, payment, null, text) > 0) return true;
  }
  /* Before the first one, a whole sentence that states a record. The sentence the correction itself
   * opens in may carry its own verb ("No, she paid 60k not 50k"), but no record before that one
   * ("Sorry, paid 6k for diesel, the fuel was 6k not 5k", independent review of #449 at f7445d1). */
  const sentences = text.slice(0, phrases[0]!.index).split(RECORD_SENTENCE_BREAK);
  let opening = sentences.pop() ?? '';
  const openingStarts = sentences.length === 0;
  let last = recordSegments(opening).at(-1);
  /* A passive head names its figure before the verb ("No, 6k was paid not 5k", "No, 6k was spent on
   * fuel not 5k"; Codex on #449 at 2c5b7a9): read as the same head with the figure after its verb
   * ("paid 6k", "spent 6k on fuel"), so it is held to every rule an active head is. */
  if (last && !/\d/u.test(last.text)) {
    const before = opening.slice(0, opening.length - last.text.length);
    const passive = PASSIVE_HEAD.exec(before);
    /* Only when no other figure stands before it: "No, 6k and 3k was paid not 5k" states two
     * figures, so it is read as it was, and asked about (independent review of #449 at 0008d64). */
    if (passive && !/\d/u.test(before.slice(0, passive.index + passive[1]!.length))) {
      const rest = last.text.slice(last.verb.length);
      opening = `${before.slice(0, passive.index)}${passive[1]}${last.verb} ${passive[2]}${rest}`;
      last = { ...last, text: `${last.verb} ${passive[2]}${rest}` };
    }
  }
  let paymentHead = false;
  if (
    last &&
    headSubject(opening.slice(0, opening.length - last.text.length), record, last.verb) &&
    /* "Separately, I paid 6k not 5k" adds a record (CodeRabbit on #449 at 25009bf). */
    !ADDS_ANOTHER_RECORD.test(opening.slice(0, opening.length - last.text.length)) &&
    !payeeElsewhere(last.text, ownPayment) &&
    opensNextCorrection(
      last.text,
      held,
      customerSubject(opening.slice(0, opening.length - last.text.length), record, last.verb),
    )
  ) {
    opening = opening.slice(0, opening.length - last.text.length);
    paymentHead = PAYMENT_VERB.test(last.verb) || SETTLES.test(last.verb);
  }
  /* The waiting record restated whole in the sentence its payment is corrected in ("Sorry, bought
   * 10 ankara for 50k, paid 50k not 40k"; Codex on #449 at 4185f07) is that record, not another. */
  /* Its payer belongs to that payment's head, not to the restated record ("Sorry, bought 10 ankara
   * for 50k, I paid 50k not 40k"; Codex on #449 at 7930836): the merchant on money going out, the
   * customer on money coming in. Any other payer is left on the record, which then restates nothing. */
  /* The merchant also receives or collects a sale's payment ("I received 50k not 40k"; Codex on #449
   * at 995b13d). */
  if (paymentHead && last) {
    const merchantPays = held?.paymentVerb === MONEY_OUT || MERCHANT_RECEIVES.test(last.verb);
    const before = opening;
    opening = opening.replace(merchantPays ? PAYER_OUT : PAYER_IN, '');
    /* The sale's own customer as the payer ("to Bola, Bola paid 50k not 40k"; Codex on #449 at
     * dc533e9), with any auxiliary. */
    const named = payerSpan(before);
    if (opening === before && !merchantPays && isParty(named.words, held?.party))
      opening = before.slice(0, named.index);
  }
  /* Its payer or payee may follow the correcting phrase too ("No, I received 50k not 40k from Ada";
   * Codex on #449 at f95dd93). */
  if (
    paymentHead &&
    ownPayment === PAYMENT_VERB &&
    partyAfterCorrection(
      text.slice(phrases[0]!.index + phrases[0]![0].length, phrases[1]?.index ?? text.length),
      record?.party,
      text,
    )
  )
    return true;
  /* Or a purpose of its own after it ("No, I paid 6k not 5k cash for diesel"; Codex on #449 at
   * 64db4bd). */
  if (
    paymentHead &&
    purposeAfterCorrection(
      text.slice(phrases[0]!.index + phrases[0]![0].length, phrases[1]?.index ?? text.length),
      record,
    )
  )
    return true;
  /* A clause after a correcting phrase with no verb, naming something the draft does not hold and an
   * amount ("No, bought ankara for 60k not 50k. Lace 60k"), is another record even when its figure is
   * the corrected one, which `correctionHoldsOtherFigures` cannot see (independent review of #449 at
   * 676c5ef). */
  if (record && verblessOtherItem(text.slice(phrases[0]!.index + phrases[0]![0].length), record))
    return true;
  /* So is one in a whole clause before the first correcting phrase ("No, diesel 40k. Bola bought 4
   * caps not 3"; Codex on #449 at 6e5b8b1). The clause holding the phrase is the correction's own. */
  if (record) {
    let before = text.slice(0, phrases[0]!.index);
    /* A phrase opened by "not" right after a comma corrects the clause before that comma: "No, 4
     * for Ada, not 3" is one correction, its "4 for Ada" the corrected figure (CI on #449 at
     * a5aff5e). */
    if (/^not(?![\p{L}\p{N}])/iu.test(phrases[0]![0]) && /,[^\S\n]*$/u.test(before))
      before = before.replace(/,[^\S\n]*$/u, '');
    /* A clause joined by "and", "plus" or "then" ends there too ("No, diesel 40k and Bola bought 4
     * caps not 3"; Codex on #449 at a5aff5e). */
    const clauseEnd = Math.max(
      ...[
        ...before.matchAll(/[.;!?\n,]|(?<![\p{L}\p{N}])(?:and|plus|then)(?![\p{L}\p{N}])/giu),
      ].map((m) => m.index + m[0].length),
      0,
    );
    if (clauseEnd > 0 && verblessOtherItem(before.slice(0, clauseEnd), record)) return true;
  }
  const restated = paymentHead && held?.figures ? restatesDraft(opening, held) : false;
  /* The waiting record restated in the sentence just before its corrected payment ("Sorry, bought 10
   * phones for 50k. Paid 50k not 40k"; Codex on #449 at a903344). */
  if (
    paymentHead &&
    held?.figures &&
    !restated &&
    /* Nothing of its own before the payment: "Bought 10 ankara for 50k. No, paid 50k not 40k"
     * corrects a record stated before it, so that one stays another record. */
    /^[\s,.;:!-]*$/u.test(opening) &&
    sentences.length > 0 &&
    restatesDraft(sentences.at(-1)!, held)
  )
    sentences.pop();
  return (
    /* A denial of the waiting record ("I didn't buy 10 ankara.") states none (Codex on #449 at
     * dc533e9). */
    (!restated &&
      recordsStated(
        opening,
        false,
        ownPayment,
        held,
        payment,
        openingStarts ? text.slice(opening.length) : null,
        text,
      ) > 0) ||
    sentences.some(
      (sentence) => recordsStated(sentence, false, ownPayment, held, payment, null, text) > 0,
    )
  );
}

/** The field a correction's clause names for its figure, if it names one. */
type NamedField = 'price' | 'payment' | 'discount' | 'fee' | 'amount' | 'total';
/** A change's field: a named one, or the amount of a payment or an expense, which is what was paid. */
type FigureField = NamedField | 'paidAmount';
interface NamedFigure {
  kobo: number;
  field: NamedField | null;
  /** Written after a "not", "instead of" or "rather than": the value being corrected away. */
  replaced: boolean;
  /** Removal wording in its own clause ("remove the 2k discount"). */
  removal: boolean;
  /** The word after it, when it names a line ("60k wigs"): it answers only for that line. */
  item: string | null;
  /** Its other half in "50k not 40k"; the two answer for one change, together. */
  pair: NamedFigure | null;
  used: boolean;
}
/** A count the correction's words hold, paired like a money figure. */
interface NamedCount {
  value: number;
  replaced: boolean;
  removal: boolean;
  /** The word after it, which may name its line ("4 wigs"). */
  item: string | null;
  pair: NamedCount | null;
  used: boolean;
}
/** What a figure named for one field may answer for. */
const FIELD_FITS: Record<NamedField, readonly FigureField[]> = {
  price: ['price', 'amount', 'paidAmount'],
  payment: ['payment', 'paidAmount'],
  discount: ['discount'],
  fee: ['fee'],
  amount: ['amount', 'total', 'price', 'paidAmount'],
  total: ['total', 'amount', 'paidAmount'],
};
const FIELD_WORDS: ReadonlyArray<readonly [RegExp, NamedField]> = [
  [/\b(?:paid|pay|payment|deposit)\b/u, 'payment'],
  [/\bdiscount\b/u, 'discount'],
  [/\b(?:delivery|fee|shipping)\b/u, 'fee'],
  [/\b(?:price|each|cost|rate|per)\b/u, 'price'],
  [/\btotal\b/u, 'total'],
  [/\bamount\b/u, 'amount'],
];
/* A "not", "instead of" or "rather than" ending the text before a figure, past the words that only
 * point at it, as `REPLACED_FIGURE` reads them ("not the 50k", "not that 50k", "instead of the 3"). */
const NEGATION = String.raw`(?:\bnot(?:\s+(?:the|that|this|it|its|it's|was|paid)){0,2}|\binstead\s+of(?:\s+the)?|\brather\s+than(?:\s+the)?)\s*`;
/** The text between two figures that makes the second the one the first replaces: at most one word
 * after the first ("60k each not 50k", "4 wigs not 3"), a comma, then the negation (independent
 * review of #437 at 00c0620). */
const PAIRED_GAP = new RegExp(String.raw`^\s*(?:[\p{L}]+\s*)?,?\s*${NEGATION}$`, 'u');
const NEGATED_GAP = new RegExp(String.raw`${NEGATION}$`, 'u');
/* A clause ends at a comma, a semicolon or an "and": a field word before one belongs to the figure
 * before it ("2k delivery fee and 5k discount"). */
/* A sentence end is a clause end too ("60k not 50k. Discount should be 5k"; CodeRabbit on #437 at
 * ddba9a7); a decimal point is not, as a digit follows it. */
const CLAUSE_BREAK = /[,;]|[.!?](?=\s|$)|\band\b/u;
/* A sentence end or a semicolon: where a replaced figure's sense stops being looked for. */
const SENTENCE_BREAK = /;|[.!?](?=\s|$)/u;
/* Wording that removes what follows it ("remove the 2k discount", "take off the 2 caps"). */
const REMOVAL =
  /\b(?:remove|removed|delete|deleted|drop|dropped|cancel|cancelled|without|take\s+off|took\s+off|no\s+more)\b/u;
/* A negation or question before the removal word means no removal ("do not remove the 2k discount",
 * "you can't remove it", "why did you remove it"); any "-n't" form counts, so a missed form asks
 * rather than removes (independent review of #437 at 8b7d2c8 and 8559e79). */
const NEGATION_WORD =
  /\b(?:not|never|cannot|no\s+need\s+to|why|[a-z]+n['’]t|(?:do|does|did|ca|wo|is|was|should|would|could|must)nt)\b/u;
/* The item of a pair whose halves name different lines: it names no line. */
const CONFLICTING_ITEMS = '\u0000';
/* Words that follow a count without naming its line ("4 not 3", "4 and 5k discount"). */
const NOT_AN_ITEM = new Set([
  'not',
  'instead',
  'rather',
  'and',
  'then',
  'at',
  'for',
  'of',
  'please',
]);

/** Whether a clause removes what follows: removal wording with no negation before it. */
function removes(clause: string): boolean {
  const m = REMOVAL.exec(clause);
  if (m === null) return false;
  const lead = clause.slice(0, m.index);
  /* Pidgin "no remove", and a question about a removal ("who told you to remove"), are no removal
   * (independent review of #437 at 4621600). */
  return !NEGATION_WORD.test(lead) && !/\bno\s+$|\b(?:who|what|how)\b/u.test(lead);
}

/** Whether `name` stands in `text` as whole words, a plural allowed ("caps"), never inside another
 * word ("rice" in "price"; independent review of #437 at a9b955a). */
function namesWords(text: string, name: string): boolean {
  const words = name.trim().split(/\s+/u).filter(Boolean);
  if (words.length === 0) return false;
  /* Only an affirmative mention counts: "not rice" or "instead of rice" rules the product out
   * (CodeRabbit on #437 at 8018978). */
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join(String.raw`\s+`);
  const found = new RegExp(String.raw`(?<![\p{L}\p{N}])${escaped}(?:e?s)?(?![\p{L}\p{N}])`, 'gu');
  return [...text.matchAll(found)].some((m) => !NEGATED_GAP.test(text.slice(0, m.index)));
}

/** Whether the word after a count names a line: its name, its last word, or either with an "s" or
 * "es" ("wigs" for "wig", "boxes" for "box"). */
function sameItem(word: string, line: string): boolean {
  const w = word.toLowerCase();
  const last = line.split(/\s+/u).at(-1) ?? '';
  return [line, last].some((x) => x !== '' && (w === x || pluralOf(w, x)));
}
const BARE_NEGATION = new RegExp(String.raw`^\s*${NEGATION}$`, 'u');

/* Words between a figure and the field word that names it ("5k for the discount"). */
const FUNCTION_WORDS = new Set([
  'for',
  'the',
  'as',
  'on',
  'of',
  'a',
  'an',
  'to',
  'in',
  'my',
  'your',
]);

/** The field the first word after a figure names, past function words and before the next clause,
 * figure or negation, with where that word ends in `rest`. */
function fieldAfter(rest: string): { field: NamedField; end: number } | null {
  for (const w of rest.matchAll(/[\p{L}'’]+|\d|[,;.!?]/gu)) {
    const word = w[0];
    if (FUNCTION_WORDS.has(word)) continue;
    const field = FIELD_WORDS.find(([pattern]) =>
      new RegExp(`^(?:${pattern.source})$`, 'u').test(word),
    )?.[1];
    return field ? { field, end: w.index + word.length } : null;
  }
  return null;
}

/** The field a figure's own clause names: the last field word before it in its clause, or, when its
 * clause is only a negation ("no discount, not 2k"), in the clause before. */
function fieldOf(gap: string): NamedField | null {
  const clauses = gap.split(CLAUSE_BREAK);
  let clause = clauses.pop() ?? '';
  if (BARE_NEGATION.test(clause) && clauses.length > 0) clause = clauses.pop() ?? '';
  let found: { at: number; field: NamedField } | null = null;
  for (const [pattern, field] of FIELD_WORDS) {
    for (const m of clause.matchAll(new RegExp(pattern.source, 'gu'))) {
      if (!found || m.index > found.at) found = { at: m.index, field };
    }
  }
  return found?.field ?? null;
}

/* ── money coming IN against an invoice already issued ───────────────────── */

export interface PaymentLike {
  /** Naira, as the human said it. Null when they said "half" or "the rest". */
  readonly amount?: number | null;
  /** Resolved HERE against the real balance, never by the model. */
  readonly relativeAmount?: 'half' | 'remainder' | null;
  readonly paymentMethod?: string | null;
}

export type PaymentGate =
  | { gate: 'CG1'; question: string }
  | {
      gate: 'CG2';
      preview: string;
      /** What was received. */
      amountK: number;
      balanceAfterK: number;
      /** What the invoice takes: `amountK`, or its balance when paid over. */
      allocatedK: number;
      /** The excess the merchant is confirming as customer credit; 0 if none. */
      creditK: number;
    };

/**
 * A merchant reporting money received against an invoice they already issued.
 *
 * The balance is passed in from SQL rather than read here, so the resolution
 * of "half" and "the rest" is arithmetic over a real figure and stays a pure
 * function. The contract is explicit that this is core's job and not the
 * model's: a model that guesses what "the rest" means is a model deciding how
 * much a customer owes.
 *
 * No amount at all, absolute or relative, is a CG1 question: the books must
 * never absorb a number nobody stated.
 *
 * More than the invoice still owes is a deliberate overpayment (OWN-16): the
 * preview shows what was received, what the invoice takes and the excess, and
 * only the merchant's "yes" to exactly those figures books it. The excess is
 * customer credit when the invoice has a customer, and otherwise an amount
 * not linked to anyone yet; `customerLinked` comes from SQL, never the model.
 * The figures shown here are what the confirmation is checked against: a
 * balance that has moved by then is never turned into credit.
 */
export function gatePayment(
  payment: PaymentLike,
  invoiceNumber: string,
  balanceDueK: number,
  options: { customerLinked?: boolean } = {},
): PaymentGate {
  const amountK =
    typeof payment.amount === 'number'
      ? toKobo(payment.amount)
      : payment.relativeAmount === 'remainder'
        ? balanceDueK
        : payment.relativeAmount === 'half'
          ? Math.round(balanceDueK / 2)
          : null;

  if (amountK === null || amountK <= 0) {
    return {
      gate: 'CG1',
      question: `How much did they pay on ${invoiceNumber}? It still has ${formatKobo(balanceDueK)} owing.`,
    };
  }

  const received = `Received by ${payment.paymentMethod === 'cash' ? 'cash' : 'transfer'}`;

  if (amountK > balanceDueK) {
    const creditK = amountK - balanceDueK;
    const lines: string[] = ['Please check this before I save it:', ''];
    lines.push(`Payment on ${invoiceNumber}`);
    lines.push(`*Amount received: ${formatKobo(amountK)}*`);
    lines.push(`Applied to ${invoiceNumber}: ${formatKobo(balanceDueK)}`);
    lines.push(
      options.customerLinked
        ? `Customer credit: ${formatKobo(creditK)}`
        : `Unapplied: ${formatKobo(creditK)}. It is not linked to a customer yet.`,
    );
    lines.push(received);
    lines.push('This settles the invoice.');
    lines.push('', 'Reply *yes* to save it, or tell me what to change.');
    return {
      gate: 'CG2',
      preview: lines.join('\n'),
      amountK,
      balanceAfterK: 0,
      allocatedK: balanceDueK,
      creditK,
    };
  }

  const balanceAfterK = balanceDueK - amountK;
  const lines: string[] = ['Please check this before I save it:', ''];
  lines.push(`Payment on ${invoiceNumber}`);
  lines.push(`*Amount: ${formatKobo(amountK)}*`);
  lines.push(received);
  lines.push(
    balanceAfterK === 0
      ? 'This settles the invoice.'
      : `Still owing after this: ${formatKobo(balanceAfterK)}`,
  );
  lines.push('', 'Reply *yes* to save it, or tell me what to change.');
  return {
    gate: 'CG2',
    preview: lines.join('\n'),
    amountK,
    balanceAfterK,
    allocatedK: amountK,
    creditK: 0,
  };
}

/* ── stock ────────────────────────────────────────────────────────────────── */

export interface StockChangeLike {
  /** What the merchant called it. Matched to a product by the caller. */
  readonly productMention: string;
  /** Signed: positive is stock arriving, negative is stock leaving. */
  readonly quantityDelta: number;
}

export type StockGate =
  | { gate: 'CG1'; question: string }
  | { gate: 'CG2'; preview: string; quantityDelta: number; onHandAfter: number };

/**
 * A merchant correcting their own stock count.
 *
 * `onHand` is passed in from SQL rather than read here, for the same reason
 * `gatePayment` takes a balance: resolving "I have 5 left" into a movement is
 * arithmetic over a real figure, and a model that guessed at it would be a
 * model deciding what a merchant owns.
 *
 * Two things become CG1 questions instead of previews:
 *
 *   - A delta of zero, which is a sentence nobody meant to send.
 *   - A removal larger than the count on hand. Negative stock is not a number
 *     a shop can have, and it usually means the arrival was never recorded
 *     rather than that the count is wrong. Asking is cheap; a book that says
 *     minus four bags of rice is not correctable by the person reading it.
 */
export function gateStockChange(change: StockChangeLike, onHand: number): StockGate {
  const delta = Math.trunc(change.quantityDelta);

  if (delta === 0) {
    return {
      gate: 'CG1',
      question:
        `How many ${change.productMention} should I add or remove? ` +
        `You have ${onHand} on record now.`,
    };
  }

  if (onHand + delta < 0) {
    return {
      gate: 'CG1',
      question:
        `You have ${onHand} ${change.productMention} on record and asked me to take ` +
        `${Math.abs(delta)} away, which would leave less than none.\n\n` +
        'Tell me the right number, or add the stock that came in first.',
    };
  }

  const onHandAfter = onHand + delta;
  const lines: string[] = ['Please check this before I save it:', ''];
  lines.push(
    delta > 0
      ? `Adding ${delta} ${change.productMention}`
      : `Removing ${Math.abs(delta)} ${change.productMention}`,
  );
  lines.push(`Was: ${onHand}`);
  lines.push(`*Now: ${onHandAfter}*`);
  lines.push('', 'Reply *yes* to save it, or tell me what to change.');
  return { gate: 'CG2', preview: lines.join('\n'), quantityDelta: delta, onHandAfter };
}

/**
 * The stock a purchase brings in, or null when it brings none.
 *
 * Both halves or neither: a quantity with no product is not a delivery
 * anybody can count, and a product with no quantity is not a number. A
 * purchase of a service, or one the merchant described only in prose, moves
 * no stock, and that is the ordinary case rather than a failure.
 */
export function purchaseArrival(
  purchase: PurchaseLike,
): { productMention: string; quantity: number } | null {
  return stockArrival(purchase.productMention, purchase.quantity);
}

function stockArrival(
  productMention: string | null | undefined,
  count: number | null | undefined,
): { productMention: string; quantity: number } | null {
  const name = productMention?.trim();
  const quantity = Math.trunc(count ?? 0);
  if (!name || quantity <= 0) return null;
  return { productMention: name, quantity };
}
