/**
 * What Rekoda says back (MASTER-PLAN §5.3.4).
 *
 * Copy lives here, as pure functions, for two reasons. It is the product
 * surface most merchants will ever see — every one of these lines is read on a
 * phone, in a shop, by someone with thirty seconds — so it deserves to be in
 * one reviewable place rather than scattered through handlers. And it is
 * testable: a message that promises something the system cannot do is a bug,
 * and a bug in a string is still a bug.
 *
 * Three rules run through all of it.
 *
 * 1. **Short.** WhatsApp shows about three lines before "Read more". Anything
 *    past that is a message the merchant has to work to read.
 * 2. **Never claim what has not happened.** "Saved!" before a document exists
 *    is the single worst thing a bookkeeping assistant can say.
 * 3. **A failure names what to do next.** "Something went wrong" wastes the
 *    one message the merchant will actually read.
 */

import type { UsageUnit } from './allowances.js';
import { formatKobo } from './money.js';
import { sliceWhole } from './privacy.js';

/** Every message carries the tokens it was built with, un-rehydrated. */
export interface Reply {
  /** May contain CUSTOMER_x tokens. Rehydrated at the very last moment. */
  readonly text: string;
}

const reply = (text: string): Reply => ({ text });

export function greeting(): Reply {
  return reply(
    'Hello 👋 I keep your books. Tell me a sale the way you would tell a person, ' +
      'like "Ada bought 3 wigs for 150k, paid 100k", and I will record it.\n\n' +
      'Type *help* to see everything I can do.',
  );
}

export function help(): Reply {
  return reply(
    'Here is what I can do:\n\n' +
      '• *Record a sale*: "sold 2 bags to Ada for 40k"\n' +
      '• *Record a payment*: "Ada paid 20k"\n' +
      '• *Record an expense*: "fuel 12k"\n' +
      '• *Record stock*: "bought 10 crates of ankara for 50k"\n' +
      '• *Count stock*: "add 20 bags of rice"\n' +
      '• *stock* shows what you have left\n' +
      '• *who owes me* shows your debtors\n' +
      '• *remind INV-2026-000004* writes a reminder you can forward\n' +
      "• *records* shows this month's totals\n" +
      '• *payment details* sends a payment link\n' +
      '• *resend* sends your last document again\n\n' +
      'Reply *STOP* at any time to stop messages.',
  );
}

export function optedOut(): Reply {
  return reply(
    'Done. I will not message you again. Your records are untouched and still ' +
      'yours.\n\nReply *START* whenever you want me back.',
  );
}

export function optedIn(): Reply {
  return reply('Welcome back 👋 Tell me a sale whenever you are ready.');
}

export function cancelled(): Reply {
  return reply('Cancelled. Nothing was saved.');
}

/**
 * Erasure is confirmed, never performed on the first ask.
 *
 * The one place in the product where a second message is worth the friction:
 * an accidental deletion of a merchant's books cannot be undone by any amount
 * of apology.
 */
export function confirmErasure(draftsDiscarded = 0): Reply {
  const lines = [
    /* Everything the erasure removes, so the merchant agrees to all of it: since #437 it also
     * reaches the stored copies of their chat messages (R4, OWN-100; independent review at
     * ebeeadb). */
    'You are asking me to delete your data. This removes your customers and ' +
      'their details, and the stored copies of chat messages Rekoda has finished ' +
      'processing, permanently. It cannot be undone. A message still being processed, and ' +
      'some older copies the data deletion page describes, are kept.',
  ];
  /* Asking to erase clears whatever was waiting for a yes, and the merchant
   * has to be told: a sale they previewed a minute ago silently vanishing is
   * how a shop ends up with a day's takings unrecorded. */
  if (draftsDiscarded > 0) {
    lines.push(
      draftsDiscarded === 1
        ? 'The entry that was waiting for your yes has been dropped. Record it again after this.'
        : `The ${draftsDiscarded} entries waiting for your yes have been dropped. Record them again after this.`,
    );
  }
  lines.push('Reply *DELETE MY DATA* again to confirm, or anything else to keep it.');
  return reply(lines.join('\n\n'));
}

/**
 * Erasure asked for by somebody who is not the owner.
 *
 * Deleting every customer's contact details is irreversible and business
 * wide, so it is the owner's decision and nobody else's. Says who can rather
 * than only who cannot, so the person asking knows what to do next.
 */
export function erasureNotYours(): Reply {
  return reply(
    'Only the business owner can delete customer data, because it cannot be ' +
      'undone. Ask them to send "delete my data" from their own number.',
  );
}

/**
 * A record named a customer by a reference this message never carried
 * (G-137): nothing was drafted, because the reference could be somebody else's.
 */
export function customerNotRecognised(): Reply {
  return reply(
    'I could not tell which customer that is for, so I have not recorded it. ' +
      "Tell me the record again with the customer's name or phone number.",
  );
}

/**
 * A write refused by role, not by understanding.
 *
 * An accountant's access is view only across the whole product (spec §35):
 * they read every page and download every export, and nothing they send can
 * change the books. The sentence says whose decision that was, so the reply
 * reads as the owner's policy rather than a malfunction.
 */
export function viewOnlyRole(): Reply {
  return reply(
    'Your access to this business is view only, so I cannot record that. ' +
      'Ask the owner to send it, or to change your role.',
  );
}

/**
 * A view-only member's message that is neither a clear question nor a clear
 * record (G-57, OWN-25). It was deliberately NOT sent to the model, so this
 * never says "I did not understand": it says what this access can do, that
 * nothing was saved, and what a question looks like.
 */
export function viewOnlyAskAQuestion(): Reply {
  return reply(
    'I can help you check the books, but this access cannot record changes, so nothing was saved. ' +
      'Ask me a question like "How much does Ada owe?" or "How much did we sell this month?"',
  );
}

/**
 * A view-only member's photograph (G-57, OWN-25). Today a photographed
 * document only ever becomes a sale, an expense, a purchase or a payment, so
 * it is refused before the image is downloaded or read.
 */
export function viewOnlyPhoto(): Reply {
  return reply(
    'I can help you check the books, but this access cannot record changes, so I did not read this photo and nothing was saved. ' +
      'Ask me a question about the books instead, like "How much did we sell this month?"',
  );
}

/**
 * Erasure, performed. The count makes the claim checkable: a merchant who
 * knows they had customers and reads "0 records" knows to ask questions.
 *
 * The rest (conversations, the account) is explained on the deployment's own
 * data deletion page, linked from `webUrl` (REKODA_WEB_URL, passed in). With
 * no usable origin the reply names the page rather than a domain that may not
 * be this deployment's.
 */
export function erasureDone(erasedFacets: number, webUrl: string | null): Reply {
  /* The stored copies of finished chat messages are erased too (G-136), so the reply says so; the
   * conversation history and the account are what the page covers (CodeRabbit on #437 at 9c587bd).
   * The older batched copies ADR 0005 Amendment 1 keeps are named, as `confirmErasure` names them
   * (CodeRabbit on #437 at ddba9a7). */
  const done =
    `Done. Your customers' saved details are deleted (${erasedFacets} ` +
    `record${erasedFacets === 1 ? '' : 's'}), and the stored copies of your chat messages that ` +
    'Rekoda had finished processing are erased, apart from some older copies the data deletion ' +
    'page describes. Your invoices and books keep only their reference numbers.';
  const page = webLink(webUrl, '/data-deletion');
  return reply(
    page
      ? `${done}\n\nFor anything more, including your conversation history and account, see:\n${page}`
      : `${done}\n\nYour conversation history and account can be deleted too: the "Delete my ` +
          'data" page on Rekoda\'s website explains how.',
  );
}

/**
 * DELETE MY DATA where WhatsApp erasure is not switched on for this deployment (OD-71 Option A,
 * OWN-104(2)). Nothing was asked, opened or deleted; the email route on the data deletion page is
 * the way to ask. Never worded as though anything was erased.
 */
export function erasureUnavailable(webUrl: string | null): Reply {
  const lead =
    'Deleting your data from WhatsApp is not available for your account yet, so nothing has ' +
    'been deleted.';
  const page = webLink(webUrl, '/data-deletion');
  return reply(
    page
      ? `${lead} To ask for your data to be deleted, follow the email steps on this page:\n${page}`
      : `${lead} To ask for your data to be deleted, follow the email steps on the "Delete my ` +
          'data" page on Rekoda\'s website.',
  );
}

/** The merchant asked to delete, then said anything but the confirm phrase. */
export function erasureKept(): Reply {
  return reply('Kept. Nothing was deleted.');
}

/**
 * A number, with no question waiting for one.
 *
 * Sending "I did not understand" here would be a small lie — the number was
 * perfectly clear, there was just nothing to apply it to.
 */
export function strayNumber(): Reply {
  return reply(
    'I am not sure what that number is for. Tell me the whole thing, like ' +
      '"sold 3 wigs for 150k", and I will record it.',
  );
}

/**
 * The model asked a question. Passed through verbatim, and it is one question
 * by contract: a merchant on a phone answers one and abandons a list.
 */
export function clarification(question: string): Reply {
  return reply(question.trim());
}

/**
 * The MONTHLY allowance ran out (docs/metering-v1.md §3) — a doorway, not a
 * wall. Says exactly three things: what ran out, that nothing was lost, and
 * the two ways to continue. Reading is never gated, so the free commands are
 * named rather than implied. The merchant who hits this is the product
 * working, and the message must feel that way.
 */
/**
 * An order arrived on a plan whose orders allowance is ZERO.
 *
 * Not the same sentence as a used-up allowance: "you have used all 0
 * orders" is true of the number and useless about the reason. Automatic
 * order capture is what Integrate is FOR, and the merchant who just
 * forwarded an order is the merchant most ready to hear that.
 */
export function ordersNotInPlan(): Reply {
  return reply(
    'Automatic order capture is part of the Integrate plan. Your message is safe and ' +
      'nothing was lost. Record it as a sale with a message like *sold 2 ankara 15k to Ada*, ' +
      'or reply *upgrade* and orders will book themselves.',
  );
}

/**
 * A merchant on the Integrate plan messaged Rekoda to record something.
 *
 * Their plan is the customer-facing half: orders arriving from their shop
 * book themselves. Talking to Rekoda about the rest of the business is the
 * Chat half, and Complete is both. Same shape as `ordersNotInPlan` and for
 * the same reason: "you have used all 0 messages" is true of the number and
 * useless about the reason.
 */
export function chatNotInPlan(): Reply {
  return reply(
    'Recording by message is part of the Chat plan. Your Integrate shop is still working ' +
      'and orders are still booking themselves. Nothing here was lost.\n\n' +
      'Reply *upgrade* to add Chat and keep one set of books for both.',
  );
}

/**
 * A merchant on the Integrate plan sent a fixed Chat command: *who owes me*,
 * *stock*, *records*, *payment details* or a reminder (G-65; *resend* works on
 * every plan since N3).
 *
 * Not `chatNotInPlan`, whose first sentence is about recording: "who owes
 * me" records nothing, and a refusal that names the wrong thing reads as a
 * bug. Same promise as that reply and as the dashboard's own refusal: the
 * figures they asked for are on their dashboard, which every plan keeps.
 */
export function chatCommandNotInPlan(): Reply {
  return reply(
    'That is part of the Chat plan, the way you talk to Rekoda about your business. ' +
      'Your Integrate shop is still working, and your dashboard still shows every record. ' +
      'Nothing here was lost.\n\n' +
      'Reply *upgrade* to add Chat and keep one set of books for both.',
  );
}

/**
 * A "yes" to a Chat preview, on a plan without Chat (G-65). The first words
 * say nothing was saved: "nothing here was lost" after a yes reads as "it
 * went through", and the merchant would walk away believing a sale was
 * booked. Upgrading is done by a person and a preview lapses in minutes, so
 * the honest next step is to send the entry again once Chat is added.
 */
export function notSavedNotInPlan(): Reply {
  return reply(
    'I did not save that. Recording by message is part of the Chat plan, and your plan ' +
      'does not include it. Your Integrate shop and your dashboard are still working.\n\n' +
      'Reply *upgrade* to add Chat, then send the entry again.',
  );
}

/**
 * What still works after a lapse, for THIS member (G-65): *payment details*
 * sends in the business's name, so a view-only member is not offered it.
 * The default is the sentence every owner and delegate has always read.
 */
function lapsedStillWorks(transacts: boolean): string {
  return transacts
    ? '*who owes me*, *records*, *payment details* and your dashboard all still work.'
    : '*who owes me*, *records* and your dashboard all still work.';
}

/** Which kind of lapse a sentence is about: a free trial, or a paid plan. */
export type Lapse = 'trial' | 'plan';

function lapsedOpening(lapse: Lapse): string {
  return lapse === 'trial' ? 'Your free trial has ended' : 'Your Rekoda plan has ended';
}

/** A "yes" to a Chat preview after the plan lapsed (G-65): nothing was saved. */
export function notSavedPlanEnded(lapse: Lapse): Reply {
  return reply(
    `I did not save that. ${lapsedOpening(lapse)}, so new records are paused. ` +
      'Everything you recorded before is still yours, and your dashboard still works.\n\n' +
      'Reply *upgrade* and we will set you up, then send the entry again.',
  );
}

/**
 * `trialEnded` for a merchant whose PAID plan lapsed (G-65). A business that
 * paid for months is not on a "free trial", and the renewal path stores
 * their lapse as the same `expired` plan a trial reaches.
 */
export function planEnded(transacts = true): Reply {
  return reply(
    'Your Rekoda plan has ended. Everything you recorded is still yours: ' +
      `${lapsedStillWorks(transacts)}\n\n` +
      'Reply *upgrade* to keep recording and we will set you up.',
  );
}

/**
 * `help` and `greeting` for a plan without Chat (G-65). The ordinary ones
 * list Chat commands, every one of which such a plan is refused, and a list
 * of doors that are all locked is a loop. These name only what works.
 * A `lapse` adds the reads a lapsed plan keeps.
 *
 * Only what THIS member can run is named, by role as well as by plan: the
 * reads, the dashboard link and *upgrade* work for every member; *payment
 * details* sends in the business's name, so only a member who may transact
 * (owner or delegate) is offered it; *delete my data* works for the owner
 * alone.
 */
export interface HelpMember {
  /** The business's owner, the only member erasure works for. */
  readonly owner: boolean;
  /** An owner or a delegate: may send in the business's name. */
  readonly transacts: boolean;
}

export function helpWithoutChat(lapse: Lapse | null, member: HelpMember): Reply {
  return reply(
    (lapse
      ? `${lapsedOpening(lapse)}, so new records are paused. Here is what still works:\n\n` +
        (member.transacts
          ? '• *who owes me*, *records*, *stock* and *payment details*\n'
          : '• *who owes me*, *records* and *stock*\n')
      : 'Your plan does not include Rekoda Chat, so I cannot record or answer questions ' +
        'by message. Here is what still works:\n\n') +
      '• *dashboard* sends a link to your books on the web\n' +
      (lapse
        ? '• *upgrade* and we will set you up to keep recording\n'
        : '• *upgrade* asks us to add Chat to your plan\n') +
      (member.owner ? "• *delete my data* permanently deletes your customers' details\n" : '') +
      '\n' +
      'Reply *STOP* at any time to stop messages.',
  );
}

export function greetingWithoutChat(lapse: Lapse | null): Reply {
  return reply(
    `Hello 👋 ${
      lapse
        ? `${lapsedOpening(lapse)}, so new records are paused.`
        : 'Your plan does not include Rekoda Chat, so I cannot record by message.'
    } Your books are still yours on your dashboard.\n\n` + 'Type *help* to see what still works.',
  );
}

/**
 * `dashboardUnavailable` for a plan without Chat (G-65): the ordinary one
 * offers *records* instead, which such a plan is refused.
 */
export function dashboardUnavailableWithoutChat(): Reply {
  return reply(
    'I cannot open your books on the web just now. Please send *dashboard* again in a ' +
      'few minutes.',
  );
}

/**
 * `optedIn`, `strayNumber` and `nothingToConfirm` for a plan without Chat
 * (G-65). The ordinary ones invite the merchant to tell Rekoda a sale,
 * which such a plan is then refused. These point at *help*, which names
 * only what works.
 */
export function optedInWithoutChat(): Reply {
  return reply(
    'Welcome back 👋 You will hear from me again. Type *help* to see what works on your plan.',
  );
}

export function strayNumberWithoutChat(): Reply {
  return reply(
    'I am not sure what that number is for. Type *help* to see what works on your plan.',
  );
}

/**
 * `draftExpired` for a plan without Chat (G-65). The ordinary one invites a
 * resend, which such a plan is refused; this says what is true instead.
 * `lapse` names the kind of lapse; null is a live plan without Chat.
 */
export function draftExpiredWithoutChat(lapse: Lapse | null): Reply {
  return reply(
    'That request had expired, so nothing was saved. ' +
      (lapse
        ? `${lapsedOpening(lapse)}, so new records are paused.\n\n` +
          'Reply *upgrade* and we will set you up.'
        : 'Recording by message is part of the Chat plan, and your plan does not include ' +
          'it.\n\nReply *upgrade* to add Chat.'),
  );
}

/** `nothingToDecline` for a plan without Chat (G-65): no invitation to a sale. */
export function nothingToDeclineWithoutChat(): Reply {
  return reply(
    'Nothing is waiting for a yes or no. Anything already saved is still saved. ' +
      'Type *help* to see what works on your plan.',
  );
}

/**
 * `optionChosen` for a live plan without Chat (G-65): it suggests *remind*,
 * which such a plan is refused.
 */
export function optionChosenWithoutChat(invoiceNumber: string): Reply {
  return reply(
    `You picked ${invoiceNumber}. It is on your dashboard, and *help* shows what works ` +
      'on your plan.',
  );
}

export function nothingToConfirmWithoutChat(): Reply {
  return reply('There is nothing waiting for a yes. Type *help* to see what works on your plan.');
}

/**
 * The window an allowance covers: a paid plan's month, or the trial's one budget for its 14 days
 * (G-109). A trial told "this month" is told something untrue about when the allowance returns.
 */
export type AllowanceWindow = 'month' | 'trial';

export function allowanceExhausted(
  allowance: number,
  unit: UsageUnit = 'AI_ACTIONS',
  window: AllowanceWindow = 'month',
): Reply {
  const kept =
    'Nothing is lost. Your records are safe, and *who owes me*, *payment details* and ' +
    'your dashboard still work.\n\n';
  if (window === 'trial') {
    return reply(
      `You have used all ${allowance} ${UNIT_WORDS[unit]} included in your free trial. ` +
        kept +
        'Reply *upgrade* to choose a plan and keep going.',
    );
  }
  return reply(
    `You have used all ${allowance} ${UNIT_WORDS[unit]} in your plan this month. ` +
      kept +
      'Reply *upgrade* and we will move you to a bigger plan.',
  );
}

/**
 * The DAILY document ceiling, distinct from the monthly plan allowance.
 *
 * A merchant who hits this has scans left in their plan — the sentence must
 * not say "upgrade", because upgrading fixes the wrong limit. It says when
 * the door reopens (midnight, the Lagos day the counter rolls on) and what
 * still works right now, because a photograph they cannot send is a sale
 * they can still type.
 */
export function dailyDocumentLimit(limit: number): Reply {
  return reply(
    `You have sent ${limit} documents today, which is as many as I can read in ` +
      'one day. The counter starts again at midnight.\n\n' +
      'Nothing is lost. You can still type the amounts and I will record them ' +
      'straight away.',
  );
}

/**
 * The DAILY voice ceiling, distinct from the monthly plan allowance.
 *
 * Same shape as `dailyDocumentLimit` and for the same reason: a merchant
 * who hits this may have plan minutes left, so "upgrade" is the wrong
 * door. The counter rolls at midnight, and typing still works right now.
 */
export function dailyVoiceLimit(): Reply {
  return reply(
    'You have sent as many voice minutes today as I can listen to in one day. ' +
      'The counter starts again at midnight.\n\n' +
      'Nothing is lost. You can type what happened instead and I will record ' +
      'it straight away.',
  );
}

/**
 * A photograph that read fine and is clearly not a business document.
 *
 * Said only when the classifier is CONFIDENT the page holds no transaction
 * — a meme, a chat screenshot, a poster. Anything less than confident goes
 * to the interpreter instead, so a blurry real receipt never gets this
 * sentence. The door stays open in the same breath: whatever the photo was
 * about, the sale it may have accompanied can still be typed.
 */
export function notABusinessDocument(): Reply {
  return reply(
    'I read that photo, but it does not look like a receipt, invoice or ' +
      'statement I can record from.\n\n' +
      'If there is a sale or expense behind it, type it (for example ' +
      '"sold 2 bags 15k") and I will record it straight away.',
  );
}

/**
 * Two independent readings of a high-value document disagreed.
 *
 * Neither reading is shown as "the" answer, because choosing one is
 * exactly what this reply exists to refuse. The merchant is told WHICH
 * details conflicted, in their words rather than field paths, and asked to
 * state the figures themselves — a typed sentence then walks the ordinary
 * preview-and-confirm gate like any other.
 */
export function extractionDisagreement(fields: readonly string[]): Reply {
  const named = [...new Set(fields.map(fieldInMerchantWords))];
  const listed =
    named.length === 1
      ? named[0]!
      : `${named.slice(0, -1).join(', ')} and ${named[named.length - 1]!}`;
  return reply(
    'Because this document is a large one, I read it twice to be safe, and my two ' +
      `readings do not agree about ${listed}. I have not recorded anything.\n\n` +
      'Please type the details (for example "sold 1 generator 650k, paid 300k") and I ' +
      'will show you a preview to confirm.',
  );
}

/** Field paths said the way a merchant would say them. */
function fieldInMerchantWords(path: string): string {
  if (path.includes('unitPrice')) return 'a unit price';
  if (path.includes('quantity')) return 'a quantity';
  if (path.includes('name')) return 'an item name';
  if (path === 'items') return 'how many items there are';
  if (path.includes('statedTotal')) return 'the total';
  if (path.includes('reportedPayment')) return 'the amount paid';
  if (path.includes('amount')) return 'the amount';
  if (path.includes('discount')) return 'the discount';
  if (path.includes('deliveryFee')) return 'the delivery fee';
  if (path.includes('customer')) return 'who the customer is';
  if (path.includes('intent')) return 'what kind of entry this is';
  if (path.includes('paymentMethod')) return 'how it was paid';
  return 'one of the details';
}

/**
 * Each unit said the way a merchant would say it.
 *
 * The doorway reply names what ran out, and "you have used all 25 documents"
 * has to read as a sentence about invoices and receipts rather than about a
 * column name — a merchant who cannot tell which limit they hit cannot tell
 * which plan would fix it.
 */
const UNIT_WORDS: Record<UsageUnit, string> = {
  AI_ACTIONS: 'messages',
  VOICE_MINUTES: 'seconds of voice notes',
  DOCUMENT_GENERATION: 'invoices and receipts',
  DOCUMENTS_UNDERSTOOD: 'document scans',
  SERVICE_MESSAGE: 'replies inside the 24-hour window',
  UTILITY_TEMPLATE: 'order and payment updates',
  AUTH_TEMPLATE: 'login codes',
  AUTH_INTL_TEMPLATE: 'international login codes',
  MARKETING_TEMPLATE: 'marketing messages',
  CATALOGUE_ORDERS: 'orders',
  PAYMENT_CONNECTIONS: 'payment connections',
  FINANCIAL_ACCOUNT_CONNECTIONS: 'bank connections',
  ACCOUNTANT_USERS: 'accountant logins',
  REPORT_EXPORTS: 'report downloads',
  API_REQUEST_UNITS: 'API requests',
  API_APPLICATIONS: 'API applications',
  WEBHOOK_DELIVERIES: 'webhook deliveries',
};

/**
 * The free trial is over. No length is named: a trial begun before the 14-day ruling (OWN-27)
 * keeps its original date, so any figure would be wrong for some merchant.
 *
 * Not the same message as a used-up allowance, because it is not the same
 * event: the books are still theirs, still readable, still exportable, and
 * what ended is the free recording. Reading is never gated, so the free
 * commands are named rather than implied.
 */
export function trialEnded(transacts = true): Reply {
  return reply(
    'Your free trial has ended. Everything you recorded is still yours: ' +
      `${lapsedStillWorks(transacts)}\n\n` +
      'Reply *upgrade* to keep recording and we will set you up.',
  );
}

/**
 * A merchant asked to pay us. The one message that must never bounce off a
 * dead end: it is logged as a request a human answers, and it says so
 * plainly rather than pointing at a self-service page that does not exist.
 */
export function upgradeRequested(): Reply {
  return reply(
    'Noted 👍 We have your upgrade request and will reach you on this number to ' +
      'set it up.\n\nYour records are safe in the meantime.',
  );
}

/**
 * A customer wrote on WhatsApp after a payment reminder (OWN-83). Names the invoice so the merchant
 * knows who it is; never the customer's number or what they wrote. Says plainly that Rekoda does
 * not show customer messages, rather than pointing at an inbox that does not exist (G-124).
 */
export function reminderReplyNotice(invoiceNumber: string): Reply {
  return reply(
    `The customer you reminded about invoice ${invoiceNumber} has sent your business a WhatsApp ` +
      'message. They may be waiting for you.\n\n' +
      'Rekoda does not show customer messages here, so please contact them directly about this ' +
      'invoice.',
  );
}

/* ── the business email, given on WhatsApp (OWN-83) ──────────────────────── */

/** A confirmation link went to the address. Nothing is verified until it is opened. */
export function businessEmailLinkSent(masked: string): Reply {
  return reply(
    `We sent a confirmation link to ${masked}. Open it while signed in to your Rekoda dashboard ` +
      'to confirm the address. It works once and expires in one hour.\n\n' +
      'Until it is confirmed, reminders go by WhatsApp only. Once it is, customers who reply to ' +
      'an email reminder reach you at this address.',
  );
}

/** The send's outcome is unknown: the mail may have gone. Never "it failed". */
export function businessEmailLinkMaybeSent(masked: string): Reply {
  return reply(
    `We could not confirm that the link reached ${masked}. Check that inbox in a few minutes; ` +
      'if nothing arrives, send your email again.',
  );
}

export function businessEmailAlreadyConfirmed(masked: string): Reply {
  return reply(`${masked} is already confirmed as your business email. Nothing else to do.`);
}

export function businessEmailInvalid(): Reply {
  return reply(
    'That does not look like an email address you can use. Send it like this:\n' +
      '*my email is accounts@yourshop.com*',
  );
}

/**
 * A new address is saved before any link is asked for, so when no link goes out it is on file but
 * unconfirmed: a previously confirmed address no longer counts, and email reminders pause (OWN-83).
 * Said conditionally, because the same reply answers a repeat of the address already on file.
 */
const NEW_ADDRESS_SAVED_UNCONFIRMED =
  'If this is a new address, it is now saved as your business email but not confirmed, so ' +
  'email reminders are paused until you confirm it.';

export function businessEmailTryLater(minutes: number): Reply {
  const wait = minutes <= 1 ? 'a minute' : `${minutes} minutes`;
  return reply(
    `Too many confirmation emails have been asked for just now, so none was sent. Please try again in ${wait}.\n\n` +
      NEW_ADDRESS_SAVED_UNCONFIRMED,
  );
}

/**
 * No confirmation could be sent. `email_not_configured` is refused before the address is saved, so
 * nothing changed, and the billing page cannot send one either, so it is not offered. `send_failed`
 * comes after the address was saved, and is transient, so the billing page is a second way to try.
 */
export function businessEmailUnavailable(reason: 'email_not_configured' | 'send_failed'): Reply {
  return reply(
    reason === 'send_failed'
      ? 'We could not send the confirmation email just now. Please try again later, or confirm ' +
          'your email on the billing page of your dashboard.\n\n' +
          NEW_ADDRESS_SAVED_UNCONFIRMED
      : 'We cannot send a confirmation email right now, so nothing was changed. Please try again later.',
  );
}

/** The address cannot take mail from Rekoda (an earlier bounce or spam complaint; which is not said). */
export function businessEmailUndeliverable(): Reply {
  return reply(
    'That address cannot receive email from Rekoda (an earlier message to it bounced or was ' +
      'reported as unwanted), so we cannot send the confirmation link there. Please send a ' +
      'different email address.\n\n' +
      NEW_ADDRESS_SAVED_UNCONFIRMED,
  );
}

export function businessEmailOwnerOnly(): Reply {
  return reply(
    'Only the business owner can set the business email. Ask them to send it from their WhatsApp.',
  );
}

/** The daily ceiling refused this merchant. Their own budget, their own day. */
export function quotaReachedForBusiness(): Reply {
  return reply(
    'You have reached today’s limit for messages I need to think about. ' +
      'It resets at midnight.\n\n' +
      'Short commands still work. Try *who owes me* or *payment details*.',
  );
}

/** The platform ceiling. Not the merchant's fault, and it should not read as if it were. */
export function busyRightNow(): Reply {
  return reply(
    'I am very busy right now and could not read that properly. Please try again ' +
      'in a few minutes. Nothing was lost.',
  );
}

/**
 * We reached the model and could not use what came back.
 *
 * Deliberately does not apologise for the merchant's phrasing. Usually the
 * sentence was fine and we were not.
 */
export function couldNotRead(): Reply {
  return reply(
    'I could not turn that into a record. Try it as one line with the amount, ' +
      'like "sold 3 wigs to Ada for 150k, paid 100k".',
  );
}

/**
 * CG2 — the preview, verbatim from the gate.
 *
 * Passed through rather than reformatted here, because the gate already
 * decided which figures a merchant must see and reformatting is how a line
 * quietly goes missing.
 */
export function preview(text: string): Reply {
  return reply(text.trim());
}

/**
 * A purchase preview that REPLACED the same member's earlier waiting preview
 * of the same total (G-68; G-81 D4(2)). Always said, with the total. A
 * different purchase sent again while this one waits would only replace it
 * again, so the merchant is told to save this one first: the resend then
 * meets a SAVED purchase and is asked same or separate (final-head review
 * of #262).
 */
export function earlierPreviewReplaced(shown: Reply, earlierK: number): Reply {
  return reply(
    `${shown.text}\n\nYour earlier preview of ${formatKobo(earlierK)} was replaced by ` +
      'this one. If that was a different purchase, reply *yes* to save this one first, then ' +
      'send the other purchase.',
  );
}

/**
 * A purchase preview recorded while the same member's earlier rebuilt
 * preview of a DIFFERENT total stays pending (G-68, final-head review).
 */
export function earlierPreviewStillWaiting(shown: Reply, earlierK: number): Reply {
  return reply(
    `${shown.text}\n\nYour earlier preview of ${formatKobo(earlierK)} is still waiting.`,
  );
}

/** CG1 — the one arithmetic question, verbatim from the gate. */
export function arithmeticQuestion(text: string): Reply {
  return reply(text.trim());
}

/**
 * The confirmation lost its race (CG3).
 *
 * Silence would be wrong — the merchant tapped twice and deserves to know it
 * worked — but so would apologising for a success.
 */
export function alreadyConfirmed(): Reply {
  return reply('Already saving that one 👍');
}

/**
 * A "yes" to a preview whose confirmation window closed (G-23).
 *
 * Refused on purpose, for safety: what the merchant read a while ago is not
 * what they are agreeing to now. Never "nothing waiting", because something
 * was, and they need to know why they must send it again. No "failed", no
 * "error": nothing went wrong.
 */
export function draftExpired(): Reply {
  return reply(
    'That request has expired, so I did not save anything. Record it again and ' +
      'I will show you a fresh preview.',
  );
}

/**
 * A "yes" after an earlier message of the merchant's could not be processed (owner ruling,
 * 4 Nov 2026): the request that was waiting for it was withdrawn, because the lost message may
 * have changed or cancelled it. Nothing was saved; the merchant records it again (never "send it
 * again", which the router reads as the resend command, G-86).
 */
export function earlierMessageLostYes(): Reply {
  return reply(
    'I could not read one of your earlier messages, so I did not save the request that was ' +
      'waiting for your yes. Record it again and I will show you a fresh preview.',
  );
}

/** The same for a "no": the waiting request is already withdrawn, so nothing is cancelled. */
export function earlierMessageLostNo(): Reply {
  return reply(
    'I could not read one of your earlier messages, so the request that was waiting was not ' +
      'saved. If you still want it, record it again.',
  );
}

/**
 * A "yes" that reached Rekoda before the preview now waiting for it was
 * written (G-23). It cannot be the merchant's agreement to that preview, so
 * nothing is saved; but a preview IS waiting, so "nothing is waiting" would be
 * false. Point at it instead. (A preview re-sent after its job was retried
 * lands here too, and is confirmed by the next yes.)
 */
export function previewAwaitingYes(): Reply {
  return reply('I sent you a preview a moment ago. Check it, then reply *yes* to save it.');
}

/**
 * A "yes" after a question was asked since the preview (Build 6), by this
 * member or another, so the wording names neither.
 *
 * They were last reading an answer, and "correct" may be about that figure,
 * so the older preview is NOT saved by it. Pointed back at, so the next
 * "yes" is a deliberate one.
 */
export function previewBehindQuestion(): Reply {
  return reply(
    'There is still a preview waiting from before the last question. Check it, then ' +
      'reply *yes* to save it.',
  );
}

/**
 * A "yes" straight after a refusal or a failed reading, with a preview still
 * waiting from before it (owner review of #437). The yes was about the
 * refusal, so nothing is saved; the preview is pointed at, never confirmed.
 */
export function previewBehindRefusal(): Reply {
  return reply(
    'Nothing was saved from your last message. There is still a preview waiting from ' +
      'before it. Check it, then reply *yes* to save it.',
  );
}

/** A "no" to a preview that had already expired: nothing to cancel (G-23). */
export function expiredNothingToCancel(): Reply {
  return reply('That request had already expired, so nothing was saved.');
}

/** A "yes" with nothing outstanding to say yes to. */
export function nothingToConfirm(): Reply {
  return reply(
    'There is nothing waiting for a yes. Tell me a sale and I will show it to ' +
      'you before saving.',
  );
}

/**
 * A bare "no" (or "nope", "nah", "no be so") with nothing outstanding to
 * refuse (G-68). It used to get silence, which on WhatsApp reads as a dead
 * number. Nothing was cancelled, because nothing was waiting, so it does not
 * say "Cancelled".
 */
export function nothingToDecline(): Reply {
  return reply(
    'Nothing is waiting for a yes or no. Tell me a sale and I will show it to ' +
      'you before saving. Anything already saved is still saved.',
  );
}

/**
 * "na so?", "yes?", "e correct 🤔" while a preview is waiting (G-68): a
 * question, not agreement, so nothing is saved and only a plain yes will.
 */
export function plainYesNeeded(): Reply {
  return reply(
    'I have not saved anything. Check the preview, then reply *yes* to save it ' +
      'or *no* to drop it.',
  );
}

/**
 * A "no" or "cancel" that closed a question Rekoda had asked ("Which
 * period?", a numbered list) and nothing else (G-68). Something WAS waiting,
 * so it is not "nothing is waiting"; and nothing was saved or cancelled. A
 * "no" to the G-61 funding question is not this: it closes that question's
 * retired draft and answers "Cancelled." as before.
 */
export function questionLeft(): Reply {
  return reply('OK, I will leave that question. Nothing was saved.');
}

/**
 * A short "bank" or "cash" to a funding question that was closed since it
 * was asked (a "no", from this member or another) (G-68 Phase 2).
 */
export function fundingQuestionClosed(): Reply {
  return reply(
    'That question can no longer be answered, so nothing was saved from this ' +
      'message. Check your records before you send the purchase again.',
  );
}

/**
 * A short funding answer, or any message that would rebuild a purchase,
 * while the member's OWN preview is ALREADY waiting (G-68 review): the
 * merchant is pointed at that preview and never invited to send the
 * purchase again, which would leave two previews for two yeses to book.
 * When the preview records a different account from the one just named,
 * it names the preview's account, so a yes is never a surprise.
 */
export function previewAlreadyWaiting(paidBy?: 'transfer' | 'cash'): Reply {
  if (paidBy) {
    /* The ACCOUNT, never a channel: a POS purchase is paid from the bank. */
    const account = paidBy === 'transfer' ? 'from your bank account' : 'in cash';
    return reply(
      `Nothing was saved from this message. Your preview, paid ${account}, is ` +
        'already waiting: check it, then reply *yes* to save it or *no* to drop it.',
    );
  }
  return reply(
    'Nothing was saved from this message. Your preview is already waiting: check it, ' +
      'then reply *yes* to save it or *no* to drop it.',
  );
}

/**
 * A short funding answer while ANOTHER member's preview is waiting, or
 * one Rekoda cannot attribute (G-68, final-head review). It
 * invites neither a yes (the member never saw that preview, and it names an
 * account they did not choose) nor a resend (which would leave two previews
 * of one purchase). The preview is for the member who asked for it.
 */
export function previewWaitingForAnotherMember(): Reply {
  return reply(
    'A preview another member asked for is already waiting, so nothing was saved ' +
      'from this message. Ask them to reply *yes* or *no* to it.',
  );
}

/**
 * The same, when Rekoda cannot say whose the waiting preview is (it records
 * no requester, or the sender is not a member): neutral, never "another
 * member", and still inviting neither this member's yes nor a resend.
 */
export function previewWaitingUnattributed(): Reply {
  return reply(
    'A preview is already waiting, so nothing was saved from this message. ' +
      'Whoever asked for it can reply *yes* or *no* to it.',
  );
}

/**
 * A "cancel" ("forget am", "leave am", "no do am") with nothing outstanding
 * to cancel (G-68). Never "Cancelled": a merchant who has just confirmed an
 * invoice and sends "forget am" may mean "void it", and being told it was
 * cancelled while it stays live is the one lie this file must not tell.
 */
export function nothingToCancel(): Reply {
  return reply(
    'There is nothing waiting to cancel, so nothing has changed. Anything ' +
      'already saved is still saved.',
  );
}

/**
 * A number picked from an explicit numbered list Rekoda showed (G-68 Phase
 * 2). The choice is a reference, not an action: it names the invoice chosen
 * and a command that takes it, and does nothing on its own.
 */
export function optionChosen(invoiceNumber: string): Reply {
  return reply(
    `You picked ${invoiceNumber}. Tell me what to do with it, for example ` +
      `*remind ${invoiceNumber}*.`,
  );
}

/**
 * CG5 (OD-67 Option B, owner ruling OWN-103(3)): a correction that says a figure was wrong when the
 * request waiting for a yes holds no such figure. Nothing was changed; it asks what is being
 * corrected, with the same steps as `correctionNotClear`.
 */
/** OD-76 Option A (OWN-107): the correction would also change a figure the merchant did not name. */
export function correctionChangedUnnamedFigure(): Reply {
  return reply(
    'That correction would also change a figure you did not mention, so I have not changed ' +
      'anything. Tell me exactly what to change. To keep the waiting request as it is, reply *yes*. ' +
      'To replace it, reply *cancel*, then send the whole corrected record.',
  );
}

export function correctionFigureNotInDraft(): Reply {
  return reply(
    'The figure you said was wrong is not in the request waiting for your yes, so I have not ' +
      'changed anything. What are you correcting? To keep the waiting request, reply *yes* and I ' +
      'will tell you what is still waiting. To replace it, reply *cancel*, then send the whole ' +
      'corrected record.',
  );
}

/**
 * CG5 (OD-60): a message read as a correction that may not be about the request waiting for a
 * yes (another kind of record, another member's request, two waiting, or something said since).
 * Nothing was changed, and the reply gives the steps that work for either thing they meant.
 */
export function correctionNotClear(): Reply {
  /* The steps that work after it: this reply stands as the sender's refusal, so a yes is answered
   * with what is still waiting, and "cancel" drops what waits; sending the change again would only
   * be asked about once more (independent review of #437 at ce3e5b0). */
  return reply(
    'I could not tell if that changes the request waiting for your yes or is a new record, ' +
      'so I have not changed anything. To keep the waiting request, reply *yes* and I will ' +
      'tell you what is still waiting, then send any new record. To replace it, reply ' +
      '*cancel*, then send the whole corrected record.',
  );
}

/**
 * CG5 (OD-60): a correction while more than one request waits for a yes. Never advises "cancel",
 * which would drop every one of them; a yes is answered with what is still waiting.
 */
export function correctionNotClearSeveral(): Reply {
  return reply(
    'More than one request is waiting for a yes, so I could not tell which one that changes, ' +
      'and I have not changed anything. Reply *yes* and I will tell you what is still waiting.',
  );
}

/**
 * CG5 (OD-60): a correction aimed at a request another member is waiting to answer. Only they
 * can answer it; nothing of theirs was changed.
 */
export function correctionForAnotherMember(): Reply {
  return reply(
    'The request waiting for a yes is from another member of this business, so I have not ' +
      'changed it. Ask them to reply *yes* or *no* to it, then send your record in full.',
  );
}

/**
 * CG5: a correction that may be about the waiting request but cannot keep its customer (not clearly
 * a correction, or it may name somebody). Nothing changed, and the waiting request is still there:
 * a merchant who resent the record without cancelling would leave two previews of one sale for two
 * yeses to book (independent review of #437 at 0114957). Keeps "could not tell which customer".
 */
export function correctionCustomerNotClear(): Reply {
  return reply(
    'I could not tell which customer that change is for, so I have not changed the request ' +
      'waiting for your yes. To keep it as shown, reply *yes* and I will tell you what is still ' +
      "waiting. To change it, reply *cancel*, then send the whole record with the customer's name.",
  );
}

/**
 * CG5: a correction sent while an earlier message is still being processed. Its customer cannot be
 * kept safely, so the request it corrects is withdrawn and nothing from it is saved; the merchant
 * sends the record again whole (independent review of #437 at 0114957).
 */
export function correctionWithdrawn(): Reply {
  return reply(
    'An earlier message of yours is still being processed, so I could not safely tell which ' +
      'customer that change is for. I have withdrawn the request that was waiting for your yes, ' +
      "so nothing from it will be saved. Send the whole record with the customer's name.",
  );
}

/** CG5 — the correction landed and replaced what came before. */
export function correctionTaken(): Reply {
  return reply('Got it. I have replaced the earlier version.');
}

/**
 * The document exists. The FIRST message in this file allowed to say so.
 *
 * The number is in it because that is what a merchant quotes down the phone
 * when a customer asks, and the balance is in it because "what is still owed"
 * is the question they will be asked next.
 *
 * When money was taken with the sale the paper that follows is its RECEIPT
 * (G-48), so the reply names it, in `paymentRecorded`'s words: the receipt is
 * on its way, and nothing here says anybody confirmed the money.
 */
export function issued(
  documentNumber: string,
  totalK: number,
  balanceDueK: number,
  receiptNumber: string | null = null,
): Reply {
  const lines = [`Saved ✅ ${documentNumber} for ${formatKobo(totalK)}.`];
  if (balanceDueK > 0) lines.push(`${formatKobo(balanceDueK)} still owed.`);
  if (receiptNumber) lines.push(`Receipt ${receiptNumber} is on its way.`);
  return reply(lines.join('\n'));
}

/** Kobo → ₦, no decimals when there are none. Mirrors the money engine. */

/**
 * The caption above a delivered document.
 *
 * Names the document, because that is what a merchant needs when they forward
 * it to a customer and when they look for it again in three weeks. It does not
 * repeat the total — the total is on the document, and a caption that restates
 * a figure is a second place for that figure to be wrong.
 */
export function documentSent(reference: string): Reply {
  return reply(`${reference} is ready. Here is your copy. Forward it to your customer.`);
}

/**
 * The caption above a delivered RECEIPT — which is also the owner's payment
 * notification, in one message instead of two.
 *
 * This is the moment the product exists for, so the first word is the news.
 * "Confirmed" is load-bearing: it means the provider said so server-side
 * (PAYMENT_PROVIDER_CONFIRMED), never that someone showed a screenshot. The
 * amount IS repeated here, unlike an invoice caption, because a merchant
 * deciding whether to release goods should not have to open a PDF first.
 */
export function paymentConfirmed(
  amountK: number,
  invoiceNumber: string,
  receiptNumber: string,
): Reply {
  return reply(
    `Money in ✅ ${formatKobo(amountK)} confirmed for ${invoiceNumber}.\n` +
      `Receipt ${receiptNumber} is attached. Forward it to your customer.`,
  );
}

/**
 * A payment the MERCHANT reported, recorded against an invoice.
 *
 * Deliberately not the same message as `paymentConfirmed`: that one says
 * "confirmed" because a provider verified it server-side, and this one must
 * never borrow that word (ADR 0014). What it can promise is what actually
 * happened — the books moved, a receipt exists, and this is what is left.
 */
export function paymentRecorded(
  receiptNumber: string,
  amountK: number,
  invoiceNumber: string,
  balanceDueK: number,
): Reply {
  const lines = [`Saved ✅ ${formatKobo(amountK)} recorded against ${invoiceNumber}.`];
  lines.push(
    balanceDueK === 0
      ? 'That settles it. Nothing left owing.'
      : `${formatKobo(balanceDueK)} still owed.`,
  );
  lines.push(`Receipt ${receiptNumber} is on its way.`);
  return reply(lines.join('\n'));
}

/**
 * A confirmed OVERPAYMENT, recorded (G-49, OWN-16).
 *
 * Three figures, all from the write: what arrived, what settled the invoice,
 * and where the rest went. With no customer on the invoice the excess is
 * named for what it is, unapplied and unlinked, and never as something owed
 * to anyone or a promise to refund it.
 */
export function paymentRecordedOverpaid(
  receiptNumber: string,
  receivedK: number,
  appliedK: number,
  creditK: number,
  invoiceNumber: string,
  customerLinked: boolean,
): Reply {
  return reply(
    [
      `Saved ✅ ${formatKobo(receivedK)} received on ${invoiceNumber}.`,
      `${formatKobo(appliedK)} applied. That settles it. Nothing left owing.`,
      customerLinked
        ? `${formatKobo(creditK)} noted as customer credit.`
        : `${formatKobo(creditK)} recorded as unapplied. It is not linked to a customer yet.`,
      `Receipt ${receiptNumber} is on its way.`,
    ].join('\n'),
  );
}

/**
 * The receipt for a merchant-reported payment, arriving as a document.
 *
 * The delivery caption for `paymentRecorded`, and the same discipline: the
 * merchant forwards this message with the PDF attached, so it says the
 * receipt is theirs to send and never that anybody confirmed the money.
 */
export function receiptRecordedReady(
  amountK: number,
  invoiceNumber: string,
  receiptNumber: string,
): Reply {
  return reply(
    `Receipt ${receiptNumber} for ${formatKobo(amountK)} on ${invoiceNumber} is ` +
      'attached. Forward it to your customer.',
  );
}

/**
 * They reported a payment and there is nothing open to put it against.
 *
 * Never invents an allocation. An unattached payment in a bookkeeping system
 * is money with no story, and the merchant is the only one who knows which
 * invoice they meant.
 */
export function paymentNoOpenInvoice(): Reply {
  return reply(
    'I could not find an unpaid invoice for that customer. Tell me the invoice ' +
      'number, like "INV-2026-000004 paid 20k", or record the sale first and I will ' +
      'take the payment against it.',
  );
}

/**
 * They reported a payment, named nobody, and more than one invoice is open.
 *
 * The newest is not the answer. A merchant who says "received 20k" after
 * issuing three invoices this morning has told us the amount and nothing
 * else, and guessing puts a customer's money on another customer's account
 * where nobody will look for it again.
 */
export function paymentWhichInvoice(openCount: number): Reply {
  return reply(
    `You have ${openCount} unpaid invoices open, so I do not want to guess which ` +
      'one this is. Tell me the invoice number, like "INV-2026-000004 paid 20k", ' +
      'or say the customer, like "Ada paid 20k".',
  );
}

/**
 * The invoice was settled between the preview and the yes.
 *
 * A provider payment landing in that window is the ordinary cause, and the
 * merchant is owed the reason rather than silence. Nothing is posted: the
 * money is already on the books, and recording it twice would put the
 * customer in credit for a payment they made once.
 */
export function paymentAlreadySettled(invoiceNumber: string): Reply {
  return reply(
    `${invoiceNumber} was already paid off before I could record that, so I have ` +
      'not added it twice. Check the payments list, and if this is a separate ' +
      'payment tell me which invoice it belongs to.',
  );
}

/**
 * The "yes" no longer matches the payment preview it answers (OD-57).
 *
 * The invoice the preview showed is no longer the one this payment can go on:
 * it was voided, it now belongs to someone else, or the preview was made
 * before Rekoda kept a record of the invoice it showed. Nothing is posted and
 * no other invoice is tried: a payment on a guessed invoice is the defect.
 */
export function paymentPreviewOutOfDate(): Reply {
  return reply(
    'The payment I showed you earlier no longer matches the invoice, so I have not ' +
      'recorded anything. Tell me the payment again, like "Ada paid 20k" or ' +
      '"INV-2026-000004 paid 20k", and I will check it with you.',
  );
}

/**
 * The invoice owes less than the merchant just reported.
 *
 * Between the preview and the write a provider payment landed, so part of
 * their figure has nowhere to go. Nothing is posted: applying what fits and
 * dropping the rest would leave real money with no story, and only the
 * merchant knows whether the excess is a second invoice, a deposit, or a
 * mistake.
 */
export function paymentBalanceMoved(
  invoiceNumber: string,
  balanceDueK: number,
  excessK: number,
): Reply {
  /* G-49: a confirmed overpayment is refused on ANY balance change, and the
   * balance can also have risen (a reversed payment reopens it). "Less than
   * you said" would then be false, so that case says only what is true. */
  if (excessK <= 0) {
    return reply(
      `${invoiceNumber} now has ${formatKobo(balanceDueK)} owing, which is not what I ` +
        'showed you, so I have not recorded anything. Tell me the payment again and ' +
        'I will check the new figures with you.',
    );
  }
  return reply(
    `${invoiceNumber} only has ${formatKobo(balanceDueK)} owing now, which is ` +
      `${formatKobo(excessK)} less than you said. Another payment came in while you ` +
      'were typing, so I have not recorded anything. Tell me the amount to put on ' +
      'this invoice, or which invoice the rest belongs to.',
  );
}

/* ── collecting money: the payment-details command ───────────────────────── */

/**
 * The payment link, ready to forward. The figure is repeated here because the
 * merchant forwards this message as-is and the customer decides from it.
 */
export function paymentLinkReady(
  invoiceNumber: string,
  amountK: number,
  checkoutUrl: string,
): Reply {
  return reply(
    `Payment link for ${invoiceNumber}: ${formatKobo(amountK)} outstanding.\n${checkoutUrl}\n\n` +
      'Forward it to your customer. I will tell you the moment the money lands, ' +
      'and the receipt follows by itself.',
  );
}

/* ── W3: the catalogue order's checkout and its merchant notice ──────────── */

/**
 * The checkout message a CUSTOMER receives in their own thread on the
 * merchant's WABA, right after their cart survived server-side validation
 * (spec §3.2; PR-089). This is the first figure they see, and it is the
 * server's figure: the validated invoice total, never anything their
 * device claimed. When the payable link could not be raised, the
 * confirmation still carries the total and promises the details, because
 * an order that vanished into silence is an order placed twice.
 *
 * The copy never names Rekoda: this message goes out on the merchant's
 * own number, and to the customer the sender IS the business.
 */
export function catalogueCheckout(
  invoiceNumber: string,
  amountK: number,
  checkoutUrl: string | null,
): Reply {
  if (checkoutUrl) {
    return reply(
      `Order confirmed ✅ ${invoiceNumber}: ${formatKobo(amountK)}.\n` +
        `Pay securely here: ${checkoutUrl}`,
    );
  }
  return reply(
    `Order confirmed ✅ ${invoiceNumber}: ${formatKobo(amountK)}.\n` +
      'Payment details will follow shortly.',
  );
}

/**
 * The merchant's notice of a validated WhatsApp order whose payment link
 * already reached the customer. Deliberately NOT `paymentLinkReady`: that
 * copy says "forward it", and forwarding a link the customer already holds
 * would read as a system that does not know what it just did.
 */
export function catalogueOrderDelivered(invoiceNumber: string, amountK: number): Reply {
  return reply(
    `New WhatsApp order ✅ ${invoiceNumber} for ${formatKobo(amountK)}.\n` +
      'The payment link is with your customer. I will tell you the moment ' +
      'the money lands, and the receipt follows by itself.',
  );
}

/**
 * The merchant's notice when no payable link could be raised for a
 * validated WhatsApp order. The order is real and the merchant must hear
 * about it either way; what they do next is collect the money their own
 * way and record it, or fix what blocked the link.
 */
export function catalogueOrderNoLink(invoiceNumber: string, amountK: number): Reply {
  return reply(
    `New WhatsApp order ✅ ${invoiceNumber} for ${formatKobo(amountK)}.\n` +
      'I could not raise a payment link for it. Collect the payment your ' +
      'usual way and tell me when it lands, or ask *send payment details* ' +
      'once the customer has an email on file.',
  );
}

/* ── X1: payment details delivered across products (PR-093) ──────────────── */

/**
 * The payment details as the CUSTOMER receives them, in their own thread
 * on the merchant's WABA (spec §5.3; X1). The figure and the link, no
 * greeting theatre, no Rekoda: to the customer the sender is the
 * business asking to be paid.
 */
export function paymentDetailsForCustomer(
  invoiceNumber: string,
  amountK: number,
  checkoutUrl: string,
): Reply {
  return reply(`${invoiceNumber}: ${formatKobo(amountK)} due.\nPay securely here: ${checkoutUrl}`);
}

/**
 * What the merchant hears when the delivery LANDED: not "forward it" —
 * the system knows what it just did — but where it went and what happens
 * next. The Complete journey's one visible seam.
 */
export function paymentDetailsDelivered(invoiceNumber: string, amountK: number): Reply {
  return reply(
    `Sent ✅ payment details for ${invoiceNumber} (${formatKobo(amountK)}) to your ` +
      "customer's WhatsApp. I will tell you the moment the money lands, and the " +
      'receipt follows by itself.',
  );
}

/* ── W4: the away assistant's handoff ────────────────────────────────────── */

/**
 * The handoff, said out loud (spec §5.2; W4, PR-091): "it hands off,
 * every time, and says it is doing so." Sent to the CUSTOMER on the
 * merchant's own number when the assistant cannot answer — once per
 * customer per day, because a promise repeated after every message reads
 * as a machine stalling. No Rekoda branding: to the customer the sender
 * IS the business, and the promise is the merchant's to keep.
 */
export function assistantHandoff(): Reply {
  return reply('Thanks for your message. Someone from the shop will reply to you personally.');
}

/**
 * The merchant's side of the same handoff: a customer is waiting on a
 * human. Deliberately nameless — the customer's identity never rides a
 * Rekoda notification (F.3); the merchant's own WhatsApp shows them who.
 */
export function assistantHandoffNotice(): Reply {
  return reply(
    'A customer asked something I could not answer. Their message is waiting ' +
      'on your business WhatsApp. I told them someone will reply personally.',
  );
}

/** The latest invoice settled between the ask and the mint. Scoped to that
 * invoice only: another may still be open, and "who owes me" is the answer. */
export function paymentLinkSettled(invoiceNumber: string): Reply {
  return reply(
    `${invoiceNumber} is fully paid. Nothing to collect on it. ` +
      'Ask *who owes me* to see what is still open.',
  );
}

/** The provider could not be reached or refused the link. Not the merchant's
 * doing, so the message never blames their records. */
export function paymentLinkUnavailable(): Reply {
  return reply(
    'I could not reach your payment provider just now, so there is no link yet. ' +
      'Try *payment details* again in a few minutes. Nothing was lost.',
  );
}

/** Nothing is owed, so there is nothing to collect. */
export function paymentLinkNothingOwed(): Reply {
  return reply(
    'Every invoice you have issued is fully paid, so there is nothing to collect. ' +
      'Record a sale first and I can make a payment link for it.',
  );
}

/**
 * Collection needs a settlement account first (§47 posture: honest, never a
 * dead link). The Payments page is linked from `webUrl` (REKODA_WEB_URL,
 * passed in); it asks for a sign-in when there is no session. With no usable
 * origin the reply says where to go, and claims no link.
 */
export function paymentLinkNeedsConnection(webUrl: string | null): Reply {
  const payments = webLink(webUrl, '/app/payments');
  return reply(
    payments
      ? 'To collect payments straight to your bank, first add your settlement account ' +
          `under Payments. It takes one minute, once:\n${payments}`
      : 'To collect payments straight to your bank, first add your settlement account: ' +
          'open your Rekoda dashboard and go to Payments. It takes one minute, once.',
  );
}

/** The provider requires an email Rekoda does not hold for this customer. */
export function paymentLinkNeedsEmail(invoiceNumber: string): Reply {
  return reply(
    `To make a payment link for ${invoiceNumber}, your payment provider needs the ` +
      'customer’s email address, and I do not have one for them yet. ' +
      'Adding customer details by chat is coming.',
  );
}

/* ── who owes me ─────────────────────────────────────────────────────────── */

export interface DebtorLine {
  invoiceNumber: string;
  balanceDueK: number;
  /** Whole Lagos days past the promised day. Absent or 0 when not late. */
  daysOverdue?: number;
}

/**
 * The debtor list, answered from the ledger. Invoice numbers only, never
 * customer names: this reply crosses WhatsApp in plain text.
 */
export function debtorList(rows: DebtorLine[], totalK: number, count: number): Reply {
  if (count === 0) {
    return reply('Nobody owes you right now. Every invoice you have issued is fully paid.');
  }
  /* How late, on the line the merchant reads. This is the difference between
   * a list and a work queue: "INV-000004: ₦20,000" tells them nothing about
   * who to call first, and the rows arrive oldest-promise-first for exactly
   * that reason. Still invoice numbers and never customer names, because
   * WhatsApp is plaintext. */
  const lines = rows.map((r) => {
    const late =
      r.daysOverdue && r.daysOverdue > 0
        ? r.daysOverdue === 1
          ? ' (1 day late)'
          : ` (${r.daysOverdue} days late)`
        : '';
    return `${r.invoiceNumber}: ${formatKobo(r.balanceDueK)}${late}`;
  });
  const overdueCount = rows.filter((r) => (r.daysOverdue ?? 0) > 0).length;
  const heading =
    count === 1
      ? `One invoice is unpaid: ${formatKobo(totalK)} owed to you.`
      : `${count} invoices are unpaid: ${formatKobo(totalK)} owed to you in total.`;
  const chase =
    overdueCount > 0
      ? `\n\n${overdueCount === 1 ? 'One is' : `${overdueCount} are`} past the day it was promised.`
      : '';
  const overflow =
    count > rows.length ? `\n...and ${count - rows.length} more on your dashboard.` : '';
  return reply(`${heading}${chase}\n\n${lines.join('\n')}${overflow}`);
}

/**
 * A reminder the merchant FORWARDS, unedited, to the person who owes them.
 *
 * Written to be read by the customer rather than by the merchant, which is
 * the whole difference between this and every other reply in this file. That
 * means no Rekoda voice, no emoji, no "your merchant asked me to" — a
 * chasing message that announces it was generated is a chasing message that
 * gets ignored.
 *
 * ONE invoice, never a list. The merchant forwards this into a private
 * conversation, and a list would carry other customers' invoice numbers and
 * balances to somebody with no business seeing them. That is the reason it
 * takes an invoice number rather than answering "remind everybody".
 *
 * No name in it, from either side of the transaction: this text crosses
 * WhatsApp in the clear and the merchant is the one who knows who they are
 * sending it to.
 */
export function overdueReminder(input: {
  invoiceNumber: string;
  balanceDueK: number;
  daysOverdue: number;
  businessName: string;
}): Reply {
  const when =
    input.daysOverdue <= 0
      ? 'now due'
      : input.daysOverdue === 1
        ? 'one day overdue'
        : `${input.daysOverdue} days overdue`;
  return reply(
    `Hello, a friendly reminder about invoice ${input.invoiceNumber} from ` +
      `${input.businessName}. The balance of ${formatKobo(input.balanceDueK)} is ${when}. ` +
      'If you have already sent it, please ignore this message and accept our thanks.',
  );
}

/** The reminder, handed over with an instruction meant for the merchant. */
export function reminderReady(invoiceNumber: string): Reply {
  return reply(
    `Here is a reminder for ${invoiceNumber}. Forward the next message to your ` +
      'customer as it is.',
  );
}

/** Asked to chase an invoice that is settled, or was never issued. */
export function reminderNothingToChase(invoiceNumber: string): Reply {
  return reply(
    `${invoiceNumber} has nothing owing on it, so there is nothing to chase. ` +
      'Send *who owes me* to see what is still open.',
  );
}

/**
 * A voice note arrived and could not be turned into words.
 *
 * The transcriber was unreachable, or answered with nothing usable. Either
 * way it is OUR failure, so it says so and it costs the merchant nothing:
 * no allowance moved, and the way forward is one line rather than an
 * apology.
 *
 * This used to claim Rekoda had a transcriber of its own, a sentence left
 * over from the sidecar ADR 0032 retired. It does not: OpenAI is the named
 * processor, and a comment saying otherwise is drift whatever the reply
 * text says.
 */
export function voiceUnavailable(): Reply {
  return reply(
    'I could not listen to that voice note just now. Type it instead and I will ' +
      'record it, or send the voice note again in a minute.',
  );
}

/**
 * The note is longer than this plan will transcribe.
 *
 * Said BEFORE any transcriber is called, which is the whole point: the limit
 * is cost protection, and a limit enforced after the spend protects nothing.
 * The merchant is told the number rather than left to guess at it, and told
 * what to do about it in the same breath, because "too long" without a
 * length is a wall and "send it in shorter parts" is a door.
 */
export function voiceTooLong(maxSeconds: number): Reply {
  const minutes = Math.floor(maxSeconds / 60);
  const limit =
    minutes >= 1 && maxSeconds % 60 === 0
      ? `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
      : `${maxSeconds} seconds`;
  return reply(
    `That voice note is longer than ${limit}, which is as much as I can listen ` +
      'to at once.\n\nPlease send it in shorter parts and I will record ' +
      'every one of them.',
  );
}

/**
 * A message too dense to check for customer names before a model reads it
 * (G-60). Nothing in it is read, so the merchant is told how to get it read.
 */
export function messageTooLong(): Reply {
  return reply(
    'That message is more than I can read safely at once.\n\nPlease send it ' +
      'in shorter parts and I will record every one of them.',
  );
}

/**
 * A message that, once its customers were hidden, still held something that
 * reads as a phone, email or account number (G-07). Nothing in it is read or
 * recorded, so the merchant is told how to send it so it can be.
 */
export function messageNotReadSafely(): Reply {
  return reply(
    'I could not read that safely, so I have not recorded anything from it.\n\n' +
      'Please try again without the account or phone number.',
  );
}

/**
 * A photographed page that, once its customers were hidden, still held an
 * account or phone number beside them (G-07). A page cannot be resent
 * without it, so the merchant is asked to type it instead.
 */
export function documentNotReadSafely(): Reply {
  return reply(
    'I could not read that page safely, so I have not recorded anything from it.\n\n' +
      'Please type what it says instead, without the account or phone number.',
  );
}

/**
 * The audio arrived and could not be read.
 *
 * Distinct from `voiceUnavailable`, which is the transcriber being down. This
 * is the file itself: a container Rekoda cannot measure, and measuring it is
 * what stands between a merchant and a bill nobody agreed to. Nothing was
 * metered and nothing was sent anywhere, so asking again is a real recovery
 * rather than a polite way of saying no.
 */
export function voiceUnreadable(): Reply {
  return reply(
    'Something about that voice note did not come through properly, so I did not ' +
      'want to guess at it.\n\nPlease record it again and send it, or type it and ' +
      'I will record it straight away.',
  );
}

/* ── answering a question ────────────────────────────────────────────────── */

/** What a window-of-trading question is about, as the merchant would say it. */
export type PeriodSubject = 'sales' | 'spending';

const SUBJECT_WORD: Readonly<Record<PeriodSubject, string>> = {
  sales: 'Sales',
  spending: 'Spending',
};

/**
 * A question about a window of trading that named no window (Build 6).
 *
 * Asked rather than assumed: "how much did I sell?" has no single honest
 * answer, and answering this month while the merchant meant last month is a
 * wrong figure delivered with confidence. The question names what is being
 * counted, so a merchant who asked two things knows which one this is. The
 * listed answers are the exact ones the reply is understood by, and the
 * period is asked by NAME, never as a numbered list, so a bare "2" is never
 * read as a window.
 */
export function whichPeriod(subject: PeriodSubject): Reply {
  return reply(
    `${SUBJECT_WORD[subject]} for which period? Reply *today*, *this week*, *this month* ` +
      'or *last month*.',
  );
}

/**
 * The merchant NAMED a window Rekoda cannot count here ("yesterday", "in
 * March", "last week"), Build 6.
 *
 * Not the bare "Which period?", which would read as if they had said
 * nothing: this says plainly which windows can be counted, and the question
 * stays open so one of them, answered next, resumes it.
 */
export function periodNotCountable(subject: PeriodSubject): Reply {
  return reply(
    `I can count ${subject} for today, this week, this month or last month here. ` +
      'Which one would you like?',
  );
}

/** "today" stands alone; "in October", "in the last 7 days" take a preposition. */
function inWindow(label: string): string {
  return label === 'today' || label.startsWith('this ') ? label : `in ${label}`;
}

/**
 * What the books say about a window of trading.
 *
 * Every figure here came from SQL. The model decided WHICH question was
 * asked and over what period; it did not compute a single naira, and the
 * period it named was resolved to real boundaries by `resolvePeriod` before
 * anything was counted.
 *
 * No customer appears, in this or any other answer below: these cross
 * WhatsApp in the clear.
 */
export function salesAnswer(input: {
  label: string;
  salesK: number;
  invoices: number;
  moneyInK: number;
  /** Revenue posted by hand, part of `salesK` with no invoice behind it. */
  handPostedK?: number;
}): Reply {
  if (input.invoices === 0 && input.salesK === 0 && input.moneyInK === 0) {
    return reply(
      `You have not recorded any sales ${inWindow(input.label)}. Tell me one the way you would ` +
        'tell a person, like "sold 2 bags to Ada for 40k".',
    );
  }
  const head = input.label[0]!.toUpperCase() + input.label.slice(1);
  const sales = input.invoices === 1 ? 'one sale' : `${input.invoices} sales`;
  /* The sales line. A negative net is worded as a take-back, never printed as
   * a minus, and revenue the books hold with no invoice behind it (one posted
   * by hand) is said without pretending to a count of sales (G-118). */
  let first: string;
  if (input.invoices === 0 && input.salesK === 0) {
    first = `You have not recorded any sales ${inWindow(input.label)}.`;
  } else if (input.invoices === 0 && input.salesK < 0) {
    first = `${head}: ${formatKobo(-input.salesK)} of earlier sales was taken back.`;
  } else if (input.invoices === 0) {
    first = `${head}: ${formatKobo(input.salesK)} in sales recorded in your books.`;
  } else if (input.salesK < 0) {
    first =
      `${head}: ${sales} invoiced, but ${formatKobo(-input.salesK)} more of earlier sales was ` +
      'taken back than was sold.';
  } else if ((input.handPostedK ?? 0) > 0 && input.handPostedK! < input.salesK) {
    /* Part of the total was posted by hand: only the rest is invoiced, so the
     * answer does not call all of it invoiced. */
    first =
      `${head}: ${formatKobo(input.salesK)} in sales recorded in your books, ` +
      `${formatKobo(input.salesK - input.handPostedK!)} of it invoiced across ${sales}.`;
  } else {
    first = `${head}: ${formatKobo(input.salesK)} invoiced across ${sales}.`;
  }
  /* The money line. Payments undone by a reversal or chargeback can outweigh
   * what came in, and that is said even when the window has no sale of its
   * own. A refund is reported apart from this figure. */
  let second: string | null = null;
  if (input.moneyInK < 0) {
    second = `${formatKobo(-input.moneyInK)} more was taken back than came in.`;
  } else if (input.invoices > 0 && input.salesK >= 0) {
    second = `${formatKobo(input.moneyInK)} of that has actually come in.`;
  } else if (input.moneyInK > 0) {
    second = `${formatKobo(input.moneyInK)} came in.`;
  }
  return reply(second === null ? first : `${first}\n${second}`);
}

export function expensesAnswer(input: {
  label: string;
  moneyOutK: number;
  expenses: number;
}): Reply {
  if (input.expenses === 0 && input.moneyOutK === 0) {
    return reply(
      `You have not recorded any spending ${inWindow(input.label)}. Tell me one like "fuel 12k".`,
    );
  }
  /* Spending taken back in this window that was made in an earlier one. */
  if (input.moneyOutK < 0 && input.expenses > 0) {
    return reply(
      `${input.label[0]!.toUpperCase()}${input.label.slice(1)}: ${input.expenses} ` +
        `${input.expenses === 1 ? 'expense' : 'expenses'} recorded, and ${formatKobo(-input.moneyOutK)} ` +
        'more of earlier spending was taken back than was spent.',
    );
  }
  if (input.moneyOutK < 0) {
    return reply(
      `${input.label[0]!.toUpperCase()}${input.label.slice(1)}: ${formatKobo(-input.moneyOutK)} ` +
        'of earlier spending was taken back.',
    );
  }
  /* Spending the books hold with no entry behind it, such as a charge a
   * provider took (G-118): the amount is real, so it is said, without
   * pretending to a count of entries. */
  if (input.expenses === 0) {
    return reply(
      `${input.label[0]!.toUpperCase()}${input.label.slice(1)}: ${formatKobo(input.moneyOutK)} spent.`,
    );
  }
  return reply(
    `${input.label[0]!.toUpperCase()}${input.label.slice(1)}: ${formatKobo(input.moneyOutK)} ` +
      `spent across ${input.expenses === 1 ? 'one entry' : `${input.expenses} entries`}.`,
  );
}

/**
 * A question about ONE customer's balance.
 *
 * Answered by invoice, never by name. The merchant knows who they asked
 * about; anybody reading over their shoulder does not, and this text is
 * plaintext on somebody else's servers.
 */
export function customerBalanceAnswer(
  rows: DebtorLine[],
  totalK: number,
  /** Every open invoice of theirs, from SQL; `rows` may list fewer. */
  count: number = rows.length,
): Reply {
  if (count === 0) {
    return reply('That customer has nothing outstanding. Every invoice of theirs is paid.');
  }
  const lines = rows.map((r) => `${r.invoiceNumber}: ${formatKobo(r.balanceDueK)}`);
  const unlisted = count - rows.length;
  const more =
    unlisted > 0
      ? `\n…and ${unlisted} additional outstanding invoice${unlisted === 1 ? '' : 's'}, included in the total.`
      : '';
  return reply(`They owe you ${formatKobo(totalK)} in total.\n\n${lines.join('\n')}${more}`);
}

/**
 * A balance whose figures could not be stated exactly (an amount past what
 * Rekoda can count to the kobo). Never a rounded figure; the records are
 * unchanged and the dashboard is the next step.
 */
export function balanceNotStated(): Reply {
  return reply(
    'I could not total that balance exactly, so I have not sent a figure. ' +
      'Your records are unchanged. Open the invoices list on your dashboard to see each one.',
  );
}

/**
 * A balance question about a name the books do not hold (OD-3).
 *
 * Not "they owe nothing": that is a claim about somebody Rekoda has never
 * recorded. And no customer is created to answer it, because a question is
 * a read.
 */
export function customerNotKnown(): Reply {
  return reply(
    'I do not have a customer by that name in your records. Check the spelling, ' +
      'or send *who owes me* to see everyone who owes you.',
  );
}

/**
 * A customer named on a question whose figures are kept only for the whole
 * business (G-135): sales, spending, suppliers, exceptions, reports. Answering
 * with the business's totals would read as that customer's; only what a
 * customer owes is kept per customer, so that is the question offered.
 */
export function customerFiguresNotKept(): Reply {
  return reply(
    'I can tell you what one customer owes you, but I do not keep sales, spending or ' +
      'other figures per customer yet. For a balance, ask like *how much does Ada owe me*. ' +
      'For your whole business, ask again without a name.',
  );
}

/**
 * OD-66 Option C (owner ruling OWN-103(2), 22 Nov 2026): a total over the whole business says so,
 * every time a question is answered with one. A name nobody recorded may reach no token, and the
 * model may leave the customer out, so nothing deterministic can tell "how much did Ngozi buy" from
 * a question about the business; the answer then never reads as that person's figure.
 */
export const WHOLE_BUSINESS_NOTE = 'This is for your whole business, not for one customer.';

export function wholeBusiness(answer: Reply): Reply {
  return reply(`${answer.text}\n\n${WHOLE_BUSINESS_NOTE}`);
}

/** Money owed OUT, to suppliers. The other side of the debtors question. */
export function suppliersAnswer(owedK: number): Reply {
  if (owedK === 0) return reply('You do not owe any supplier anything right now.');
  return reply(
    `You owe suppliers ${formatKobo(owedK)} in total. The breakdown is on your ` +
      'dashboard under Reports.',
  );
}

/** Payments that arrived and did not match anything (spec §35). */
export function unreconciledAnswer(count: number): Reply {
  if (count === 0) {
    return reply('Nothing needs your attention. Every payment matched what was expected.');
  }
  return reply(
    `${count === 1 ? 'One payment needs' : `${count} payments need`} a look: the amount did ` +
      'not match what was expected. Open Payments on your dashboard to settle them.',
  );
}

/**
 * They asked for a document rather than a figure.
 *
 * Points at the dashboard rather than promising to send one here. The file
 * exists now and downloads in one tap, but WhatsApp delivery of it is not
 * wired, and a bookkeeper that says "sending it now" and sends nothing is
 * worse than one that says exactly where the file is.
 */
export function reportRequestAnswer(): Reply {
  return reply(
    'Your full reports are on your dashboard: profit and loss, cash flow, balance ' +
      'sheet and trial balance, month by month. All four download there as one PDF ' +
      'you can send on. Send *records* for this month at a glance.',
  );
}

/* ── the dashboard tap-through ───────────────────────────────────────────── */

/**
 * "Open my books", answered with a tap rather than a URL to remember.
 *
 * Rekoda is WhatsApp-native and until this existed nothing it ever said
 * linked anywhere: a merchant who wanted the statements had to leave the
 * thread, recall an address, type their number and wait for a code that
 * arrived back in the thread they had just left.
 *
 * The link is single use and short-lived, and it is not a weaker door than
 * the code it replaces. This thread is ALREADY the credential: it is where
 * the code is delivered, and it is what a confirmation moves money on. Anyone
 * holding the unlocked phone could ask for a code anyway.
 */
export function dashboardLink(url: string, minutes: number): Reply {
  return reply(
    `Here are your books 👇\n\n${url}\n\n` +
      `Tap within ${minutes} minutes and you will be signed in. The link works once, ` +
      'so do not forward it.',
  );
}

/**
 * The honest answer when this deployment has no web address configured.
 *
 * Never a broken link. A merchant who taps one and lands nowhere learns that
 * Rekoda's links do not work, and that is a lesson that outlasts the outage.
 */
export function dashboardUnavailable(): Reply {
  return reply(
    'I cannot open your books on the web just now. Send *records* and I will give you ' +
      'this month at a glance right here.',
  );
}

/* ── the records command ─────────────────────────────────────────────────── */

/**
 * "records" answered from the same SQL as the dashboard overview — figures a
 * merchant can act on in chat, with the full statements one tap away. No
 * customer appears here; these are totals, and this text crosses WhatsApp in
 * the clear.
 */
export function recordsSummary(input: {
  salesK: number;
  moneyInK: number;
  moneyOutK: number;
  owedToYouK: number;
}): Reply {
  if (
    input.salesK === 0 &&
    input.moneyInK === 0 &&
    input.moneyOutK === 0 &&
    input.owedToYouK === 0
  ) {
    return reply(
      'Nothing in your books yet this month. Record a sale or an expense and the totals build from there.',
    );
  }
  return reply(
    'Your books this month:\n' +
      `Sales ${formatKobo(input.salesK)}\n` +
      `Money in ${formatKobo(input.moneyInK)}\n` +
      `Money out ${formatKobo(input.moneyOutK)}\n` +
      `Owed to you ${formatKobo(input.owedToYouK)}\n\n` +
      'The full statements are on your dashboard.',
  );
}

/* ── the resend command ──────────────────────────────────────────────────── */

/** The document exists and is on its way again. Named, so they know which one. */
export function resending(reference: string): Reply {
  return reply(`Sending ${reference} again now.`);
}

/** Nothing has ever been issued — an honest miss, not an error. */
export function nothingToResend(): Reply {
  return reply(
    'There is no document to resend yet. When an invoice or receipt is issued, ask again and I will send the latest one.',
  );
}

/* ── messages Rekoda cannot read yet ─────────────────────────────────────── */

/**
 * A voice note or a photo arrived. Saying so costs nothing and keeps the
 * merchant moving; silently ignoring it teaches them the number is dead.
 */
export function onlyText(): Reply {
  return reply(
    'I can read typed messages, listen to voice notes and read photos of receipts. ' +
      'Type it, say it, or send the receipt, and I will record it.',
  );
}

/**
 * Two records for what may be one person, asked before either is touched.
 *
 * Rekoda cannot tell. "Ada 0803..., send it to accounts@bigco.com" is an
 * ordinary sentence, and guessing wrong would put one customer's address on
 * another customer's invoice. The merchant knows, so the merchant is asked,
 * and it rides the preview they are already reading rather than costing them
 * a second exchange.
 *
 * The tokens are rehydrated on the way out, so what a merchant reads is the
 * number and the address they typed.
 */
export function linkQuestion(survivorToken: string, orphanToken: string): string {
  return `Is ${orphanToken} the same customer as ${survivorToken}? Reply *yes* and I will save this and keep them together.`;
}

/**
 * A photograph arrived and could not be turned into words.
 *
 * OUR failure, so it says so and costs the merchant nothing: no allowance
 * moved. What it does NOT do is offer a second route for the photograph.
 * ADR 0024 fixed the pipeline — extraction, then the gateway, then a
 * reasoning model — precisely so that a bad day for the reader never
 * becomes a silent reroute of a customer's page somewhere else. Typing the amount is the way forward, and it is one line.
 */
export function photoUnavailable(): Reply {
  return reply(
    'I could not read that photo just now. Type what it says and I will record it, ' +
      'or send a clearer picture in a minute.',
  );
}

/**
 * A capability the plan names but the product does not have yet.
 *
 * The "right now I can" list is a claim and must stay true: a capability
 * appears here when it ships and not a day before.
 */
export function notYet(what: string): Reply {
  return reply(
    `${what} is not ready yet, but it is coming. Right now I can record sales, ` +
      'expenses and stock purchases, and answer *who owes me*, *records* and *payment details*.',
  );
}

/**
 * An expense is saved. Books moved, no document exists — an expense has no
 * customer to hand paper to, so the message says "in your books", never
 * "receipt" or "invoice".
 */
export function expenseSaved(amountK: number, description: string): Reply {
  return reply(`Saved ✅ ${formatKobo(amountK)} expense: ${description}. It is in your books.`);
}

/**
 * A forwarded order, turned into an invoice the merchant can send back.
 *
 * The order number comes first because it is what the customer's message
 * becomes, and a merchant asked "what happened to my order" needs something
 * to answer with. The invoice number follows because that is the document.
 */
export function orderRaised(orderNumber: string, invoiceNumber: string, totalK: number): Reply {
  return reply(
    `Saved ✅ ${orderNumber} is now ${invoiceNumber} for ${formatKobo(totalK)}.\n` +
      `Nothing has been paid yet. Send them the invoice and I will watch for the money.`,
  );
}

/**
 * A stock purchase is saved. The figure a merchant needs next is what they
 * still owe the supplier, so it is in the message when it exists — same
 * reasoning as the balance line in `issued`.
 */
export function purchaseSaved(
  amountK: number,
  owedK: number,
  /** The delivery, when the merchant counted one. Absent for a purchase in
   * prose, or for a service, and then this reads exactly as it always did. */
  arrived?: { name: string; onHand: number },
): Reply {
  const lines = [`Saved ✅ ${formatKobo(amountK)} stock purchase.`];
  if (arrived) lines.push(`${arrived.name} is now ${arrived.onHand} on hand.`);
  if (owedK > 0) lines.push(`${formatKobo(owedK)} still owed to your supplier.`);
  return reply(lines.join('\n'));
}

/**
 * A stranger. No account, so nothing can be recorded for them.
 *
 * Not silence: someone messaging a business number expects an answer, and
 * "who are you" is a worse first impression than an honest one.
 *
 * `webUrl` is the deployment's own web origin (REKODA_WEB_URL, passed in: this
 * package reads no environment), and the link is its sign-up page. Without a
 * usable origin the reply says so plainly rather than naming a domain that may
 * not be this deployment's, or not be live: a stranger who taps a dead link
 * learns that Rekoda's links do not work.
 */
export function noAccount(webUrl: string | null): Reply {
  const greeting =
    'Hello 👋 I keep the books for businesses on Rekoda, and I do not have an ' +
    'account for this number yet.';
  const start = webLink(webUrl, '/start');
  return reply(
    start
      ? // The link ends the message, on its own line: no punctuation after it
        // for a phone to fold into what it opens.
        `${greeting}\n\nIt takes a minute to set one up here:\n${start}`
      : // What is true: this deployment has no link to give. Not "check back
        // soon", which nothing here would make come true.
        `${greeting}\n\nI cannot share a sign-up link from here right now.`,
  );
}

/**
 * A page of the deployment's web app, as an absolute link: `path` under the
 * configured web origin (REKODA_WEB_URL, passed in; this package reads no
 * environment), or null when `webUrl` is not an http(s) origin. The one place
 * a reply turns the configured origin into a link.
 *
 * REKODA_WEB_URL is the deployment's web ORIGIN. The web app is mounted at its
 * root and its sign-in redirects are root-relative, so a configured path
 * (`https://host/app`) is not a base path Rekoda can serve: it gives null,
 * and the reply's honest no-link copy, rather than a link that leads nowhere.
 * Trailing slashes alone are the root.
 *
 * Built with the URL API, not by appending to the string: a query or fragment
 * in the configured value would otherwise swallow the path (`?x=1/start`).
 * The query, fragment and any credentials are dropped, since the link is sent
 * to whoever is on WhatsApp, and repeated slashes in `path` do not double.
 */
function webLink(webUrl: string | null, path: string): string | null {
  const raw = webUrl?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  // An origin, not an origin plus a base path: the web app is mounted at the
  // root (no Next basePath; Caddy serves it by hostname), so a link under a
  // configured path would lead nowhere. Only slashes count as the root.
  if (url.pathname.replace(/\/+/g, '') !== '') return null;
  url.username = '';
  url.password = '';
  url.search = '';
  url.hash = '';
  url.pathname = `/${path.replace(/\/{2,}/g, '/').replace(/^\/+/, '')}`;
  return url.toString();
}

/** Length ceiling. WhatsApp accepts 4096; nobody reads that far. */
export const MAX_REPLY_CHARS = 900;

/**
 * The one invariant every reply must satisfy before it is sent.
 *
 * Cheap to check and it catches the failure that matters: an interpolated
 * value — a model's clarification, a customer name — turning a three-line
 * message into a wall, or an empty string being sent as a message.
 */
export function isSendable(candidate: Reply): boolean {
  const text = candidate.text.trim();
  return text.length > 0 && text.length <= MAX_REPLY_CHARS;
}

/** Trim an over-long reply rather than send nothing. */
export function truncateForSending(candidate: Reply): Reply {
  const text = candidate.text.trim();
  if (text.length <= MAX_REPLY_CHARS) return reply(text);
  return reply(`${sliceWhole(text, MAX_REPLY_CHARS - 1).trimEnd()}…`);
}

/* ── stock ───────────────────────────────────────────────────────────────── */

export interface StockLine {
  name: string;
  onHand: number;
}

/**
 * What is on the shelf, lowest first.
 *
 * The order is the answer. A merchant checking stock is deciding what to buy
 * today, and an alphabetical list makes them read all of it to find the one
 * row that needed them. Nothing here is money, and nothing here is a customer.
 *
 * `rows` is a page; `count` and `outOfStock` are about the shop. They are
 * separate arguments for that reason, and the reply says what the page left
 * out rather than presenting itself as the whole list.
 */
export function stockList(rows: StockLine[], count: number, outOfStock: number): Reply {
  if (count === 0) {
    return reply(
      'You are not counting any stock yet. Tell me what you have, like ' +
        '*add 20 bags of rice*, and I will keep the count from there.',
    );
  }

  const heading = 'What you have on hand:';
  /* Empty shelves counted over the whole shop, not over the page. A merchant
   * with three empty shelves and a list that only had room for one must not
   * be told there is one. Rows arrive lowest first, so when exactly one has
   * run out it is `rows[0]` and it is always on the page: naming it is safe. */
  const warning =
    outOfStock === 0
      ? ''
      : outOfStock === 1 && rows[0] !== undefined && rows[0].onHand <= 0
        ? `\n\nYou have run out of ${rows[0].name}.`
        : `\n\n${outOfStock} of them have run out.`;

  /**
   * Fit the list to the message rather than letting the message be cut.
   *
   * `truncateForSending` is a backstop that slices at a character, and on a
   * list that means losing the last rows AND the two lines that say what was
   * left out and what has run out. So the budget is worked out first and the
   * rows fill what is left: fewer rows, but the count under them is still
   * true and the warning still arrives.
   *
   * The overflow line is reserved at its longest — the whole shop, which no
   * page ever leaves out — so the reservation can only be generous.
   */
  const overflowLine = (n: number) => `\n...and ${n} more on your dashboard.`;
  const budget = MAX_REPLY_CHARS - heading.length - warning.length - overflowLine(count).length;

  const lines: string[] = [];
  let used = 0;
  for (const r of rows) {
    const line = `\n${r.name}: ${r.onHand === 0 ? 'none left' : r.onHand}`;
    /* At least one row always, even a pathologically long name: a list with
     * no rows in it is not a stock list, and the backstop is behind us. */
    if (lines.length > 0 && used + line.length > budget) break;
    lines.push(line);
    used += line.length;
  }

  const hidden = count - lines.length;
  const overflow = hidden > 0 ? overflowLine(hidden) : '';
  return reply(`${heading}${lines.join('')}${overflow}${warning}`);
}

/** A stock change saved, with the figure that matters after it. */
/**
 * A high-risk confirmation went stale between the preview and the yes.
 *
 * Five minutes is the window a decision about disappearing stock or money
 * stays warm (Appendix D). Asking again is the safety working, and the copy
 * says what to do rather than what went wrong internally.
 */
export function confirmationLapsed(what: string): Reply {
  return reply(
    `That took a little too long, so I did not save ${what}. ` +
      'Record it again and I will show you a fresh preview.',
  );
}

export function stockSaved(name: string, delta: number, onHand: number): Reply {
  const moved = delta > 0 ? `Added ${delta} ${name}.` : `Removed ${Math.abs(delta)} ${name}.`;
  const left = onHand === 0 ? `You have none left.` : `You now have ${onHand}.`;
  return reply(`${moved} ${left}`);
}

/**
 * The graduation nudge (ADR 0019, fix-plan 6 M5d): sent ONCE, when lifetime
 * collections cross the pre-cap threshold. Framed as the success it is, with
 * the cap stated plainly and the next step named, because the alternative is
 * a merchant discovering the cap by having a customer's transfer refused.
 */
export function graduationNudge(collectedK: number, capK: number): Reply {
  return reply(
    `Milestone 🎉 Your shop has now collected ${formatKobo(collectedK)} by bank transfer.\n\n` +
      `One thing to plan for: Paystack Starter accounts stop collecting at ${formatKobo(capK)} lifetime. ` +
      `Registering your business with CAC removes that cap, and Paystack can help with the registration itself.\n\n` +
      `Nothing changes today. This is just early notice so it never interrupts a sale.`,
  );
}

/**
 * A customer told a merchant's shop to stop (PR-135).
 *
 * Deliberately different words from `optedOut()`, which a MERCHANT reads
 * about their own books. This person is somebody's customer: they have no
 * records with Rekoda, they did not sign up for anything, and the sentence
 * should not imply otherwise. It names the shop's messages, not Rekoda's.
 */
export function customerOptedOut(): Reply {
  return reply(
    'Done. You will not get messages from this shop again.\n\n' +
      'Reply *START* if you change your mind.',
  );
}

/** And the way back. */
export function customerOptedIn(): Reply {
  return reply('Thank you. You will get messages from this shop again.');
}

/* ── one real purchase, one financial truth (G-81, OD-23) ─────────────── */

/** The purchase a new one may be, as the merchant is told about it. */
export interface PurchaseIdentitySubject {
  /** Already booked, or a preview still waiting for a yes. */
  readonly state: 'pending' | 'booked';
  readonly amountK: number;
  /** Whose it is, from the side of the member being asked. */
  readonly owner: 'you' | 'another_member' | 'unknown';
  /** When it was booked; null while it waits. */
  readonly bookedAt: Date | null;
  /** The bill a purchase on credit raised, if any: a number both sides share. */
  readonly billNumber: string | null;
  /** What the matching record is (G-87); absent means a stock purchase. */
  readonly kind?: 'purchase' | 'expense';
  /** What the spend being asked about is (G-87); absent means a purchase. */
  readonly asking?: 'purchase' | 'expense';
}

/** A question across kinds (G-87): a purchase and an expense, either way. */
const acrossKinds = (s: PurchaseIdentitySubject) =>
  (s.kind ?? 'purchase') !== 'purchase' || (s.asking ?? 'purchase') !== 'purchase';

/** "today at 10:42" or "yesterday at 22:15", Lagos time (UTC+1, no DST). */
function lagosWhen(at: Date, now: Date): string {
  const lagos = (d: Date) => new Date(d.getTime() + 3_600_000);
  const a = lagos(at);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const clock = a.toISOString().slice(11, 16);
  const today = lagos(now);
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (day(a) === day(today)) return `today at ${clock}`;
  if (day(a) === day(yesterday)) return `yesterday at ${clock}`;
  return `on ${day(a)} at ${clock}`;
}

function identityLead(subject: PurchaseIdentitySubject, now: Date): string {
  const amount = formatKobo(subject.amountK);
  if (subject.state === 'booked') {
    const by =
      subject.owner === 'you'
        ? ', sent by you'
        : subject.owner === 'another_member'
          ? ', sent by another member'
          : '';
    const bill = subject.billNumber ? ` (bill ${subject.billNumber})` : '';
    const when = subject.bookedAt ? ` ${lagosWhen(subject.bookedAt, now)}` : '';
    const what = subject.kind === 'expense' ? 'An expense' : 'A stock purchase';
    return `${what} of ${amount} was already saved${when}${by}${bill}.`;
  }
  const from = subject.owner === 'another_member' ? ', from another member' : '';
  const what = subject.kind === 'expense' ? 'expense' : 'stock purchase';
  return `A preview of a ${amount} ${what} is already waiting for a yes${from}.`;
}

const IDENTITY_CHOICES_ACROSS =
  'Reply *same* if it is the same one, and nothing more will be saved.\n' +
  'Reply *separate* if it is a different one, and I will show it to you to check first.';

const IDENTITY_CHOICES =
  'Reply *same* if it is the same one, and nothing more will be saved.\n' +
  'Reply *separate* if it is a different purchase, and I will show it to you to check first.';

const IDENTITY_CHOICES_MANY =
  'Reply *same* if it is one of them, and nothing more will be saved.\n' +
  'Reply *separate* if it is different from all of them, and I will show it to you to check first.';

/** How the question opens: every record it names, never only one. */
/**
 * How many records the question names, whether something new came in since
 * it was last asked, and what kind each named record is (G-87): a question
 * naming a purchase and an expense never calls them all stock purchases.
 */
interface IdentityQuestionOptions {
  readonly named?: number;
  readonly newSince?: boolean;
  readonly kinds?: readonly ('purchase' | 'expense')[];
}

function identityQuestionText(
  subject: PurchaseIdentitySubject,
  now: Date,
  options: IdentityQuestionOptions,
): string {
  const named = options.named ?? 1;
  const lead = options.newSince ? 'Something new came in since I asked. ' : '';
  if (named > 1) {
    const mixed = acrossKinds(subject) || (options.kinds ?? []).includes('expense');
    const what = mixed ? 'purchases or expenses' : 'stock purchases';
    return (
      `${lead}I found ${named} ${what} of ${formatKobo(subject.amountK)} already saved or ` +
      `waiting in the last 24 hours. Is this the same ${mixed ? 'one' : 'purchase'}?\n\n` +
      IDENTITY_CHOICES_MANY
    );
  }
  if (acrossKinds(subject)) {
    return `${lead}${identityLead(subject, now)} Is this the same one?\n\n${IDENTITY_CHOICES_ACROSS}`;
  }
  return `${lead}${identityLead(subject, now)} Is this the same purchase?\n\n${IDENTITY_CHOICES}`;
}

/**
 * A stock purchase that may be one already saved or already waiting (G-81).
 * Asked, never silently dropped and never silently booked: nothing is saved
 * until the merchant says which, and "separate" still shows a preview. It
 * names EVERY record it is about (the answer is about exactly those): one
 * in full, or how many. It names the total, the time and a bill number,
 * never a supplier or a product, so nothing in it needs a name.
 */
export function purchaseIdentityQuestion(
  subject: PurchaseIdentitySubject,
  now: Date,
  options: IdentityQuestionOptions = {},
): Reply {
  return reply(identityQuestionText(subject, now, options));
}

/**
 * A "yes" that reached a purchase matching one booked since its preview was
 * shown (G-81): the purchase work refused it before writing anything, and
 * the merchant is asked instead.
 */
export function purchaseIdentityAtYes(subject: PurchaseIdentitySubject, now: Date): Reply {
  return reply(`Nothing was saved from your yes. ${identityQuestionText(subject, now, {})}`);
}

/**
 * A "yes", "na so", "no" or a doubtful answer to the identity question
 * (G-81): never an answer, and never a confirmation of an older preview.
 */
export function purchaseIdentityReask(
  /** What the held spend is (G-87): an expense is never called a purchase. */
  options: { readonly afterNo?: boolean; readonly kind?: 'purchase' | 'expense' } = {},
): Reply {
  const what =
    options.kind === 'expense'
      ? 'whether this expense is a new one'
      : 'whether this is a second purchase';
  return reply(
    `Please reply *same* or *separate*, so I know ${what}. ` +
      'Nothing was saved.' +
      /* Never "cancel" here: it withdraws every waiting preview in the
       * business, another member's too (Codex review of 5bfe87e). "same"
       * closes this question and saves nothing more. */
      (options.afterNo ? ' If you do not want it saved, reply *same*: nothing more is saved.' : ''),
  );
}

/**
 * A yes sent while a preview was waiting, which another yes since found to
 * match a purchase already saved (G-81, Codex review): nothing is saved from
 * this yes, and nothing older is claimed in its place.
 */
export function previewUnderQuestion(): Reply {
  return reply(
    'Nothing was saved from your yes. That preview matches a record already saved, and ' +
      'the member who said yes to it is being asked whether it is the same one.',
  );
}

/** "same": nothing more is saved, and the merchant is pointed at the record. */
export function samePurchase(
  subject: PurchaseIdentitySubject | null,
  now: Date,
  /** A plan without Chat (G-65): nothing that invites a refused yes or resend. */
  options: { readonly withoutChat?: boolean } = {},
): Reply {
  if (options.withoutChat && subject?.state !== 'booked') {
    return reply(
      subject
        ? 'OK, nothing more was saved. The earlier preview of that purchase cannot be saved on ' +
            'your current plan.'
        : 'OK, nothing more was saved. The earlier record of that purchase is no longer waiting.',
    );
  }
  if (!subject) {
    return reply(
      'OK, nothing more was saved. The earlier record of that purchase is no longer ' +
        'waiting, so check your records before you send the purchase again.',
    );
  }
  if (subject.state === 'booked') {
    const when = subject.bookedAt ? ` ${lagosWhen(subject.bookedAt, now)}` : '';
    const bill = subject.billNumber ? ` (bill ${subject.billNumber})` : '';
    const what = subject.kind === 'expense' ? 'expense' : 'purchase';
    return reply(
      `OK, nothing more was saved. The ${formatKobo(subject.amountK)} ${what} saved` +
        `${when}${bill} stays as it is.`,
    );
  }
  if (subject.kind === 'expense') {
    return reply(
      subject.owner === 'another_member'
        ? 'OK, nothing more was saved. The preview another member sent of that expense is ' +
            'still waiting for a yes.'
        : 'OK, nothing more was saved. The preview of that expense is still waiting for a yes.',
    );
  }
  /* Never "only the member who sent it": any member may confirm a waiting
   * preview (OD-15), so saying otherwise would be a restriction the next yes
   * does not enforce. */
  return reply(
    subject.owner === 'another_member'
      ? 'OK, nothing more was saved. The preview another member sent of that purchase is ' +
          'still waiting for a yes.'
      : 'OK, nothing more was saved. The preview of that purchase is still waiting for a yes.',
  );
}

/** "separate": a FRESH preview, which only a normal yes saves. */
export function separatePurchase(preview: Reply, kind: 'purchase' | 'expense' = 'purchase'): Reply {
  return reply(`OK, this is a separate ${kind}.\n\n${preview.text}`);
}

/** "same" or "separate" after the identity question closed (G-81). */
export function purchaseIdentityClosed(
  options: { readonly freshPreviewWaiting?: boolean } = {},
): Reply {
  if (options.freshPreviewWaiting) {
    return reply(
      'That question was already answered, and the preview it made is still waiting for a ' +
        'yes. Nothing more was saved.',
    );
  }
  return reply(
    'That question has closed, so nothing was saved. If it is a separate one, ' +
      'send it as a new message.',
  );
}
