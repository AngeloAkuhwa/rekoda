/**
 * CG5: a correction that also states another record (OD-79; owner ruling OWN-102(2): a correction
 * mixed with another instruction is asked about). Two shapes reached the replacement before:
 *  (a) a draft that names nobody outside the anonymous-sale word check (an expense, an order), whose
 *      other record reuses the draft's figures, so `correctionHoldsOtherFigures` saw nothing;
 *  (b) an anonymous sale whose other sale names a customer, returned before the word check.
 * Either way the replacement preview showed only the corrected record, and a "yes" to it dropped the
 * other one. Now each is asked about: the waiting draft is unchanged and nothing is booked.
 */
import { describe, expect, it } from 'vitest';
import { replies } from '@rekoda/core';
import { identity, sql, withBusiness } from '@rekoda/db';
import { buildRunner } from '../jobs/jobs.module.js';
import {
  db,
  deps,
  messagePayload,
  post,
  stubSender,
  stubTransport,
  useMetaWebhookHarness,
  workerDb,
} from './meta-webhook.fixtures.js';

useMetaWebhookHarness();

const OWNER = '2348031234567';

const expense = (amount: number) => ({
  intent: 'RecordExpense',
  description: 'fuel for generator',
  amount,
  category: 'utilities',
  paymentMethod: 'cash',
});
const ANON_SALE = {
  intent: 'RecordSale',
  customer: { kind: 'none' },
  items: [{ name: 'cap', quantity: 3, unitPrice: 50_000 }],
  statedTotal: 150_000,
  reportedPayment: 0,
  paymentMethod: 'transfer',
  discount: null,
  deliveryFee: null,
  dueDescription: null,
};
const TEN_ANKARA = {
  intent: 'RecordPurchase',
  supplierMention: null,
  description: 'ankara',
  amount: 50_000,
  reportedPayment: 50_000,
  paymentMethod: 'cash',
  productMention: 'ankara',
  quantity: 10,
};
/* The model reads only the other sentence's customer into the corrected sale. */
const FOUR_TO_BOLA = {
  ...ANON_SALE,
  customer: { kind: 'mention', mention: 'Bola' },
  items: [{ name: 'cap', quantity: 4, unitPrice: 50_000 }],
  statedTotal: 200_000,
};

async function send(text: string, wamid: string, reading?: unknown) {
  if (reading) stubTransport.replyWith(reading);
  await post(messagePayload(OWNER, wamid, text));
  const runner = buildRunner(workerDb, db, deps);
  while (await runner.runOnce()) {
    /* keep going */
  }
}

async function seed() {
  const user = await identity.upsertUserByPhone(db, `+${OWNER}`);
  return identity.createBusinessWithOwner(db, {
    name: 'Walk-in Caps',
    businessType: null,
    ownerUserId: user.id,
  });
}

/** Every record draft with its command, oldest first. */
const drafts = (businessId: string) =>
  withBusiness(db, businessId, (tx) =>
    tx.execute<{ id: string; intent: string; state: string; command: unknown }>(sql`
      SELECT id, intent, state, command FROM command_drafts
       WHERE business_id = ${businessId}::uuid AND intent NOT IN ('Query', 'Unclear')
       ORDER BY insertion_seq`),
  ).then((rows) => [...rows]);

const booked = (businessId: string) =>
  withBusiness(db, businessId, async (tx) => ({
    invoices: Number(
      (
        await tx.execute<{ n: string }>(
          sql`SELECT count(*)::text AS n FROM invoices WHERE business_id = ${businessId}::uuid`,
        )
      )[0]?.n ?? 0,
    ),
    expenses: [
      ...(await tx.execute<{ amount_k: number }>(sql`
        SELECT amount_k::int AS amount_k FROM expenses
         WHERE business_id = ${businessId}::uuid ORDER BY created_at`)),
    ].map((r) => r.amount_k),
  }));

describe('CG5: a correction that also states another record (OD-79)', () => {
  it('(a) "No, 6k not 5k. Paid 6k for diesel as well" leaves the waiting expense as it was', async () => {
    const business = await seed();
    await send('fuel 5k cash', 'wamid.OR-EXP', expense(5_000));
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);

    const sent = stubSender.sent.length;
    await send('No, 6k not 5k. Paid 6k for diesel as well', 'wamid.OR-EXP-FIX', expense(6_000));
    expect(stubSender.sent.length).toBe(sent + 1);
    expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
    /* The same draft with the same command, no replacement to confirm, nothing booked. */
    expect(await drafts(business.id)).toEqual(before);
    expect(await booked(business.id)).toEqual({ invoices: 0, expenses: [] });
    /* The shown preview is still the one a "yes" confirms: ₦5,000, booked once (independent review
     * of #449 at af4d7b6). */
    await send('yes', 'wamid.OR-EXP-YES1');
    await send('yes', 'wamid.OR-EXP-YES2');
    expect(await booked(business.id)).toEqual({ invoices: 0, expenses: [500_000] });
  });

  it.each([
    ['SALE', 'No, 4 not 3. Sold 4 caps at 50k to Bola'],
    /* No punctuation between the two (independent review of #449 at af4d7b6). */
    ['BARE', 'No 4 not 3 sold 4 caps at 50k to Bola'],
  ])('(b) %s: %j leaves the anonymous sale as it was', async (id, text) => {
    const business = await seed();
    await send('Sold 3 caps for 150k', `wamid.OR-${id}`, ANON_SALE);
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);

    const sent = stubSender.sent.length;
    await send(text, `wamid.OR-${id}-FIX`, FOUR_TO_BOLA);
    expect(stubSender.sent.length).toBe(sent + 1);
    expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
    expect(await drafts(business.id)).toEqual(before);
    expect(await booked(business.id)).toEqual({ invoices: 0, expenses: [] });
  });

  it.each([
    ['PLAIN', 'No, fuel was 6k not 5k'],
    /* The replaced figure after a comma is the same correction (Codex on #449 at af4d7b6). */
    ['COMMA', 'No, paid 6k, not 5k'],
  ])('%s: %j still replaces the preview and books ₦6,000 once', async (id, text) => {
    const business = await seed();
    await send('fuel 5k cash', `wamid.OR-${id}`, expense(5_000));
    await send(text, `wamid.OR-${id}-FIX`, expense(6_000));
    expect((await drafts(business.id)).map((r) => `${r.intent}:${r.state}`)).toEqual([
      'RecordExpense:superseded',
      'RecordExpense:pending',
    ]);
    await send('yes', `wamid.OR-${id}-YES1`);
    await send('yes', `wamid.OR-${id}-YES2`);
    expect((await booked(business.id)).expenses).toEqual([600_000]);
  });

  /* Two fields of the one sale corrected together, the second opened by its own payment verb
   * (Codex on #449 at a90eef3): one correction, not another record. */
  it('"No, price 60k not 50k, she paid 50k not 40k" replaces the anonymous sale', async () => {
    const business = await seed();
    const sale = { ...ANON_SALE, reportedPayment: 40_000 };
    await send('Sold 3 caps at 50k, she paid 40k', 'wamid.OR-TWO', sale);
    await send('No, price 60k not 50k, she paid 50k not 40k', 'wamid.OR-TWO-FIX', {
      ...sale,
      items: [{ name: 'cap', quantity: 3, unitPrice: 60_000 }],
      statedTotal: 180_000,
      reportedPayment: 50_000,
    });
    expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
    const rows = await drafts(business.id);
    expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
      'RecordSale:superseded',
      'RecordSale:pending',
    ]);
    expect(rows[1]!.command).toMatchObject({
      items: [{ name: 'cap', quantity: 3, unitPrice: 60_000 }],
      reportedPayment: 50_000,
    });
  });

  /* A record restated with the draft's own count and an inline price correction (Codex on #449 at
   * 48af8d5): one correction, not another record. A purchase, whose correction this gate decides (an
   * anonymous sale is also held to the words its draft explains, #437, which "bought" is not). */
  it('"No, bought 10 ankara for 60k not 50k" replaces the waiting purchase', async () => {
    const business = await seed();
    const purchase = TEN_ANKARA;
    await send('bought 10 ankara for 50k cash', 'wamid.OR-INLINE', purchase);
    expect((await drafts(business.id)).map((r) => r.state)).toEqual(['pending']);
    await send('No, bought 10 ankara for 60k not 50k', 'wamid.OR-INLINE-FIX', {
      ...purchase,
      amount: 60_000,
      reportedPayment: 60_000,
    });
    expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
    const rows = await drafts(business.id);
    expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
      'RecordPurchase:superseded',
      'RecordPurchase:pending',
    ]);
    expect(rows[1]!.command).toMatchObject({ amount: 60_000, quantity: 10 });
  });

  /* A purchase of another product whose count and replaced price happen to be the draft's passes
   * every earlier gate; it is asked about and the waiting purchase is unchanged (independent review
   * of #449 at af6baf7: it replaced the ankara purchase). */
  it('"No, bought 10 lace for 60k not 50k" leaves the purchase as it was', async () => {
    const business = await seed();
    await send('bought 10 ankara for 50k cash', 'wamid.OR-LACE', TEN_ANKARA);
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    await send('No, bought 10 lace for 60k not 50k', 'wamid.OR-LACE-FIX', {
      ...TEN_ANKARA,
      amount: 60_000,
      reportedPayment: 60_000,
    });
    expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
    expect(await drafts(business.id)).toEqual(before);
  });

  /* A stored supplier name longer than three words is offered whole (Codex on #449 at e28c3cd). */
  it('"No, I bought 12 ankara from Musa Trading Company Limited not 10" replaces the purchase from that supplier', async () => {
    const business = await seed();
    const name = 'Musa Trading Company Limited';
    const fromMusa = { ...TEN_ANKARA, supplierMention: name };
    await send(`bought 10 ankara from ${name} for 50k cash`, 'wamid.OR-SUP-LONG', fromMusa);
    const before = await drafts(business.id);
    expect(before[0]!.command).toMatchObject({ supplierMention: null });
    await send(`No, I bought 12 ankara from ${name} not 10`, 'wamid.OR-SUP-LONG-FIX', {
      ...fromMusa,
      quantity: 12,
    });
    expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
    const rows = await drafts(business.id);
    expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
      'RecordPurchase:superseded',
      'RecordPurchase:pending',
    ]);
  });

  /* The purchase's own supplier repeated in its correction (Codex on #449 at c49d976). The stored
   * draft keeps only the supplier's vault id (`supplierMention: null`), so the stated supplier is
   * compared with it by match key: the purchase's own is one correction, anyone else is asked about. */
  it.each([
    ['OWN', 'No, I bought 12 ankara from Musa not 10', true],
    ['OTHER', 'No, I bought 12 ankara from Tunde not 10', false],
  ])('%s: %j beside the purchase from Musa', async (id, text, replaces) => {
    const business = await seed();
    const fromMusa = { ...TEN_ANKARA, supplierMention: 'Musa' };
    await send('bought 10 ankara from Musa for 50k cash', `wamid.OR-SUP-${id}`, fromMusa);
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    /* The real stored representation: no name, the vault id only. */
    expect(before[0]!.command).toMatchObject({ supplierMention: null });
    expect(typeof (before[0]!.command as { supplierId?: unknown }).supplierId).toBe('string');
    await send(text, `wamid.OR-SUP-${id}-FIX`, {
      ...fromMusa,
      supplierMention: id === 'OWN' ? 'Musa' : 'Tunde',
      quantity: 12,
    });
    if (replaces) {
      expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
      const rows = await drafts(business.id);
      expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
        'RecordPurchase:superseded',
        'RecordPurchase:pending',
      ]);
      expect(rows[1]!.command).toMatchObject({ quantity: 12, supplierMention: null });
    } else {
      expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
      expect(await drafts(business.id)).toEqual(before);
    }
  });

  /* A supplier whose stored name keeps its own punctuation (Codex on #449 at 7290bf9 and d7da10c):
   * its match key keeps the punctuation, so the handler must offer the name as typed for the stored
   * supplier id to be recognised. Before the fix only "Musa", "Musa Nig" ... were offered, none
   * matched, and the purchase's own correction was asked about. */
  /* The purchase's own supplier named only as its payment's payee (Codex on #449 at cc2a06d). The
   * stored draft keeps only the supplier's vault id, so the payee must be offered for the match-key
   * lookup; before the fix only names after "from" were, and this correction was asked about. */
  it.each([
    ['PAYEE', 'No, I bought 12 ankara not 10. I paid 50k to Musa', 'Musa', true],
    ['PAYEE-OTHER', 'No, I bought 12 ankara not 10. I paid 50k to Tunde', 'Tunde', false],
  ])('%s: %j beside the purchase from Musa', async (id, text, payee, replaces) => {
    const business = await seed();
    const fromMusa = { ...TEN_ANKARA, supplierMention: 'Musa' };
    await send('bought 10 ankara from Musa for 50k cash', `wamid.OR-PAY-${id}`, fromMusa);
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    expect(before[0]!.command).toMatchObject({ supplierMention: null });
    await send(text, `wamid.OR-PAY-${id}-FIX`, {
      ...fromMusa,
      supplierMention: payee,
      quantity: 12,
    });
    if (replaces) {
      expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
      const rows = await drafts(business.id);
      expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
        'RecordPurchase:superseded',
        'RecordPurchase:pending',
      ]);
      expect(rows[1]!.command).toMatchObject({
        quantity: 12,
        supplierId: (before[0]!.command as { supplierId: string }).supplierId,
      });
    } else {
      expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
      expect(await drafts(business.id)).toEqual(before);
    }
  });

  it.each([
    ['PAREN', 'Musa (Nig) Ltd', 'No, I bought 12 ankara from Musa (Nig) Ltd not 10', true],
    ['STOP', 'Musa Trading Ltd.', 'No, I bought 12 ankara from Musa Trading Ltd. not 10', true],
    ['OTHER', 'Musa (Nig) Ltd', 'No, I bought 12 ankara from Tunde (Nig) Ltd not 10', false],
    /* The punctuated supplier named only as the payee (Codex on #449 at 6705f89): before the fix
     * only "Musa" was offered from "to Musa (Nig) Ltd", and the correction was asked about. */
    [
      'PAYEE-PAREN',
      'Musa (Nig) Ltd',
      'No, I bought 12 ankara not 10. I paid 50k to Musa (Nig) Ltd',
      true,
    ],
  ])('%s: the purchase from %s, then %j', async (id, supplier, text, replaces) => {
    const business = await seed();
    const fromSupplier = { ...TEN_ANKARA, supplierMention: supplier };
    await send(
      `bought 10 ankara from ${supplier} for 50k cash`,
      `wamid.OR-PSUP-${id}`,
      fromSupplier,
    );
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    expect(before[0]!.command).toMatchObject({ supplierMention: null });
    expect(typeof (before[0]!.command as { supplierId?: unknown }).supplierId).toBe('string');
    await send(text, `wamid.OR-PSUP-${id}-FIX`, {
      ...fromSupplier,
      supplierMention: id === 'OTHER' ? 'Tunde (Nig) Ltd' : supplier,
      quantity: 12,
    });
    if (replaces) {
      expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
      const rows = await drafts(business.id);
      expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
        'RecordPurchase:superseded',
        'RecordPurchase:pending',
      ]);
      expect(rows[1]!.command).toMatchObject({ quantity: 12, supplierMention: null });
      expect(rows[1]!.command).toMatchObject({
        supplierId: (before[0]!.command as { supplierId: string }).supplierId,
      });
    } else {
      expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
      expect(await drafts(business.id)).toEqual(before);
    }
  });

  /* A payee in a one-figure head after a correction (independent review of #449 at 4185f07): the
   * expense was replaced and the payment to Musa dropped. Now it is asked about. */
  it('"No, 6k not 5k. Paid Musa 6k, not 5k" leaves the waiting expense as it was', async () => {
    const business = await seed();
    await send('fuel 5k cash', 'wamid.OR-MUSA', expense(5_000));
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    await send('No, 6k not 5k. Paid Musa 6k, not 5k', 'wamid.OR-MUSA-FIX', expense(6_000));
    expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
    expect(await drafts(business.id)).toEqual(before);
    expect(await booked(business.id)).toEqual({ invoices: 0, expenses: [] });
  });

  /* The waiting purchase restated whole with its payment corrected (Codex on #449 at 4185f07): one
   * correction, replaced. */
  it('"Sorry, bought 10 ankara for 50k, paid 50k not 40k" replaces the waiting purchase', async () => {
    const business = await seed();
    const paid40k = { ...TEN_ANKARA, reportedPayment: 40_000 };
    await send('bought 10 ankara for 50k, paid 40k cash', 'wamid.OR-PAY', paid40k);
    expect((await drafts(business.id)).map((r) => r.state)).toEqual(['pending']);
    await send('Sorry, bought 10 ankara for 50k, paid 50k not 40k', 'wamid.OR-PAY-FIX', {
      ...paid40k,
      reportedPayment: 50_000,
    });
    expect(stubSender.lastText).not.toBe(replies.correctionNotClear().text);
    const rows = await drafts(business.id);
    expect(rows.map((r) => `${r.intent}:${r.state}`)).toEqual([
      'RecordPurchase:superseded',
      'RecordPurchase:pending',
    ]);
    expect(rows[1]!.command).toMatchObject({ amount: 50_000, reportedPayment: 50_000 });
  });

  /* A return whose figures happen to be the purchase's, before a payment correction (independent
   * review of #449 at 07bc563): asked about, never replacing the purchase and dropping the return. */
  it('"Sorry, returned 10 ankara for 50k, paid 50k not 40k" leaves the purchase as it was', async () => {
    const business = await seed();
    const paid40k = { ...TEN_ANKARA, reportedPayment: 40_000 };
    await send('bought 10 ankara for 50k, paid 40k cash', 'wamid.OR-RET', paid40k);
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    await send('Sorry, returned 10 ankara for 50k, paid 50k not 40k', 'wamid.OR-RET-FIX', {
      ...paid40k,
      reportedPayment: 50_000,
    });
    expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
    expect(await drafts(business.id)).toEqual(before);
  });

  /* Money coming in after an expense correction (independent review of #449 at a430bed): another
   * record, asked about, never replacing the expense and dropping the receipt. */
  it('"No, 6k not 5k, received 6k" leaves the waiting expense as it was', async () => {
    const business = await seed();
    await send('fuel 5k cash', 'wamid.OR-RCV', expense(5_000));
    const before = await drafts(business.id);
    expect(before.map((r) => r.state)).toEqual(['pending']);
    await send('No, 6k not 5k, received 6k', 'wamid.OR-RCV-FIX', expense(6_000));
    expect(stubSender.lastText).toBe(replies.correctionNotClear().text);
    expect(await drafts(business.id)).toEqual(before);
  });
});
