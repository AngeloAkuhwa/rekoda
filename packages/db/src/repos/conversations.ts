/**
 * The conversation record (MASTER-PLAN §5.3.2).
 *
 * Every write here takes a `TenantDb` — a handle that is already pinned — so
 * a message cannot be filed against the wrong business by forgetting an
 * argument. Both tables are under row-level security.
 *
 * `body` is TOKENISED text or nothing. This file has no vault key and no way
 * to obtain one; storing a raw message through it is not an oversight that
 * could happen, it is a value the caller would have to construct by hand.
 */
import { type SQL, and, desc, eq, inArray, isNull, notInArray, sql } from 'drizzle-orm';
import {
  CONFIRMATION_TTL_SECONDS,
  PURCHASE_QUESTION_SECONDS,
  sanitizeCommandForPersistence,
  type ConfirmationContext,
} from '@rekoda/core';
import type { Db, TenantDb } from '../client.js';
import { commandDrafts, conversationMessages, conversations } from '../schema/ops.js';
import { markTrialNoticeUndelivered } from './subscriptions.js';
import { markReminderReplyNoticeUndelivered } from './reminders.js';

export type Channel = 'meta' | 'twilio' | 'simulator';
export type Direction = 'inbound' | 'outbound';
export type MessageKind = 'text' | 'voice' | 'media' | 'interactive';

/**
 * The business's thread on this channel, creating it the first time.
 *
 * `ON CONFLICT DO NOTHING` against `conversations_merchant_ux` (F.2's
 * partial merchant unique, migration 0087) rather than select-then-insert:
 * two messages arriving together would otherwise both find no thread and
 * both create one.
 */
export async function threadFor(
  tx: TenantDb,
  businessId: string,
  channel: Channel,
): Promise<string> {
  const inserted = await tx
    .insert(conversations)
    /* Classified at birth (F.6, PR-058a-2): every thread this function
     * mints is the merchant talking to Rekoda, so the backfill's tail
     * only ever shrinks. Customer threads arrive through
     * `resolveThread`, never through here. The conflict target is the
     * PARTIAL merchant unique (058a-4), so the race lands on the same
     * row it always did. */
    .values({ businessId, channel, conversationKind: 'MERCHANT' })
    .onConflictDoNothing({
      target: [conversations.businessId, conversations.channel],
      where: sql`conversation_kind = 'MERCHANT'`,
    })
    .returning({ id: conversations.id });

  const created = inserted[0];
  if (created) return created.id;

  const existing = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.businessId, businessId),
        eq(conversations.channel, channel),
        eq(conversations.conversationKind, 'MERCHANT'),
      ),
    )
    .limit(1);

  const row = existing[0];
  if (!row) throw new Error('threadFor: conflict reported but no existing thread found');
  return row.id;
}

/* ── the thread resolver (Appendix F.2; PR-058a-3) ─────────────────────── */

/**
 * Which thread a message belongs to, stated as an identity rather than
 * assumed from a channel. MERCHANT is the old world, verbatim; CUSTOMER is
 * F.2's routing key — businessId + channel + channelAccountId +
 * participantBlindIndex — which can RESOLVE today and can only CREATE once
 * 058a-4 replaces the broad unique with the two partial constraints.
 */
export type ThreadTarget =
  | { kind: 'MERCHANT'; businessId: string; channel: Channel }
  | {
      kind: 'CUSTOMER';
      businessId: string;
      channel: Channel;
      channelAccountId: string;
      participantBlindIndex: string;
      participantIndexKeyVersion: string;
      customerId?: string | null;
    };

export async function resolveThread(tx: TenantDb, target: ThreadTarget): Promise<string> {
  if (target.kind === 'MERCHANT') {
    /* The old rule was CORRECT for merchant threads: exactly one per
     * business per channel. Same function, same row. */
    return threadFor(tx, target.businessId, target.channel);
  }

  const rows = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.businessId, target.businessId),
        eq(conversations.channel, target.channel),
        eq(conversations.conversationKind, 'CUSTOMER'),
        eq(conversations.channelAccountId, target.channelAccountId),
        eq(conversations.participantBlindIndex, target.participantBlindIndex),
        eq(conversations.participantIndexKeyVersion, target.participantIndexKeyVersion),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (row) return row.id;

  /* Enabled by 058a-4's partial constraints: a new customer's first
   * message mints their thread, and the F.2 unique makes the race land
   * every writer on one row. */
  const inserted = await tx
    .insert(conversations)
    .values({
      businessId: target.businessId,
      channel: target.channel,
      conversationKind: 'CUSTOMER',
      channelAccountId: target.channelAccountId,
      participantBlindIndex: target.participantBlindIndex,
      participantIndexKeyVersion: target.participantIndexKeyVersion,
      ...(target.customerId ? { customerId: target.customerId } : {}),
    })
    .onConflictDoNothing({
      target: [
        conversations.businessId,
        conversations.channel,
        conversations.channelAccountId,
        conversations.participantBlindIndex,
        conversations.participantIndexKeyVersion,
      ],
      where: sql`conversation_kind = 'CUSTOMER' AND participant_blind_index IS NOT NULL`,
    })
    .returning({ id: conversations.id });
  const created = inserted[0];
  if (created) return created.id;

  const raced = await tx
    .select({ id: conversations.id })
    .from(conversations)
    .where(
      and(
        eq(conversations.businessId, target.businessId),
        eq(conversations.channel, target.channel),
        eq(conversations.conversationKind, 'CUSTOMER'),
        eq(conversations.channelAccountId, target.channelAccountId),
        eq(conversations.participantBlindIndex, target.participantBlindIndex),
        eq(conversations.participantIndexKeyVersion, target.participantIndexKeyVersion),
      ),
    )
    .limit(1);
  const winner = raced[0];
  if (!winner) throw new Error('resolveThread: conflict reported but no thread found');
  return winner.id;
}

export interface InboundMessage {
  businessId: string;
  channel: Channel;
  kind: MessageKind;
  /** Tokenised. Null when the message was answered without ever being read. */
  body: string | null;
  /** Provider message id — the idempotency key. */
  providerMessageId: string;
}

/**
 * Record one inbound message, exactly once.
 *
 * The provider's message id is unique across the table, so a job that runs
 * twice — a reclaimed lock, a retried delivery — writes one row. The caller
 * gets `false` and knows not to act on it again.
 */
export async function recordInbound(
  tx: TenantDb,
  message: InboundMessage,
  thread?: ThreadTarget,
): Promise<{ id: string; isNew: boolean }> {
  const conversationId = await resolveThread(
    tx,
    thread ?? { kind: 'MERCHANT', businessId: message.businessId, channel: message.channel },
  );

  const inserted = await tx
    .insert(conversationMessages)
    .values({
      businessId: message.businessId,
      conversationId,
      direction: 'inbound',
      kind: message.kind,
      body: message.body,
      providerMessageId: message.providerMessageId,
    })
    .onConflictDoNothing({ target: [conversationMessages.providerMessageId] })
    .returning({ id: conversationMessages.id });

  const created = inserted[0];
  if (created) return { id: created.id, isNew: true };

  const existing = await tx
    .select({ id: conversationMessages.id })
    .from(conversationMessages)
    .where(eq(conversationMessages.providerMessageId, message.providerMessageId))
    .limit(1);

  const row = existing[0];
  if (!row) throw new Error('recordInbound: conflict reported but no existing message found');
  return { id: row.id, isNew: false };
}

/**
 * When the merchant last wrote to Rekoda's number (G-67), and what time the
 * DATABASE thinks it is.
 *
 * The 24-hour service window is opened by the RECIPIENT's message, so a
 * proactive send to the owner asks this before choosing free-form or
 * template. Read from the merchant thread only: a customer thread is the
 * merchant's own WABA, whose window is `wabaRepo.serviceWindowOpen`.
 *
 * `at` is stamped by the database clock, so the comparison uses the database
 * clock too (`now`, `clock_timestamp()` rather than `now()`: the latter is the
 * transaction's START time, so a message committed after the job began would
 * read as newer than "now" and close the window). An application host whose
 * clock runs behind would otherwise read a fresh message as one from the future.
 *
 * Messages carry no sender phone, so a delegate's message counts the same as
 * the owner's. That can only make the window look open when the owner's is
 * not, which the sender's own rejection (131047) then corrects.
 */
export async function lastMerchantInboundAt(
  tx: TenantDb,
  businessId: string,
  channel: Channel = 'meta',
): Promise<{ at: Date | null; now: Date }> {
  const rows = await tx
    .select({
      at: sql<Date | null>`max(${conversationMessages.createdAt})`,
      now: sql<Date>`clock_timestamp()`,
    })
    .from(conversationMessages)
    .innerJoin(conversations, eq(conversations.id, conversationMessages.conversationId))
    .where(
      and(
        eq(conversationMessages.businessId, businessId),
        eq(conversationMessages.direction, 'inbound'),
        eq(conversations.businessId, businessId),
        eq(conversations.channel, channel),
        eq(conversations.conversationKind, 'MERCHANT'),
      ),
    );
  const row = rows[0];
  return { at: row?.at ? new Date(row.at) : null, now: row ? new Date(row.now) : new Date() };
}

export interface StoredMessage {
  id: string;
  direction: string;
  kind: string;
  body: string | null;
  providerMessageId: string | null;
}

/**
 * A business's own messages, newest last. For the dashboard and for tests.
 *
 * `id` is the tiebreaker, not the sort key. Migration 0146 makes `created_at`
 * advance between rows written in one transaction, but two inserts can still
 * land on the same microsecond, and rows written before 0146 already share an
 * instant with everything else their transaction wrote. A tie has to resolve
 * the same way every read or the merchant's history reshuffles between page
 * loads; `id` cannot recover the true order of those older rows, and does not
 * pretend to.
 */
export async function messagesFor(
  tx: TenantDb,
  businessId: string,
  limit = 50,
): Promise<StoredMessage[]> {
  return tx
    .select({
      id: conversationMessages.id,
      direction: conversationMessages.direction,
      kind: conversationMessages.kind,
      body: conversationMessages.body,
      providerMessageId: conversationMessages.providerMessageId,
    })
    .from(conversationMessages)
    .where(eq(conversationMessages.businessId, businessId))
    .orderBy(conversationMessages.createdAt, conversationMessages.id)
    .limit(limit);
}

/**
 * The messages of ONE thread (PR-058a-3): resolved by identity, scoped by
 * conversation. For a MERCHANT target this returns exactly what
 * `messagesFor` returns today — one business, one thread — which is the
 * flag-equivalence the cutover stands on.
 */
export async function messagesForThread(
  tx: TenantDb,
  target: ThreadTarget,
  limit = 50,
): Promise<StoredMessage[]> {
  const conversationId = await resolveThread(tx, target);
  return tx
    .select({
      id: conversationMessages.id,
      direction: conversationMessages.direction,
      kind: conversationMessages.kind,
      body: conversationMessages.body,
      providerMessageId: conversationMessages.providerMessageId,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.businessId, target.businessId),
        eq(conversationMessages.conversationId, conversationId),
      ),
    )
    .orderBy(conversationMessages.createdAt, conversationMessages.id)
    .limit(limit);
}

/** Count of threads, for the health surface. */
export async function threadCount(tx: TenantDb): Promise<number> {
  const rows = await tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM conversations`);
  return [...rows][0]?.n ?? 0;
}

export interface DraftInput {
  businessId: string;
  conversationMessageId: string;
  intent: string;
  /** Tokenised content only — this is verbatim what the model produced. */
  command: unknown;
  model: string | null;
  /**
   * A proposal to join two customer records, if this message split one person
   * into two. Confirmed by the same `yes` that confirms the command, because
   * it is the same preview the merchant is reading.
   */
  identityLink?: unknown;
  /**
   * What the preview showed, computed from SQL (OWN-16): a deliberate
   * overpayment's figures, checked again at `yes`. Typed by core; ids and
   * kobo only, never the model's content, so it does NOT pass the
   * transient-field policy that `command` does.
   */
  confirmationContext?: ConfirmationContext | null;
  /** The member whose message drafted this (0157), when known. */
  requestedBy?: string | null;
  /** The retired question a funding-answer rebuild was built from (0157). */
  rebuiltFrom?: string | null;
  /** The held purchase a "separate" answer declared this one apart from (0158). */
  separateFrom?: string | null;
  /**
   * Recorded HELD (G-81): a purchase that may be one already waiting or
   * booked, asked "same or separate" instead of previewed. Never
   * confirmable; its window is the question's (PURCHASE_QUESTION_SECONDS).
   */
  held?: boolean;
  /**
   * The merchant was shown a preview a "yes" confirms, not a question
   * (G-23). Only an expired preview is answered "that request has expired".
   */
  previewed?: boolean;
  /**
   * The instant the confirmation window opens. Tests only: production leaves
   * it unset and the database clock decides, the same clock as `created_at`.
   */
  now?: Date;
}

/**
 * "Now" for a draft's confirmation window (G-23): the instant the caller
 * names, else the database clock. A confirmation names the moment the
 * merchant's message reached Rekoda (the webhook's own timestamp, on the
 * database clock), so a "yes" sent inside the window is judged inside it
 * however long the queue, a retry or a voice transcription takes; tests
 * name an instant to reach the boundary without sleeping. Never a process's
 * own clock.
 */
const draftClock = (now: Date | undefined) =>
  sql`coalesce(${now ? now.toISOString() : null}::timestamptz, clock_timestamp())`;

export interface DraftRow {
  id: string;
  intent: string;
  state: string;
  command: unknown;
  identityLink?: unknown;
  /** Raw as stored; read it through `parseConfirmationContext`. */
  confirmationContext?: unknown;
  /** Shown as a preview, not asked as a question (G-23). */
  previewed?: boolean;
  /** When its confirmation window closes (G-23), where the read selects it. */
  expiresAt?: Date;
  /** The member whose message drafted it (0157), where the read selects it. */
  requestedBy?: string | null;
  /** The retired question a rebuild was built from (0157), where selected. */
  rebuiltFrom?: string | null;
  /**
   * How the DRAFTING message arrived — text | voice | media | interactive.
   * Spec E.7's evidenceBasis is derived from this at confirmation time: a
   * payment drafted from a photo was seen, not typed, and the record says so.
   */
  messageKind: string | null;
}

/**
 * Store what the model understood, once per message.
 *
 * `ON CONFLICT DO NOTHING` against `command_drafts_message_ux`: a job that
 * runs twice — a reclaimed lock, a re-enqueued delivery — must not produce two
 * drafts, or the merchant gets two previews of one sale and CG3's "exactly one
 * document" has two things to choose between.
 */
export async function recordDraft(
  tx: TenantDb,
  draft: DraftInput,
): Promise<{ id: string; isNew: boolean }> {
  const inserted = await tx
    .insert(commandDrafts)
    .values({
      businessId: draft.businessId,
      conversationMessageId: draft.conversationMessageId,
      intent: draft.intent,
      /* THE persistence boundary (R5): every draft write passes through the
       * central transient-field policy, HERE, at the only INSERT into
       * command_drafts — never at whichever call site remembered. The
       * preview the merchant reads is built from the live command before
       * this line, so "echoed once, never stored" holds in both halves. */
      command: sanitizeCommandForPersistence(draft.command) as never,
      model: draft.model,
      identityLink: (draft.identityLink ?? null) as never,
      confirmationContext: (draft.confirmationContext ?? null) as never,
      previewed: draft.held ? false : (draft.previewed ?? false),
      requestedBy: draft.requestedBy ?? null,
      rebuiltFrom: draft.rebuiltFrom ?? null,
      separateFrom: draft.separateFrom ?? null,
      ...(draft.held ? { state: 'held' } : {}),
      /* G-23: a preview is confirmable for CONFIRMATION_TTL_SECONDS, the same
       * window as a HIGH_RISK confirmation. Set once, at the only INSERT: a
       * redelivered message hits the conflict below and keeps the window its
       * first delivery opened, so a replay never extends it. */
      expiresAt: sql`${draftClock(draft.now)} + make_interval(secs => ${
        draft.held ? PURCHASE_QUESTION_SECONDS : CONFIRMATION_TTL_SECONDS
      })`,
    })
    .onConflictDoNothing({ target: [commandDrafts.conversationMessageId] })
    .returning({ id: commandDrafts.id });

  const created = inserted[0];
  if (created) return { id: created.id, isNew: true };

  const existing = await tx
    .select({ id: commandDrafts.id })
    .from(commandDrafts)
    .where(eq(commandDrafts.conversationMessageId, draft.conversationMessageId))
    .limit(1);

  const row = existing[0];
  if (!row) throw new Error('recordDraft: conflict reported but no existing draft found');
  return { id: row.id, isNew: false };
}

/** A business's own drafts, newest last. */
export async function draftsFor(tx: TenantDb, businessId: string): Promise<DraftRow[]> {
  return tx
    .select({
      id: commandDrafts.id,
      intent: commandDrafts.intent,
      state: commandDrafts.state,
      command: commandDrafts.command,
      messageKind: conversationMessages.kind,
    })
    .from(commandDrafts)
    .leftJoin(
      conversationMessages,
      eq(conversationMessages.id, commandDrafts.conversationMessageId),
    )
    .where(eq(commandDrafts.businessId, businessId))
    .orderBy(commandDrafts.insertionSeq);
}

export interface OutboundMessageInput {
  businessId: string;
  channel: Channel;
  kind: MessageKind;
  /**
   * TOKENISED. The conversation history must not hold a customer's real name:
   * rehydration happens at the send boundary and nowhere else (ADR 0005), so
   * what is stored here is what the gateway produced.
   */
  body: string;
  /**
   * The inbound message this reply answers (G-20, migration 0169). Set where
   * a merchant's preview is sent, so a delivery that fails after WhatsApp
   * accepted it can be traced back to the draft it showed. Omitted for a
   * reply with no request behind it.
   */
  replyToMessageId?: string;
}

/** Record a reply. Written BEFORE the send, so an undelivered reply is still known. */
export async function recordOutbound(
  tx: TenantDb,
  message: OutboundMessageInput,
  thread?: ThreadTarget,
): Promise<{ id: string }> {
  const conversationId = await resolveThread(
    tx,
    thread ?? { kind: 'MERCHANT', businessId: message.businessId, channel: message.channel },
  );
  const rows = await tx
    .insert(conversationMessages)
    .values({
      businessId: message.businessId,
      conversationId,
      direction: 'outbound',
      kind: message.kind,
      body: message.body,
      replyToMessageId: message.replyToMessageId ?? null,
    })
    .returning({ id: conversationMessages.id });

  const row = rows[0];
  if (!row) throw new Error('recordOutbound: insert returned no row');
  return { id: row.id };
}

/**
 * Attach the provider's id once the send succeeded.
 *
 * A row with no `provider_message_id` is therefore a reply we owed and did not
 * deliver — a state worth being able to find, rather than one indistinguishable
 * from success.
 */
export async function markOutboundSent(
  tx: TenantDb,
  id: string,
  providerMessageId: string | null,
): Promise<void> {
  if (!providerMessageId) return;
  await tx
    .update(conversationMessages)
    .set({ providerMessageId })
    .where(eq(conversationMessages.id, id));
  /* The moment WhatsApp accepted a first DELETE MY DATA prompt, kept on its draft: a second ask
   * that arrived before it was answering nothing the merchant could have read, however late it is
   * processed (OWN-102(7); CodeRabbit on #437 at 4d9fa80). Only a pending erasure draft, in the
   * reply's own business. */
  await tx.execute(sql`
    UPDATE command_drafts d
       SET command = d.command || jsonb_build_object('promptSentAt', clock_timestamp())
      FROM conversation_messages m
     WHERE m.id = ${id}::uuid
       AND d.business_id = m.business_id
       AND d.conversation_message_id = m.reply_to_message_id
       AND d.intent = 'EraseData'
       AND d.state = 'pending'`);
}

/** The draft this business is waiting to confirm, if there is one. */
/**
 * "Only what the merchant could have been answering" (G-23): a draft
 * written after a message was received is not what that message is about.
 * A retried "yes" can run after a newer request has been previewed; it must
 * confirm the preview it was sent for, never one that did not exist yet, and
 * a "no" or a correction must not touch a preview it never saw. Both sides
 * are on the database clock.
 */
const seenBy = (asOf: Date | undefined) =>
  asOf ? sql`${commandDrafts.createdAt} <= ${asOf.toISOString()}::timestamptz` : undefined;

/**
 * Whether a read-only Query's draft counts (Build 6). Stated by every caller,
 * never defaulted inside one function:
 *
 *  - `skip`: what a "yes", a "no" or a correction is ABOUT. A Query is
 *    answered at once and its draft is kept only for the record; nothing
 *    about it can be confirmed. Counted, a question asked between a preview
 *    and its "yes" ("How much did I sell?", "Last month.") became the newest
 *    pending draft, so the "yes" claimed the QUESTION and the preview never
 *    confirmed; and after an expired preview it hid the expiry behind a
 *    draft nobody could confirm.
 *  - `count`: everything else, exactly as before Build 6. In particular the
 *    two-ask erasure: any message that records a draft between the two
 *    asks, a model-answered question included, breaks the pair and keeps
 *    the data. Erasure is irreversible, so it must never be narrowed by a
 *    rule written for a "yes".
 *
 * Skipping a read never lets a "yes" reach PAST it: a "yes" whose newest
 * confirmable draft is older than a read asked since (`hasReadsAfter`) is
 * answered by a pointer back at the preview (`retireNewestReadAfter`, one
 * read per yes, as base took) when that draft is a delivered financial
 * preview, and otherwise exactly as before Build 6, as a "yes" to the read;
 * never by a claim of the older draft.
 */
export type ReadDrafts = 'skip' | 'count';

const readsFilter = (reads: ReadDrafts) =>
  reads === 'skip' ? sql`${commandDrafts.intent} <> 'Query'` : undefined;

/**
 * The newest pending draft, every intent counted, a Query included (the
 * pre-Build-6 rule). The erasure ceremony reads this one.
 */
export function pendingDraft(
  tx: TenantDb,
  businessId: string,
  /* `except`: drafts to look past, such as another member's refusal (CodeRabbit on #437). */
  options: { asOf?: Date; except?: readonly string[] } = {},
): Promise<DraftRow | null> {
  return newestPendingDraft(tx, businessId, { ...options, reads: 'count' });
}

/**
 * The newest pending draft a "yes", a "no" or a correction can be about:
 * a read-only Query's draft is skipped (Build 6).
 */
export function pendingDraftToAnswer(
  tx: TenantDb,
  businessId: string,
  /* `except`: drafts to look past, such as another member's refusal (owner review of #437). */
  options: { asOf?: Date; except?: readonly string[] } = {},
): Promise<DraftRow | null> {
  return newestPendingDraft(tx, businessId, { ...options, reads: 'skip' });
}

async function newestPendingDraft(
  tx: TenantDb,
  businessId: string,
  options: { asOf?: Date | undefined; reads: ReadDrafts; except?: readonly string[] | undefined },
): Promise<DraftRow | null> {
  const rows = await tx
    .select({
      id: commandDrafts.id,
      intent: commandDrafts.intent,
      state: commandDrafts.state,
      command: commandDrafts.command,
      identityLink: commandDrafts.identityLink,
      confirmationContext: commandDrafts.confirmationContext,
      previewed: commandDrafts.previewed,
      expiresAt: commandDrafts.expiresAt,
      requestedBy: commandDrafts.requestedBy,
      rebuiltFrom: commandDrafts.rebuiltFrom,
      messageKind: conversationMessages.kind,
    })
    .from(commandDrafts)
    .leftJoin(
      conversationMessages,
      eq(conversationMessages.id, commandDrafts.conversationMessageId),
    )
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        eq(commandDrafts.state, 'pending'),
        readsFilter(options.reads),
        seenBy(options.asOf),
        options.except?.length ? notInArray(commandDrafts.id, [...options.except]) : undefined,
      ),
    )
    /* The newest PENDING draft is what the merchant's "yes" will execute, so
     * "newest" is decided by `insertion_seq` - the database-assigned ordinal
     * (0149) - never by `created_at` (two drafts can share a microsecond)
     * and never by `id` (a random uuid whose order says nothing about which
     * draft came second). */
    .orderBy(desc(commandDrafts.insertionSeq))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * How many drafts a "yes", a "no" or a correction could be about, seen by `asOf`: pending,
 * not a read-only Query (Build 6) and not a refusal (`isRefusalDraft`). Counted in SQL. A
 * correction keeps the customer of the draft it corrects only when this is exactly one (CG5,
 * owner ruling 21 Nov 2026): with two waiting, which one it corrects is a question.
 */
export async function answerableDraftCount(
  tx: TenantDb,
  businessId: string,
  options: { asOf?: Date } = {},
): Promise<number> {
  /* Seen by `asOf` and still inside its window at `asOf` (G-23): an expired preview the sweep has
   * not reached yet is not waiting. A refusal is excluded only when `refused` is exactly true: an
   * `Unclear` clarification with no such key counts (null-safe, CodeRabbit on #437). */
  const at = options.asOf
    ? sql`${options.asOf.toISOString()}::timestamptz`
    : sql`clock_timestamp()`;
  const rows = await tx.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n FROM command_drafts
     WHERE business_id = ${businessId}::uuid
       AND state = 'pending'
       AND intent <> 'Query'
       AND NOT (intent = 'Unclear' AND COALESCE(command->>'refused', '') = 'true')
       AND created_at <= ${at}
       AND (expires_at IS NULL OR expires_at > ${at})`);
  return [...rows][0]?.n ?? 0;
}

/**
 * Whether a refusal or a read-only question was recorded after `draftId`, seen by `asOf`, in ANY
 * state (CG5, OWN-100). A correction keeps the customer only when nothing came between the
 * preview and it; a "yes" that closed the refusal or retired the question does not remove that.
 */
export async function hasRefusalOrQuestionSince(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  options: { asOf?: Date } = {},
): Promise<boolean> {
  const seen = options.asOf
    ? sql`AND created_at <= ${options.asOf.toISOString()}::timestamptz`
    : sql``;
  const rows = await tx.execute<{ found: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM command_drafts
       WHERE business_id = ${businessId}::uuid
         AND (intent = 'Query' OR (intent = 'Unclear' AND COALESCE(command->>'refused', '') = 'true'))
         AND insertion_seq > (
           SELECT d.insertion_seq FROM command_drafts d
            WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
         ${seen}) AS found`);
  return [...rows][0]?.found === true;
}

/**
 * OD-68 (issue #438): the lock that serialises a delivery receipt for one outbound message with
 * anything that decides on that message's delivery evidence. Transaction-scoped, keyed by the
 * business and the provider message id (wamid) through this one derivation, so both sides always
 * compute the same key. Held to commit.
 */
export async function lockOutboundDelivery(
  tx: TenantDb,
  businessId: string,
  providerMessageId: string,
): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`delivery:${businessId}:${providerMessageId}`}, 0))`,
  );
}

/**
 * OD-81 (CodeRabbit on #448): the same serialisation for a `failed` receipt stored with NO business
 * (on Rekoda's own number, when the owner's number names no one business). It is keyed by the wamid
 * alone, because that receipt has no business to key by; Meta's wamid is unique, so the only
 * waiter is something deciding on that very message. Held to commit.
 */
export async function lockUnattributedDelivery(
  tx: Db | TenantDb,
  providerMessageId: string,
): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`delivery:unattributed:${providerMessageId}`}, 0))`,
  );
}

/**
 * Take `lockOutboundDelivery` and then `lockUnattributedDelivery` for every reply WhatsApp
 * accepted for a draft's message, in one fixed order (by wamid), before reading
 * `draftReplyWasSent`. A receipt whose ingress holds the
 * lock is waited for and then seen; one that arrives after this commits waits for it, and changes
 * nothing it decided. Callers hold the business lock first, never after: business, then prompt.
 */
export async function lockDraftReplyDelivery(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<void> {
  const rows = await tx.execute<{ provider_message_id: string }>(sql`
    SELECT DISTINCT m.provider_message_id
      FROM conversation_messages m
      JOIN command_drafts d
        ON d.conversation_message_id = m.reply_to_message_id
       AND d.business_id = m.business_id
     WHERE d.id = ${draftId}::uuid
       AND d.business_id = ${businessId}::uuid
       AND m.direction = 'outbound'
       AND m.provider_message_id IS NOT NULL
     ORDER BY m.provider_message_id`);
  for (const row of rows) {
    /* Both keys, business first. Each receipt ingress takes only one of them, so no order between
     * a receipt and this can deadlock. */
    await lockOutboundDelivery(tx, businessId, row.provider_message_id);
    await lockUnattributedDelivery(tx, row.provider_message_id);
  }
}

/**
 * Whether WhatsApp accepted the reply that answered the message `draftId` was recorded from: an
 * outbound row that names that message and carries Meta's id (`markOutboundSent`). The erasure's
 * first ask counts only when its prompt was sent (CodeRabbit on #437 at 58dd68b).
 */
export async function draftReplyWasSent(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  /* `before`: only a reply WhatsApp had accepted by then counts (`promptSentAt`, stamped by
   * `markOutboundSent` on the database clock arrivals are stamped with), so a message that arrived
   * while the reply was still being sent is never taken as an answer to it (OWN-102(7); CodeRabbit
   * on #437 at aff3f63 and 4d9fa80). A draft with no stamp proves nothing was shown.
   * A reply WhatsApp has reported `failed` showed nothing either, whether or not its
   * `delivery.status` job has run yet. A receipt queued before the answer already holds the answer
   * back (`hasEarlierLiveJob`); one that arrives after it but before it runs is not waited for, so
   * the stored failure (its job is queued with it) counts here at once, pending, done or dead
   * (CodeRabbit on #437 at b2703e7). A failed receipt stored with no business (OD-81) counts
   * the same way. */
  options: { before?: Date } = {},
): Promise<boolean> {
  const rows = await tx.execute<{ sent: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM conversation_messages m
        JOIN command_drafts d
          ON d.conversation_message_id = m.reply_to_message_id
         AND d.business_id = m.business_id
       WHERE d.id = ${draftId}::uuid
         AND d.business_id = ${businessId}::uuid
         AND m.direction = 'outbound'
         AND m.provider_message_id IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM jobs j
            WHERE j.business_id = m.business_id
              AND j.kind = 'delivery.status'
              AND j.payload->>'outboundMessageId' = m.provider_message_id
         )
         /* OD-81: a failed receipt for this reply stored with no business queues no job; it is
          * read here instead. Rows with no business belong to no tenant, and the app role already
          * reads exactly those (0130, app_records_unattributed_ingress), so this is not a
          * cross-tenant read. The key is the receipt's dedupe id, <wamid>:failed. */
         AND NOT EXISTS (
           SELECT 1 FROM external_events e
            WHERE e.provider = 'meta'
              AND e.business_id IS NULL
              AND e.external_id = m.provider_message_id || ':failed'
         )
         ${
           options.before
             ? sql`AND (d.command ->> 'promptSentAt')::timestamptz <= ${options.before.toISOString()}::timestamptz`
             : sql``
         }
    ) AS sent`);
  return rows[0]?.sent === true;
}

/**
 * Put back drafts a reply nobody received had closed (Codex on #437 at 3d66867): a refusal it
 * answered and the questions it retired, each only while still `superseded`, in this business.
 */
export async function reopenClosedDrafts(
  tx: TenantDb,
  businessId: string,
  draftIds: readonly string[],
): Promise<number> {
  if (draftIds.length === 0) return 0;
  const updated = await tx
    .update(commandDrafts)
    .set({
      state: 'pending',
      updatedAt: new Date(),
      command: sql`${commandDrafts.command} - 'answeredBy' - 'retiredReads'`,
    })
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        inArray(commandDrafts.id, [...draftIds]),
        eq(commandDrafts.state, 'superseded'),
        inArray(commandDrafts.intent, ['Unclear', 'Query']),
      ),
    )
    .returning({ id: commandDrafts.id });
  return updated.length;
}

/**
 * Retire every pending question to the books asked since `draftId` (seen as of `asOf`) and return
 * their ids, so a reply that was never delivered can put them back. With `askedBy`, only the
 * questions that member asked (NULL-safe): another member's question is theirs, and stays the
 * barrier it is to their own next yes (CodeRabbit on #437 at 0e12742).
 */
export async function retireReadsAfter(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  options: { asOf?: Date; askedBy?: string | null; forRefusal?: string } = {},
): Promise<string[]> {
  const seen = options.asOf
    ? sql`AND created_at <= ${options.asOf.toISOString()}::timestamptz`
    : sql``;
  const asker =
    options.askedBy === undefined
      ? sql``
      : sql`AND requested_by IS NOT DISTINCT FROM ${options.askedBy}::uuid`;
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND state = 'pending'
       AND intent = 'Query'
       AND insertion_seq > (
         SELECT d.insertion_seq FROM command_drafts d
          WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
       ${seen}
       ${asker}
    RETURNING id`);
  const ids = [...rows].map((r) => r.id);
  /* Kept on the refusal whose answer retired them, so a late failed receipt for that answer puts
   * them back with it (OD-62(o), `markPreviewUndelivered`). */
  if (options.forRefusal && ids.length > 0) {
    await tx.execute(sql`
      UPDATE command_drafts
         SET command = command || jsonb_build_object('retiredReads',
               COALESCE(command->'retiredReads', '[]'::jsonb) || ${JSON.stringify(ids)}::jsonb)
       WHERE business_id = ${businessId}::uuid
         AND id = ${options.forRefusal}::uuid
         AND command ? 'answeredBy'`);
  }
  return ids;
}

/**
 * Close one pending refusal draft (owner review of #437 at 3a60b0f).
 *
 * A message Rekoda answered with a refusal or a failed reading instead of a
 * record leaves a pending `Unclear` draft marked `refused` that holds only the
 * sentence, so that a "yes" right after it is about it and never about an
 * older preview. The answer that "yes" (or a "no") gets closes it here, once:
 * `superseded`, never `abandoned`, which would read as a retired purchase
 * question and leave the preview before it unconfirmable for good
 * (`isBehindRetiredQuestion`). Only that draft, only while pending.
 */
export async function closeRefusalDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  options: { answeredBy?: string } = {},
): Promise<boolean> {
  /* The message whose reply answers this refusal (OD-62(o)): a delivery of that reply which
   * WhatsApp accepts and later reports failed puts the refusal back (`markPreviewUndelivered`). */
  const answered = options.answeredBy
    ? sql`${commandDrafts.command} || jsonb_build_object('answeredBy', ${options.answeredBy}::text, 'retiredReads', '[]'::jsonb)`
    : sql`${commandDrafts.command} - 'answeredBy' - 'retiredReads'`;
  const updated = await tx
    .update(commandDrafts)
    .set({ state: 'superseded', updatedAt: new Date(), command: answered })
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        eq(commandDrafts.id, draftId),
        eq(commandDrafts.state, 'pending'),
        eq(commandDrafts.intent, 'Unclear'),
      ),
    )
    .returning({ id: commandDrafts.id });
  return updated.length === 1;
}

/**
 * Whether a failed delivery receipt for the reply to `draft`'s request is stored and not yet applied:
 * its `delivery.status` job is pending or running, or dead with its event unprocessed (a death the
 * runner records without the inbound lock, after the yes applied the dead ones). The job marks the
 * draft undelivered when it runs; until then the draft was still never read (CodeRabbit on #437 at
 * c5392f0). Only a failed receipt queues a `delivery.status` job.
 */
const unappliedFailedReceipt = (draft: SQL) => sql`EXISTS (
  SELECT 1 FROM jobs j
    JOIN conversation_messages m
      ON m.business_id = j.business_id
     AND m.direction = 'outbound'
     AND m.provider_message_id = j.payload->>'outboundMessageId'
   WHERE j.business_id = nullif(current_setting('app.business_id', true), '')::uuid
     AND j.business_id = ${draft}.business_id
     AND j.kind = 'delivery.status'
     AND m.reply_to_message_id = ${draft}.conversation_message_id
     AND (j.state IN ('pending', 'running')
          OR (j.state = 'dead' AND EXISTS (
                SELECT 1 FROM external_events e
                 WHERE e.business_id = j.business_id
                   AND e.id::text = j.payload->>'eventId'
                   AND e.processed_at IS NULL))))`;

/** `unappliedFailedReceipt` for one draft of this business. */
export async function hasUnappliedFailedReceipt(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ found: boolean }>(sql`
    SELECT ${unappliedFailedReceipt(sql`d`)} AS found FROM command_drafts d
     WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid`);
  return [...rows][0]?.found === true;
}

/**
 * Whether `requestedBy` has recorded any draft since `draftId`, in any state and of any
 * intent, a question included (owner review of #437): their refusal is then no longer the
 * last thing they read, so a "yes" or "no" of theirs is not about it.
 */
export async function hasDraftsAfterBy(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  requestedBy: string,
  options: { asOf?: Date } = {},
): Promise<boolean> {
  const seen = options.asOf
    ? sql`AND created_at <= ${options.asOf.toISOString()}::timestamptz`
    : sql``;
  const rows = await tx.execute<{ found: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM command_drafts
       WHERE business_id = ${businessId}::uuid
         AND requested_by = ${requestedBy}::uuid
         -- A preview WhatsApp reported undelivered was never read (CodeRabbit on #437).
         AND retired_reason IS DISTINCT FROM 'preview_not_delivered'
         -- Nor one withdrawn behind a lost message whose preview was then reported undelivered.
         AND COALESCE(command->>'undelivered', '') <> 'true'
         -- Nor a preview withdrawn when its send failed, nor a record's preview that never reached
         -- the merchant (markDraftUnseen, then expired or superseded): only what they read closes
         -- their refusal (CodeRabbit on #437 at 1db1a0a). A held purchase question was asked.
         AND withdrawn IS NOT TRUE
         AND NOT (intent NOT IN ('Query', 'Unclear', 'EraseData')
                  AND previewed IS NOT TRUE AND state <> 'held')
         -- Nor one whose reply's failed receipt is stored and not yet applied (CodeRabbit on #437
         -- at c5392f0).
         AND NOT ${unappliedFailedReceipt(sql`command_drafts`)}
         AND insertion_seq > (
           SELECT d.insertion_seq FROM command_drafts d
            WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
         ${seen}) AS found`);
  return [...rows][0]?.found === true;
}

/**
 * Whether the merchant thread holds an inbound message between the one that drafted `draftId`
 * and `currentMessageId` (CodeRabbit on #437). A free question such as "who owes me" is answered
 * by the router and writes no draft, so only the thread shows that something was asked since the
 * preview. The merchant thread is one per business and channel (`resolveThread`), so a message
 * from any member counts: the correction is then asked about, the safe reading under OWN-100. A
 * customer's message is in its own CUSTOMER thread and does not count.
 */
export async function hasInboundBetween(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  currentMessageId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ found: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1
        FROM command_drafts d
        JOIN conversation_messages src
          ON src.business_id = d.business_id AND src.id = d.conversation_message_id
        JOIN conversation_messages cur
          ON cur.business_id = d.business_id AND cur.id = ${currentMessageId}::uuid
        JOIN conversation_messages m
          ON m.business_id = d.business_id AND m.conversation_id = src.conversation_id
       WHERE d.business_id = ${businessId}::uuid
         AND d.id = ${draftId}::uuid
         AND m.direction = 'inbound'
         AND m.id <> src.id
         AND m.id <> cur.id
         -- Inclusive: created_at is not unique, so a message sharing either instant still came
         -- between them; the two ends are excluded by id (CodeRabbit on #437 at c712b1e).
         AND m.created_at >= src.created_at
         AND m.created_at <= cur.created_at) AS found`);
  return [...rows][0]?.found === true;
}

/** Whether a draft is a refusal's (`closeRefusalDraft`), never a request. */
export function isRefusalDraft(draft: { intent: string; command: unknown }): boolean {
  return (
    draft.intent === 'Unclear' &&
    typeof draft.command === 'object' &&
    draft.command !== null &&
    (draft.command as { refused?: unknown }).refused === true
  );
}

/** What a claim found (CG3, G-23). */
export type DraftClaim =
  /** This call, and only this call, now owns the draft: execute it. */
  | { readonly outcome: 'claimed' }
  /** The window had closed: nothing may execute, and the merchant is told. */
  | { readonly outcome: 'expired' }
  /** Confirmed by another "yes", corrected, cancelled or retired. */
  | { readonly outcome: 'not_pending' }
  /**
   * Pending but never successfully presented to the merchant (G-20, owner
   * ruling): nothing may execute on a "yes" to a preview they did not get.
   */
  | { readonly outcome: 'unseen' };

/**
 * CG3 — claim a draft for issuing, exactly once, and only inside its window.
 *
 * `WHERE state = 'pending'` IS the mutual exclusion. Two rapid "yes" messages
 * become two jobs on two connections; both read the draft, both decide to
 * issue, and the merchant's customer receives two invoices with two numbers
 * for one sale. On WhatsApp a double-tap is not an edge case, it is Tuesday.
 *
 * G-20 (owner ruling): the same UPDATE carries `previewed`, the last
 * independent check that a FINANCIAL draft is only ever confirmed after its
 * preview was presented. A question (Query, Unclear) and a parked erasure ask
 * are never previews, and a yes to them executes nothing financial.
 *
 * G-23: the same UPDATE carries `expires_at > now`, so the age check is part
 * of the claim itself, never a read that a later write trusts. A draft that
 * is still pending but whose window has closed is moved to `expired` by the
 * second statement, exactly once (its own `state = 'pending'` predicate),
 * and can never become `confirmed` afterwards. Valid iff now < expires_at:
 * at the instant itself the draft has expired.
 *
 * `not_pending` for the loser of a race is not an error: the document is
 * being issued by somebody else, and the right response is to say nothing
 * further rather than to apologise for a success.
 */
export async function claimDraft(
  tx: TenantDb,
  draftId: string,
  options: { now?: Date } = {},
): Promise<DraftClaim> {
  const now = draftClock(options.now);
  const claimed = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'confirmed', updated_at = clock_timestamp()
     WHERE id = ${draftId}::uuid AND state = 'pending' AND expires_at > ${now}
       AND created_at <= ${now}
       AND (previewed OR (intent IN ('Query', 'Unclear', 'EraseData')
                          AND command->>'intent' IN ('Query', 'Unclear', 'EraseData')))
    RETURNING id`);
  if ([...claimed].length === 1) return { outcome: 'claimed' };

  const unseen = await tx.execute<{ id: string }>(sql`
    SELECT id FROM command_drafts
     WHERE id = ${draftId}::uuid AND state = 'pending' AND expires_at > ${now}
       AND NOT previewed AND NOT (intent IN ('Query', 'Unclear', 'EraseData')
                                AND command->>'intent' IN ('Query', 'Unclear', 'EraseData'))`);
  if ([...unseen].length === 1) return { outcome: 'unseen' };

  const expired = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'expired', updated_at = clock_timestamp()
     WHERE id = ${draftId}::uuid AND state = 'pending' AND expires_at <= ${now}
    RETURNING id`);
  if ([...expired].length === 1) return { outcome: 'expired' };

  /* Neither: somebody else moved it first. A concurrent "yes" that expired
   * it is still an expiry to this caller, never a success it should be
   * quiet about. */
  const [row] = [
    ...(await tx.execute<{ state: string }>(
      sql`SELECT state FROM command_drafts WHERE id = ${draftId}::uuid`,
    )),
  ];
  return row?.state === 'expired' ? { outcome: 'expired' } : { outcome: 'not_pending' };
}

/** The link proposal on the draft this message produced, or null (G-60). */
export async function draftIdentityLink(
  tx: TenantDb,
  businessId: string,
  conversationMessageId: string,
): Promise<unknown> {
  const [row] = [
    ...(await tx.execute<{ link: unknown }>(sql`
      SELECT identity_link AS link FROM command_drafts
       WHERE business_id = ${businessId}::uuid
         AND conversation_message_id = ${conversationMessageId}::uuid
         AND identity_link IS NOT NULL
       LIMIT 1`)),
  ];
  return row?.link ?? null;
}

/** Drop the link proposal on this message's draft: its question was not shown (G-60). */
export async function clearDraftIdentityLink(
  tx: TenantDb,
  businessId: string,
  conversationMessageId: string,
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts SET identity_link = NULL, updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${conversationMessageId}::uuid
       AND identity_link IS NOT NULL`);
}

/**
 * The preview this message produced never reached the merchant (G-23): the
 * send failed and was swallowed so the draft could survive. Without this the
 * draft would still say `previewed`, and a later "yes" after its window
 * would be told an unseen request expired. Nor was its link question asked,
 * so the proposal goes too: a later "yes" never joins two customers over a
 * question the merchant did not see (G-60).
 */
export async function markDraftUnseen(
  tx: TenantDb,
  businessId: string,
  conversationMessageId: string,
): Promise<void> {
  /* The draft stays `pending` here on purpose: the send-time failure paths
   * above this call restore, replace and withdraw drafts by state. It is not
   * confirmable all the same (G-20, owner ruling): `claimDraft` refuses a
   * financial draft that is not previewed. A preview whose failure arrives
   * LATER is retired instead (`markPreviewUndelivered`). */
  await tx.execute(sql`
    UPDATE command_drafts SET previewed = false, identity_link = NULL,
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${conversationMessageId}::uuid
       AND previewed`);
  /* An answer to a question that failed to send was never read: retired as a late failed receipt
   * retires it (`markPreviewUndelivered`), so it never stands between the member's refusal and
   * their next yes (Codex on #437 at cacc734). */
  await tx.execute(sql`
    UPDATE command_drafts SET state = 'superseded', retired_reason = 'preview_not_delivered',
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${conversationMessageId}::uuid
       AND state = 'pending'
       AND (intent = 'Query'
            /* An erasure prompt that failed to send asked nothing: retired, as a late failed
             * receipt retires it, so it is never counted as read and the next ask is a new first
             * ask (issue #438). */
            OR intent = 'EraseData'
            /* A clarification question too, never a refusal: the refusal is still the member's
             * live request (CodeRabbit on #437 at 88258dc). */
            OR (intent = 'Unclear' AND COALESCE(command->>'refused', '') <> 'true'))`);
}

/**
 * A preview WhatsApp ACCEPTED and then failed to deliver (G-20).
 *
 * `markDraftUnseen` covers a send that failed outright. A delivery that fails
 * after acceptance arrives later, as a `failed` status webhook naming only
 * the outbound wamid. That wamid is this business's outbound reply
 * (`provider_message_id`), whose `reply_to_message_id` names the inbound
 * message; that message's drafts are what the preview showed. Each one still
 * `pending` or `expired` and `previewed` is marked unseen exactly as a failed send marks
 * it: not previewed, so a lapsed "yes" is never told an unseen request
 * expired, and its link question was not asked, so the proposal goes (G-60).
 *
 * Only `pending` and `expired` drafts move: a confirmed or cancelled one was
 * answered, so its preview was read, a superseded one is gone, and an expired
 * one still carries `previewed` into the "that request has expired" answer a
 * later "yes" gets, which would be false for a preview never received. Both
 * carry `preview_not_delivered`; an expired one keeps its state. A
 * preview is only ever shown once, by the reply to the message that drafted it
 * (a correction supersedes with a new draft; "I sent you a preview a moment
 * ago" does not re-display one), so the link from reply to drafting message is
 * the whole mapping. A wamid this business never sent, a reply that answered no
 * request, or a reply whose request drafted nothing previewed
 * changes nothing. Returns how many drafts moved.
 */
export async function markPreviewUndelivered(
  tx: TenantDb,
  businessId: string,
  providerMessageId: string,
): Promise<{ drafts: number; continuations: number; reopened: number }> {
  const rows = await tx.execute<{ drafts: string; continuations: string; reopened: string }>(sql`
    WITH reply AS (
      SELECT reply_to_message_id AS request_id
        FROM conversation_messages
       WHERE business_id = ${businessId}::uuid
         AND direction = 'outbound'
         AND provider_message_id = ${providerMessageId}
         AND reply_to_message_id IS NOT NULL
    ), drafts AS (
      UPDATE command_drafts d SET previewed = false, identity_link = NULL,
             state = CASE WHEN d.state = 'pending' THEN 'superseded' ELSE d.state END,
             -- Expired too: its preview was never read, so it is not something its member has
             -- recorded since a refusal (hasDraftsAfterBy; CodeRabbit on #437).
             retired_reason = 'preview_not_delivered',
             updated_at = clock_timestamp()
        FROM reply
       WHERE d.business_id = ${businessId}::uuid
         AND d.conversation_message_id = reply.request_id
         AND d.state IN ('pending', 'expired')
         AND d.previewed
      RETURNING d.id
    ), asks AS (
      -- A first DELETE MY DATA prompt WhatsApp accepted and then failed showed the merchant
      -- nothing, so it is no first ask: retired, and the next ask is a new first ask that erases
      -- nothing (CodeRabbit on #437 at 1db1a0a). It is recorded unpreviewed, so the drafts update misses it.
      -- An answer to a question (a read-only Query draft) WhatsApp accepted and then failed was never
      -- read either: retired the same way, it no longer stands between the member's refusal and their
      -- next yes, since only what the member read closes a refusal (CodeRabbit on #437 at ccdcc8e).
      -- An expired one keeps its state and carries the reason, as in the drafts update: it was never
      -- read, so it never counts as read since a refusal (CodeRabbit on #437 at b8330cd).
      -- A question a failed pointer already put back keeps standing (OD-75 Option A, OWN-107): its
      -- answer's failure, arriving after the pointer's, never lets a repeated yes past it.
      UPDATE command_drafts d SET retired_reason = 'preview_not_delivered',
             state = CASE WHEN d.state = 'pending'
                           AND NOT (d.intent = 'Query' AND d.command ? 'pointerRestored')
                          THEN 'superseded' ELSE d.state END,
             updated_at = clock_timestamp()
        FROM reply
       WHERE d.business_id = ${businessId}::uuid
         AND d.conversation_message_id = reply.request_id
         AND d.state IN ('pending', 'expired')
         -- A repeated receipt changes nothing (CodeRabbit on #437 at cf96697).
         AND d.retired_reason IS DISTINCT FROM 'preview_not_delivered'
         AND (d.intent IN ('EraseData', 'Query')
              /* An undelivered clarification question, never a refusal (CodeRabbit on #437 at
               * 88258dc). */
              OR (d.intent = 'Unclear' AND COALESCE(d.command->>'refused', '') <> 'true'))
      RETURNING d.id
    ), held_asks AS (
      -- A held purchase whose identity question WhatsApp accepted and then failed was asked
      -- nobody: withdrawn exactly as withdrawHeld does when the question's send fails at once
      -- (OWN-102(4)), so it never closes its member's refusal (hasDraftsAfterBy) and is never
      -- answered (CodeRabbit on #437 at aff3f63). Only the LATEST accepted identity question
      -- counts (0249, #439): an earlier question's late failure leaves a live re-ask standing.
      -- A hold with no recorded question keeps the earlier rule (its drafting message, which
      -- asked the first question), except one re-asked by reaskHeld (reasked_at set), whose
      -- drafting message is no longer its question. A hold re-asked after a "no" or doubt before
      -- 0249 has no link and keeps the earlier rule: fail-safe, as before (OD-80).
      UPDATE command_drafts d SET state = 'superseded', withdrawn = true,
             retired_reason = 'preview_not_delivered', updated_at = clock_timestamp()
        FROM reply
       WHERE d.business_id = ${businessId}::uuid
         AND d.state = 'held'
         AND (d.held_question_message_id = reply.request_id OR
              (d.held_question_message_id IS NULL AND d.reasked_at IS NULL AND
               d.conversation_message_id = reply.request_id))
      RETURNING d.id
    ), lost_reads AS (
      -- A question answer that failed after its Query was already retired (by the member's
      -- answer to their refusal) keeps the record that it was never read, so the refusal's own
      -- later failure never puts it back to pending (CodeRabbit on #437 at cacc734). So does any
      -- draft already superseded when its preview's receipt failed: a clarification (503acf3) or a
      -- record superseded by another member's request (cf96697). Never a refusal, and a repeated
      -- receipt changes nothing.
      -- A draft withdrawn because an earlier message of the merchant was lost keeps that reason:
      -- the next yes is told to send the request again (OWN-74). That its preview never arrived is
      -- kept beside it as an 'undelivered' mark, which hasDraftsAfterBy reads (CodeRabbit on #437).
      UPDATE command_drafts d
         SET retired_reason = CASE WHEN d.retired_reason = ${INBOUND_MESSAGE_FAILED}
                                   THEN d.retired_reason ELSE 'preview_not_delivered' END,
             command = CASE WHEN d.retired_reason = ${INBOUND_MESSAGE_FAILED}
                            THEN d.command || '{"undelivered": true}'::jsonb ELSE d.command END,
             updated_at = clock_timestamp()
        FROM reply
       WHERE d.business_id = ${businessId}::uuid
         AND d.conversation_message_id = reply.request_id
         AND d.state = 'superseded'
         AND d.retired_reason IS DISTINCT FROM 'preview_not_delivered'
         AND COALESCE(d.command->>'undelivered', '') <> 'true'
         AND NOT (d.intent = 'Unclear' AND COALESCE(d.command->>'refused', '') = 'true')
      RETURNING d.id
    ), continuations AS (
      UPDATE conversation_continuations c
         SET state = 'superseded', updated_at = clock_timestamp()
        FROM reply
       WHERE c.business_id = ${businessId}::uuid
         AND c.state = 'open'
         AND (
           -- A question this reply opened, unless it is an identity question whose hold has a
           -- later accepted question (0249, #439): that question is still the one being asked.
           (c.source_message_id = reply.request_id AND NOT EXISTS (
             SELECT 1 FROM command_drafts d
              WHERE c.expects = 'purchase_identity'
                AND d.business_id = c.business_id AND d.id = c.draft_id AND d.state = 'held'
                AND d.held_question_message_id <> reply.request_id
           ))
           -- A re-ask can reuse the original continuation: it closes with the hold withdrawn.
           OR (c.expects = 'purchase_identity' AND c.draft_id IN (SELECT id FROM held_asks))
         )
      RETURNING c.id
    ), answered AS (
      -- OD-62(o): the reply answered the member's own refusal, so the refusal it closed and the
      -- questions it retired are put back, exactly as a send that failed outright puts them back
      -- (reopenClosedDrafts). Only while each is still superseded, in this business.
      SELECT d.id, COALESCE(d.command->'retiredReads', '[]'::jsonb) AS reads
        FROM command_drafts d, reply
       WHERE d.business_id = ${businessId}::uuid
         AND d.state = 'superseded'
         AND d.intent = 'Unclear'
         AND COALESCE(d.command->>'refused', '') = 'true'
         AND d.command->>'answeredBy' = reply.request_id::text
    ), refusals AS (
      UPDATE command_drafts d
         SET state = 'pending', command = d.command - 'answeredBy' - 'retiredReads',
             updated_at = clock_timestamp()
        FROM answered a
       WHERE d.business_id = ${businessId}::uuid AND d.id = a.id
      RETURNING d.id
    ), pointed AS (
      -- The question a pointer reply retired ("a preview is waiting"), when WhatsApp accepted that
      -- reply and then failed it: put back as reopenReadsRetiredBy does for a send that failed
      -- outright, so the repeated yes is pointed again (CodeRabbit on #437 at 400ca58).
      -- Whatever its own answer's delivery (OD-75 Option A, OWN-107): a question whose answer also
      -- failed is still unanswered, so it stands again. Marked, so its answer's own late failure never
      -- retires it after this (the \`asks\` step above).
      UPDATE command_drafts q
         SET state = 'pending',
             command = (q.command - 'retiredBy') || '{"pointerRestored": true}'::jsonb,
             updated_at = clock_timestamp()
        FROM reply
       WHERE q.business_id = ${businessId}::uuid
         AND q.state = 'superseded'
         AND q.intent = 'Query'
         AND q.command->>'retiredBy' = reply.request_id::text
      RETURNING q.id
    ), reads AS (
      UPDATE command_drafts q
         SET state = 'pending', updated_at = clock_timestamp()
       WHERE q.business_id = ${businessId}::uuid
         AND q.state = 'superseded'
         AND q.intent = 'Query'
         AND q.retired_reason IS DISTINCT FROM 'preview_not_delivered'
         AND q.id::text IN (SELECT jsonb_array_elements_text(a.reads) FROM answered a)
      RETURNING q.id
    )
    SELECT ((SELECT count(*) FROM drafts) + (SELECT count(*) FROM asks)
            + (SELECT count(*) FROM held_asks))::text AS drafts,
           (SELECT count(*) FROM continuations)::text AS continuations,
           ((SELECT count(*) FROM refusals) + (SELECT count(*) FROM reads)
            + (SELECT count(*) FROM pointed))::text AS reopened`);
  const row = [...rows][0];
  return {
    drafts: Number(row?.drafts ?? 0),
    continuations: Number(row?.continuations ?? 0),
    reopened: Number(row?.reopened ?? 0),
  };
}

/**
 * A `delivery.status` job that exhausted its retries is dead, and nothing
 * else would ever apply its receipt: the preview it names would stay
 * confirmable (G-20), a trial reminder it names would stay 'sent' (REM-01), and a reminder-reply
 * notice it names would never be retried (OWN-83). Called under the business's inbound lock before any
 * "yes" is read, this applies every such dead receipt exactly once (its event
 * is then marked processed, which is also what takes it out of the next
 * call) and returns how many receipts it applied.
 */
export async function reconcileDeadReceipts(tx: TenantDb, businessId: string): Promise<number> {
  const dead = await tx.execute<{ event_id: string; wamid: string }>(sql`
    SELECT j.payload->>'eventId' AS event_id, j.payload->>'outboundMessageId' AS wamid
      FROM jobs j
      JOIN external_events e ON e.id = CASE
             WHEN j.payload->>'eventId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
             THEN (j.payload->>'eventId')::uuid END
     WHERE j.business_id = ${businessId}::uuid
       AND j.kind = 'delivery.status'
       AND j.state = 'dead'
       AND e.processed_at IS NULL
       AND j.payload->>'outboundMessageId' IS NOT NULL`);
  let applied = 0;
  for (const receipt of [...dead]) {
    await markPreviewUndelivered(tx, businessId, receipt.wamid);
    // The live job also applies a failed receipt to a trial reminder it names (REM-01); a dead
    // job must not lose that, or the reminder would read 'sent' while its receipt reads applied.
    await markTrialNoticeUndelivered(tx, businessId, receipt.wamid, new Date());
    // Likewise a reminder-reply notice it names (OWN-83): due again, not lost with the job.
    await markReminderReplyNoticeUndelivered(tx, businessId, receipt.wamid, {
      waitForRecord: false,
    });
    await tx.execute(sql`
      UPDATE external_events SET processed_at = now(),
             error = 'applied after the receipt job died'
       WHERE id = ${receipt.event_id}::uuid AND business_id = ${businessId}::uuid
         AND processed_at IS NULL`);
    applied += 1;
  }
  return applied;
}

/** Why `reconcileDeadInboundMessages` retired a draft (migration 0190). */
export const INBOUND_MESSAGE_FAILED = 'inbound_message_failed';

/**
 * An inbound message whose job is dead was never processed (owner ruling, 4 Nov 2026, PR #428):
 * whether its handler failed on every attempt (`markFailed`) or its worker stopped answering on
 * every attempt (`reclaimStalled`), nothing will ever run it again. It may have been the
 * merchant's "cancel" or a correction, so a draft that was pending then must never be confirmed
 * by a later "yes". Called under the business's inbound lock before any answer is read, this
 * retires every pending draft (and every purchase held for its identity question) whose message reached Rekoda before the lost one (and whose window
 * was then open), as `superseded` with reason `inbound_message_failed`, so the next "yes" or
 * "no" can tell the merchant to record it again. Open clarification questions asked before the
 * lost message are closed the same way (`continuations`).
 *
 * Which drafts: those still pending whose own message reached Rekoda before the lost one did (by
 * each message's webhook event, `external_events` `created_at`) and whose confirmation window was
 * still open when the lost message arrived. Like every message, the lost one is judged at its
 * arrival (G-23), not when this runs: a window that closed only afterwards still counts, because
 * a later "yes" sent inside that window would otherwise confirm the draft. A draft from a message
 * that arrived later, including one that passed the lost message while it was backing off, is
 * that later message's and stays. A draft already expired when the lost message arrived is left
 * for `expireStaleDrafts`, so a "yes" to it is still told it expired.
 *
 * A dead message is closed once: its event is then marked processed, which is also what takes it
 * out of the next call, as `reconcileDeadReceipts` does for receipts. While a message that arrived
 * before it is still live it is retired against on every run but left open (`held`), and
 * `messages` counts only the ones closed. The event's
 * error is fixed text; nothing of the job's error or the message is copied anywhere.
 */
export async function reconcileDeadInboundMessages(
  tx: TenantDb,
  businessId: string,
  processingJobId?: string,
): Promise<{ messages: number; drafts: number; continuations: number }> {
  const dead = await tx.execute<{ event_id: string; held: boolean }>(sql`
    SELECT e.id AS event_id,
           /* Held open while a message that arrived before it is still live (Codex on d57258b): a
            * newer request may pass a sibling backing off, and that earlier message may go on to
            * draft. The drafts and questions behind the lost message are retired on every run
            * regardless (independent review of a802742: deferring the retirement let a correction
            * supersede the draft first, silently), but the event is only marked processed once
            * every earlier message has finished, so a run after that still reaches the draft the
            * earlier message created. Retiring again is idempotent: only still-open rows move. */
           EXISTS (
             SELECT 1 FROM jobs o
              WHERE o.business_id = j.business_id
                AND o.kind = 'inbound.message'
                AND o.state IN ('pending', 'running')
                AND (o.created_at, o.id) < (j.created_at, j.id)) AS held
      FROM jobs j
      JOIN external_events e ON e.id = CASE
             WHEN j.payload->>'eventId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
             THEN (j.payload->>'eventId')::uuid END
     WHERE j.business_id = ${businessId}::uuid
       AND j.kind = 'inbound.message'
       AND j.state = 'dead'
       AND e.business_id = ${businessId}::uuid
       AND e.processed_at IS NULL
       /* Temporal eligibility (Codex on #428): a message that is itself being processed is only
        * affected by lost messages that arrived BEFORE it. A "yes" that arrived before a lost
        * "cancel" was sent while the draft was still wanted, so the later loss must not
        * retroactively retire the draft under it; the lost message is left open and applies on
        * the first run that arrived after it. Without a processing job, every dead message applies. */
       AND (${processingJobId ?? null}::uuid IS NULL
            OR (j.created_at, j.id) < (SELECT p.created_at, p.id FROM jobs p
                                        WHERE p.id = ${processingJobId ?? null}::uuid
                                          AND p.business_id = ${businessId}::uuid))
     ORDER BY j.updated_at, j.id`);
  let messages = 0;
  let drafts = 0;
  let continuations = 0;
  for (const message of [...dead]) {
    const retired = await tx.execute<{ id: string }>(sql`
      UPDATE command_drafts d
         SET state = 'superseded', retired_reason = ${INBOUND_MESSAGE_FAILED},
             updated_at = clock_timestamp()
        FROM conversation_messages m, external_events lost
       WHERE d.business_id = ${businessId}::uuid
         AND d.state IN ('pending', 'held')
         AND d.expires_at > lost.created_at
         AND m.business_id = ${businessId}::uuid
         AND m.id = d.conversation_message_id
         AND lost.business_id = ${businessId}::uuid
         AND lost.id = ${message.event_id}::uuid
         AND coalesce(
               (SELECT src.created_at FROM external_events src
                 WHERE src.business_id = ${businessId}::uuid
                   AND src.provider = lost.provider
                   AND src.external_id = m.provider_message_id
                 LIMIT 1),
               m.created_at) < lost.created_at
      RETURNING d.id`);
    drafts += [...retired].length;
    /* A question Rekoda asked (a purchase's funding source, a period, a choice) is answerable
     * state too, though its draft is `abandoned`, not `pending`: a lost "cancel" must not leave
     * it open for a later "cash" to rebuild and a "yes" to confirm (Codex on #428). Same rule as
     * the drafts: asked by a message that arrived before the lost one, window open at its arrival.
     * Read-only follow-ups (`query`) move no money and are left alone. */
    const closed = await tx.execute<{ id: string; draft_id: string | null }>(sql`
      UPDATE conversation_continuations c
         SET state = 'superseded', updated_at = clock_timestamp()
        FROM conversation_messages m, external_events lost
       WHERE c.business_id = ${businessId}::uuid
         AND c.state = 'open'
         AND c.kind = 'clarification'
         AND c.expires_at > lost.created_at
         AND m.business_id = ${businessId}::uuid
         AND m.id = c.source_message_id
         AND lost.business_id = ${businessId}::uuid
         AND lost.id = ${message.event_id}::uuid
         AND coalesce(
               (SELECT src.created_at FROM external_events src
                 WHERE src.business_id = ${businessId}::uuid
                   AND src.provider = lost.provider
                   AND src.external_id = m.provider_message_id
                 LIMIT 1),
               m.created_at) < lost.created_at
      RETURNING c.id, c.draft_id`);
    continuations += [...closed].length;
    /* The question's own draft is `abandoned`, and a later "yes" can reopen the question from it
     * (`reaskRetiredQuestion`), so a "cash" would then rebuild and confirm the purchase the lost
     * message withdrew. Retire it with the reason, so the "yes" is told the request was withdrawn
     * (CodeRabbit on #428). */
    const draftIds = [...closed].map((c) => c.draft_id).filter((id): id is string => Boolean(id));
    if (draftIds.length > 0) {
      await tx.execute(sql`
        UPDATE command_drafts SET state = 'superseded', retired_reason = ${INBOUND_MESSAGE_FAILED},
               updated_at = clock_timestamp()
         WHERE business_id = ${businessId}::uuid AND state = 'abandoned'
           AND id IN (${sql.join(
             draftIds.map((id) => sql`${id}::uuid`),
             sql`, `,
           )})`);
    }
    if (message.held) continue;
    await tx.execute(sql`
      UPDATE external_events SET processed_at = now(),
             error = 'not processed: its job died; drafts pending then were retired'
       WHERE id = ${message.event_id}::uuid AND business_id = ${businessId}::uuid
         AND processed_at IS NULL`);
    messages += 1;
  }
  return { messages, drafts, continuations };
}

/**
 * Close every confirmation window that has lapsed for this business (G-23).
 *
 * Lazy and interaction-time: called when the merchant next speaks (a yes, a
 * no, a new request, the erasure phrase), before anything reads "the pending
 * draft". A stale preview stops being pending at that moment, so nothing that
 * follows can pick it as the thing a "yes" executes, correct it, or count it
 * as cancelled. Only `pending` rows past their window move; a retired
 * question (`abandoned`) is not a window and is left alone. The claim still
 * carries its own predicate for a window that closes after this runs.
 */
export async function expireStaleDrafts(
  tx: TenantDb,
  businessId: string,
  options: { now?: Date } = {},
): Promise<number> {
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'expired', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND state = 'pending'
       AND expires_at <= ${draftClock(options.now)}
    RETURNING id`);
  return [...rows].length;
}

/**
 * CG5 — a correction replaces the draft it corrects.
 *
 * Superseded rather than deleted: the merchant said something, and what they
 * said is part of the record even after they changed their mind. It is also
 * the only way to answer "why does this invoice say 3 when I first said 4".
 */
export async function supersedePendingDrafts(
  tx: TenantDb,
  businessId: string,
  /* `skipRefusalsNotBy`: another member's refusal is left pending, as `latestDraftToAnswer` looks
   * past it, so a bare "no" never takes away the guard it holds (CodeRabbit on #437 at 3d66867). */
  options: { asOf?: Date; skipRefusalsNotBy?: string | null } = {},
): Promise<number> {
  return (await supersedePendingDraftIds(tx, businessId, options)).length;
}

/** `supersedePendingDrafts`, naming the drafts it superseded, so a reply nobody received can put
 * them back (`reopenClosedDrafts`; issue #438). */
export async function supersedePendingDraftIds(
  tx: TenantDb,
  businessId: string,
  options: { asOf?: Date; skipRefusalsNotBy?: string | null } = {},
): Promise<string[]> {
  const updated = await tx
    .update(commandDrafts)
    .set({ state: 'superseded', updatedAt: new Date() })
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        eq(commandDrafts.state, 'pending'),
        seenBy(options.asOf),
        options.skipRefusalsNotBy ? notAnotherMembersRefusal(options.skipRefusalsNotBy) : undefined,
      ),
    )
    .returning({ id: commandDrafts.id });
  return updated.map((row) => row.id);
}

/** Not a refusal another member (or nobody) recorded: NULL-safe, see `latestDraftToAnswer`. */
function notAnotherMembersRefusal(memberId: string): SQL {
  return sql`NOT (${commandDrafts.intent} = 'Unclear'
             AND COALESCE(${commandDrafts.command} ->> 'refused', '') = 'true'
             AND ${commandDrafts.requestedBy} IS DISTINCT FROM ${memberId}::uuid)`;
}

/**
 * Supersede every draft still pending from BEFORE this one (G-61).
 *
 * A purchase question the merchant answers by sending the purchase again
 * becomes the conversation: a preview left waiting from before it is no
 * longer what a "yes" or a "no" is about. Superseding it keeps its record
 * and stops it lingering, pending but never confirmable, where a later
 * stray "no" would count it as cancelled. The ordinal decides "before".
 */
export async function supersedeDraftsBefore(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  /* `skipRefusalsNotBy`: another member's refusal stays pending, as `supersedePendingDrafts` keeps
   * it (CodeRabbit on #437 at ce75a9e). */
  options: { skipRefusalsNotBy?: string | null } = {},
): Promise<number> {
  const keep = options.skipRefusalsNotBy
    ? sql`AND NOT (intent = 'Unclear' AND COALESCE(command->>'refused', '') = 'true'
                   AND requested_by IS DISTINCT FROM ${options.skipRefusalsNotBy}::uuid)`
    : sql``;
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = now()
     WHERE business_id = ${businessId}::uuid
       AND state = 'pending'
       AND insertion_seq < (
         SELECT d.insertion_seq FROM command_drafts d
          WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
       ${keep}
    RETURNING id`);
  return [...rows].length;
}

/**
 * Whether a read-only Query draft, still pending and seen by `asOf`, was
 * recorded AFTER `draftId` (Build 6): the merchant asked the books something
 * since that draft, so a "yes" now is not plainly agreement to it. Changes
 * nothing; `retireNewestReadAfter` is the write.
 */
export async function hasReadsAfter(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  options: { asOf?: Date } = {},
): Promise<boolean> {
  const seen = options.asOf
    ? sql`AND created_at <= ${options.asOf.toISOString()}::timestamptz`
    : sql``;
  const rows = await tx.execute<{ found: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM command_drafts
       WHERE business_id = ${businessId}::uuid
         AND state = 'pending'
         AND intent = 'Query'
         AND insertion_seq > (
           SELECT d.insertion_seq FROM command_drafts d
            WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
         ${seen}) AS found`);
  return [...rows][0]?.found === true;
}

/**
 * Retire the NEWEST read-only Query draft asked after a preview (Build 6).
 *
 * A "yes" whose newest confirmable draft is a preview older than a question
 * the merchant asked since is not agreement to that preview: they were
 * last looking at an answer, and "correct" may well be about the figure.
 * Nothing is claimed. Exactly ONE Query draft, the newest pending one newer
 * than `draftId` and seen by `asOf`, is superseded, and the merchant is
 * pointed back at the preview. That is the draft the same "yes" claimed
 * before Build 6, so the number of yeses it takes to reach the preview is
 * exactly base's: one per question asked since, then one that confirms it
 * through the ordinary claim, if it is still inside its window. The
 * preview is untouched. Returns how many moved (0 or 1).
 */
export async function retireNewestReadAfter(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  /* `retiredBy`: the message whose reply points back at the preview. It is kept on the retired
   * question, so a reply that never reaches the merchant puts it back (`reopenReadsRetiredBy`,
   * `markPreviewUndelivered`; CodeRabbit on #437 at 400ca58). */
  options: { asOf?: Date; retiredBy?: string } = {},
): Promise<number> {
  const seen = options.asOf
    ? sql`AND created_at <= ${options.asOf.toISOString()}::timestamptz`
    : sql``;
  const stamp = options.retiredBy
    ? sql`, command = command || jsonb_build_object('retiredBy', ${options.retiredBy}::text)`
    : sql``;
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = clock_timestamp() ${stamp}
     WHERE id = (
       SELECT id FROM command_drafts
        WHERE business_id = ${businessId}::uuid
          AND state = 'pending'
          AND intent = 'Query'
          AND insertion_seq > (
            SELECT d.insertion_seq FROM command_drafts d
             WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
          ${seen}
        ORDER BY insertion_seq DESC
        LIMIT 1)
       AND business_id = ${businessId}::uuid
       AND state = 'pending'
    RETURNING id`);
  return [...rows].length;
}

/**
 * Put back the question a pointer reply retired when that reply was never delivered (CodeRabbit on
 * #437 at 400ca58): the merchant never read "a preview is waiting", so their repeated yes is
 * pointed again and never books the preview. Only a read-only Query still `superseded` and never
 * marked undelivered itself, in this business. Returns how many moved.
 */
export async function reopenReadsRetiredBy(
  tx: TenantDb,
  businessId: string,
  messageId: string,
): Promise<number> {
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts
       SET state = 'pending',
           command = (command - 'retiredBy') || '{"pointerRestored": true}'::jsonb,
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND state = 'superseded'
       AND intent = 'Query'
       AND command->>'retiredBy' = ${messageId}::text
    RETURNING id`);
  return [...rows].length;
}

/**
 * Whether a failed-delivery receipt for a POINTER reply is stored and not yet applied
 * (CodeRabbit on #437, PRRT_kwDOT845J8676qPh).
 *
 * A first "yes" to a preview behind a question retires the question and is answered with a pointer
 * ("a preview is waiting, reply yes"). If WhatsApp accepts that reply and reports it failed, the
 * receipt's `delivery.status` job puts the question back. A repeated "yes" queued BEFORE that job
 * is not held up by it (`hasEarlierLiveJob` looks only at earlier jobs), so it would find no
 * question and book the preview the merchant was never told is waiting, and the later restoration
 * cannot undo a booking. While such a job is pending or running, the yes books nothing: the caller
 * answers it with the pointer again. It is answered, not deferred: a deferred job re-runs every
 * half second without an attempt charged, and a spoken yes would be transcribed and metered again on
 * every run (independent review of f605c98). A dead receipt is applied before any yes is read
 * (`reconcileDeadReceipts`); one that dies after that, and is not yet applied, holds the yes the
 * same way (CodeRabbit on #437 at c5392f0).
 *
 * Narrow on purpose: only a receipt naming a reply to a message that retired a Query standing
 * after `draftId`, so unrelated receipts never hold a yes. Read under the business's inbound lock,
 * as late as the caller can, just before it claims the draft.
 */
export async function hasLivePointerReceipt(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  /* The member whose yes this is: only their OWN refusal guards their preview, so another member's
   * refusal answer never holds it (CodeRabbit and Codex on #437 at 1ec5a22). */
  answering: string | null,
): Promise<'question' | 'refusal' | null> {
  /* Two pointer replies exist, both "a preview is waiting, reply yes": the one a yes gets past a
   * question it retires (`retiredBy` on that Query), and the one a yes or a bare "no" gets past the
   * member's own refusal, which it closes (`answeredBy` on that refusal; independent review of
   * f605c98). A failed receipt for either puts that guard back, so either holds the yes. Only a
   * guard the receipt would actually reopen counts (the `pointed` and `answered` steps of
   * `markPreviewUndelivered`). */
  const rows = await tx.execute<{ held: string | null }>(sql`
    WITH live AS (
      SELECT m.reply_to_message_id AS request_id
        FROM jobs j
        JOIN conversation_messages m
          ON m.business_id = j.business_id
         AND m.direction = 'outbound'
         AND m.provider_message_id = j.payload->>'outboundMessageId'
         AND m.reply_to_message_id IS NOT NULL
       WHERE j.business_id = ${businessId}::uuid
         AND j.kind = 'delivery.status'
         AND (j.state IN ('pending', 'running')
              /* A receipt whose job died after this yes applied the dead ones, and is not applied
               * yet: the runner records a death without the inbound lock (CodeRabbit on #437 at
               * c5392f0). Once applied, its event is processed and it holds nothing. */
              OR (j.state = 'dead' AND EXISTS (
                    SELECT 1 FROM external_events e
                     WHERE e.business_id = j.business_id
                       AND e.id::text = j.payload->>'eventId'
                       AND e.processed_at IS NULL)))
    ), preview AS (
      SELECT d.insertion_seq FROM command_drafts d
       WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid
    )
    SELECT CASE
      WHEN EXISTS (
        SELECT 1 FROM command_drafts q, live, preview
         WHERE q.business_id = ${businessId}::uuid
           AND q.state = 'superseded'
           AND q.intent = 'Query'
           AND q.command->>'retiredBy' = live.request_id::text
           AND q.insertion_seq > preview.insertion_seq) THEN 'question'
      WHEN EXISTS (
        SELECT 1 FROM command_drafts r, live, preview
         WHERE r.business_id = ${businessId}::uuid
           AND r.state = 'superseded'
           AND r.intent = 'Unclear'
           AND COALESCE(r.command->>'refused', '') = 'true'
           AND r.command->>'answeredBy' = live.request_id::text
           AND r.requested_by IS NOT DISTINCT FROM ${answering}::uuid
           AND r.insertion_seq > preview.insertion_seq) THEN 'refusal'
    END AS held`);
  const held = rows[0]?.held;
  return held === 'question' || held === 'refusal' ? held : null;
}

/**
 * The newest draft in ANY state, by the database ordinal (G-61), every
 * intent counted: the pre-Build-6 rule. No production path reads it now
 * (a "yes" and a "no" read `latestDraftToAnswer`); it stays as the
 * counting counterpart the repository tests pin.
 *
 * A retired clarification is `abandoned`, so `pendingDraft` skips it; this
 * is how a "yes" sent straight after the question can tell that the thing
 * the merchant is looking at is that question, not some older preview. The
 * same holds for a preview whose window closed (`expired`, G-23): it is
 * still the last thing the merchant was shown.
 */
export function latestDraft(
  tx: TenantDb,
  businessId: string,
  options: { asOf?: Date } = {},
): Promise<LatestDraft | null> {
  return newestDraft(tx, businessId, { ...options, reads: 'count' });
}

/**
 * The newest draft in any state that a "yes" or a "no" can be about, which
 * also decides whether an expired preview is what gets reported: a
 * read-only Query's draft is skipped (Build 6).
 */
export function latestDraftToAnswer(
  tx: TenantDb,
  businessId: string,
  /* `skipHeld` (G-81): a purchase held for ANOTHER member's identity
   * question is not what this member's yes or no is about; the caller
   * decides whose it is, and asks again without it. */
  options: {
    asOf?: Date;
    skipHeld?: boolean;
    /* Another member's refusal is not what this member's yes or no is about: looked past, never
     * touched, so it still guards that member's own older preview (CodeRabbit on #437 at
     * ebeeadb). Only the member's own refusal is kept; an unattributed one is looked past, as in
     * `pastRefusals`. Any other draft, another member's clarification included, is kept. */
    skipRefusalsNotBy?: string | null;
  } = {},
): Promise<LatestDraft | null> {
  return newestDraft(tx, businessId, { ...options, reads: 'skip' });
}

export interface LatestDraft {
  id: string;
  state: string;
  command: unknown;
  expiresAt: Date;
  previewed: boolean;
  /** The member whose message drafted it (0157), or null. */
  requestedBy: string | null;
  /** When its state last changed. */
  updatedAt: Date;
  /** Why it was retired other than by the merchant's own answer (0170, 0190), or null. */
  retiredReason: string | null;
}

async function newestDraft(
  tx: TenantDb,
  businessId: string,
  options: {
    asOf?: Date | undefined;
    reads: ReadDrafts;
    skipHeld?: boolean | undefined;
    skipRefusalsNotBy?: string | null | undefined;
  },
): Promise<LatestDraft | null> {
  const rows = await tx
    .select({
      id: commandDrafts.id,
      state: commandDrafts.state,
      command: commandDrafts.command,
      expiresAt: commandDrafts.expiresAt,
      previewed: commandDrafts.previewed,
      requestedBy: commandDrafts.requestedBy,
      updatedAt: commandDrafts.updatedAt,
      retiredReason: commandDrafts.retiredReason,
    })
    .from(commandDrafts)
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        readsFilter(options.reads),
        seenBy(options.asOf),
        /* An undone rebuild (0156) never reached anybody: it is never the
         * latest thing to answer, so a "yes" or a "no" after it finds the
         * question it was rebuilt from again. */
        isNull(commandDrafts.undoneRebuildOf),
        /* Nor is a withdrawn preview (0157): it never reached anybody. */
        eq(commandDrafts.withdrawn, false),
        options.skipHeld ? sql`${commandDrafts.state} <> 'held'` : undefined,
        options.skipRefusalsNotBy
          ? /* NULL-safe: a model `Unclear` has no `refused` key, and NOT NULL would drop it
             * (independent review of #437 at 4480bc2). An unattributed refusal is looked past
             * too, exactly as `pastRefusals` looks past it. */
            notAnotherMembersRefusal(options.skipRefusalsNotBy)
          : undefined,
      ),
    )
    .orderBy(desc(commandDrafts.insertionSeq))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Retire ONE pending draft, keeping it on the record (G-61).
 *
 * A purchase that could only be answered with a question the merchant
 * answers by sending the purchase AGAIN (the funding source, a ₦0 amount)
 * is stored for the audit trail but must never be confirmable: a later
 * "yes" that claimed it would ask again and invite the same purchase twice.
 * `abandoned`, not `superseded`: a retired question is still the last
 * thing the merchant was asked, which a cancelled draft is not. Only this
 * draft, and only while pending; every other draft is left alone.
 *
 * Nothing else writes `abandoned` to a draft (the 0008 comment predates
 * this use): a future sweep that did would make a "yes" re-ask it.
 */
export async function retireDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<boolean> {
  const updated = await tx
    .update(commandDrafts)
    .set({ state: 'abandoned', updatedAt: new Date() })
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        eq(commandDrafts.id, draftId),
        eq(commandDrafts.state, 'pending'),
      ),
    )
    .returning({ id: commandDrafts.id });
  return updated.length === 1;
}

/**
 * The retired (abandoned) draft a G-61 funding-source question was asked
 * about, read for the answer to rebuild from (G-68 Phase 2). Null unless it
 * is this business's, it is still `abandoned`, and it is a purchase: a
 * question since closed by "no", or anything else, rebuilds nothing.
 *
 * Read-only on purpose. The draft is never claimed, confirmed or revived:
 * the answer builds a NEW command and a fresh preview, and the retired
 * draft stays on the record exactly as it was.
 */
export async function retiredPurchaseDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<{ id: string; command: unknown; createdAt: Date } | null> {
  const rows = await tx
    .select({
      id: commandDrafts.id,
      command: commandDrafts.command,
      createdAt: commandDrafts.createdAt,
    })
    .from(commandDrafts)
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        eq(commandDrafts.id, draftId),
        eq(commandDrafts.state, 'abandoned'),
        eq(commandDrafts.intent, 'RecordPurchase'),
        /* Defence in depth (G-68 review; Codex review): a question with ANY
         * newer draft other than a read (`Query`) or a model clarification
         * (`Unclear`), IN ANY STATE, is not answerable: a preview of the
         * purchase sent again, another purchase, a newer CG1 question, or a
         * newer question's rebuilt preview since cancelled. The newest
         * question wins. The ONE exception is told apart by an explicit
         * marker, never by a combination of states: the undone rebuild of
         * this very question (migration 0156), whose preview never reached
         * anybody. */
        sql`NOT EXISTS (
          SELECT 1 FROM command_drafts newer
           WHERE newer.business_id = ${businessId}::uuid
             AND newer.insertion_seq > ${commandDrafts.insertionSeq}
             AND newer.intent NOT IN ('Query', 'Unclear')
             AND newer.undone_rebuild_of IS DISTINCT FROM ${commandDrafts.id}
             AND NOT newer.withdrawn)`,
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Close every retired G-61 purchase question asked BEFORE this draft
 * (`abandoned` to `superseded`) and return their ids (G-68 review). Called
 * when a new financial preview is recorded: whatever the question was, the
 * merchant has moved on to a preview, and the question must not stay
 * answerable by a short "cash" from somebody else, or the purchase could be
 * booked twice. Conditional on `abandoned`, in the caller's transaction.
 */
export async function closeRetiredQuestionsBefore(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<string[]> {
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts q
       SET state = 'superseded', updated_at = clock_timestamp()
      FROM command_drafts current
     WHERE current.id = ${draftId}::uuid
       AND current.business_id = ${businessId}::uuid
       AND q.business_id = ${businessId}::uuid
       AND q.state = 'abandoned'
       AND q.intent = 'RecordPurchase'
       AND q.insertion_seq < current.insertion_seq
    RETURNING q.id`);
  return [...rows].map((r) => r.id);
}

/** A draft's state and creation time, or null; read-only. */
export async function draftStateOf(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<{ state: string; intent: string; createdAt: Date } | null> {
  const rows = await tx
    .select({
      state: commandDrafts.state,
      intent: commandDrafts.intent,
      createdAt: commandDrafts.createdAt,
    })
    .from(commandDrafts)
    .where(and(eq(commandDrafts.businessId, businessId), eq(commandDrafts.id, draftId)))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * How many inbound messages reached this business's thread AFTER the message
 * that parked a draft, not counting `excludeMessageId` (the message asking
 * now). The two-ask erasure (G-68 review) is a PAIR only when nothing at all
 * was said between the two asks: any inbound message, from any member, by
 * any path, breaks it, so the copy's "anything else keeps it" is literally
 * true and no new no-draft path can narrow it. Outbound replies do not count.
 */
export async function inboundSinceDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  excludeMessageId: string,
  /** The current ask's event: messages ingested AFTER it are not "between"
   * the two asks (Codex review), even when their job ran first. */
  currentEventId?: string,
): Promise<number> {
  /* Fail CLOSED: if the parked ask's message cannot be found, the pair is
   * treated as broken (the data is kept), never as intact. */
  const parked = await tx.execute<{ id: string }>(sql`
    SELECT m.id FROM command_drafts d
      JOIN conversation_messages m
        ON m.id = d.conversation_message_id AND m.business_id = d.business_id
     WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid`);
  if ([...parked].length === 0) return Number.MAX_SAFE_INTEGER;
  const rows = await tx.execute<{ n: number }>(sql`
    SELECT count(*)::int AS n
      FROM conversation_messages later
      JOIN command_drafts d ON d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid
      JOIN conversation_messages parked
        ON parked.id = d.conversation_message_id AND parked.business_id = d.business_id
     WHERE later.business_id = ${businessId}::uuid
       AND later.conversation_id = parked.conversation_id
       AND later.direction = 'inbound'
       AND later.created_at >= parked.created_at
       AND later.id <> parked.id
       AND later.id <> ${excludeMessageId}::uuid
       AND (
         ${currentEventId ?? null}::uuid IS NULL
         OR COALESCE(
              (SELECT e.created_at FROM external_events e
                WHERE e.provider = 'meta' AND e.external_id = later.provider_message_id
                  AND e.business_id = later.business_id),
              later.created_at)
            <= COALESCE(
                 (SELECT cur.created_at FROM external_events cur
                   WHERE cur.id = ${currentEventId ?? null}::uuid),
                 'infinity'::timestamptz))`);
  return [...rows][0]?.n ?? 0;
}

/**
 * How many inbound MESSAGE EVENTS the business received AFTER the event of
 * the message that parked a draft, not counting `currentEventId` (G-68,
 * Codex review). The durable record of "anything said between the two
 * erasure asks": an external event is stored at webhook ingest, BEFORE any
 * processing, so a message whose job later failed (before its conversation
 * row was written) still counts. A customer's message on the shop's own
 * WhatsApp (its job is a `customer.message`) is a different conversation
 * and does not count; an event whose job row cannot be found counts.
 * Fails CLOSED: if the parked ask's event cannot be found, the pair is
 * broken.
 */
export async function inboundEventsSinceDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  currentEventId: string,
): Promise<number> {
  const rows = await tx.execute<{ found: number; n: number }>(sql`
    WITH parked AS (
      SELECT e.id, e.created_at
        FROM command_drafts d
        JOIN conversation_messages m
          ON m.id = d.conversation_message_id AND m.business_id = d.business_id
        JOIN external_events e
          ON e.provider = 'meta' AND e.external_id = m.provider_message_id
         AND e.business_id = d.business_id
       WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid
    )
    SELECT (SELECT count(*)::int FROM parked) AS found,
           (SELECT count(*)::int
              FROM external_events later, parked
             WHERE later.business_id = ${businessId}::uuid
               AND later.event_type LIKE 'message.%'
               AND later.created_at >= parked.created_at
               AND later.id <> parked.id
               AND later.id <> ${currentEventId}::uuid
               /* Only events ingested up to the current ask (Codex review):
                * a message that arrived AFTER the second ask, even if its
                * job ran first, was not said between them. An unknown
                * current event bounds nothing (fails closed). */
               AND later.created_at <= COALESCE(
                 (SELECT cur.created_at FROM external_events cur
                   WHERE cur.id = ${currentEventId}::uuid),
                 'infinity'::timestamptz)
               AND NOT EXISTS (
                 SELECT 1 FROM jobs j
                  WHERE j.business_id = later.business_id
                    AND j.kind = 'customer.message'
                    AND j.singleton_key = later.id::text)) AS n`);
  const row = [...rows][0];
  if (!row || row.found === 0) return Number.MAX_SAFE_INTEGER;
  return row.n;
}

/**
 * Every PENDING funding-answer rebuild recorded before this draft, with its
 * command (G-68, final-head review), read so the caller can supersede the
 * ones the SAME member's new purchase preview replaces (`rebuiltPurchaseFate`).
 */
export async function pendingRebuildsBefore(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<{ id: string; command: unknown; requestedBy: string | null }[]> {
  const rows = await tx.execute<{ id: string; command: unknown; requested_by: string | null }>(sql`
    SELECT r.id, r.command, r.requested_by
      FROM command_drafts r
      JOIN command_drafts current
        ON current.id = ${draftId}::uuid AND current.business_id = r.business_id
     WHERE r.business_id = ${businessId}::uuid
       AND r.state = 'pending'
       AND r.rebuilt_from IS NOT NULL
       AND r.insertion_seq < current.insertion_seq
     ORDER BY r.insertion_seq`);
  return [...rows].map((r) => ({ id: r.id, command: r.command, requestedBy: r.requested_by }));
}

/**
 * Supersede ONE pending funding-answer rebuild that the same member's newer
 * purchase preview of the same total replaces (G-68): their one purchase is
 * never two confirmable previews. Conditional on `pending`.
 */
export async function supersedeRebuild(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'pending'
       AND rebuilt_from IS NOT NULL
    RETURNING id`);
  return [...rows].length === 1;
}

/**
 * Withdraw a preview that never reached the merchant and restore the retired
 * purchase questions it closed (G-68, Codex review). The preview is
 * superseded and marked `withdrawn` (so it never blocks those questions as a
 * newer draft), and each question goes back from `superseded` to
 * `abandoned`, answerable again. Conditional on each draft's state, so it
 * undoes only what this message did.
 */
export async function withdrawPreviewAndRestore(
  tx: TenantDb,
  businessId: string,
  messageId: string,
  questionIds: readonly string[],
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts
       SET state = 'superseded', withdrawn = true, updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${messageId}::uuid
       AND state = 'pending'`);
  for (const id of questionIds) {
    await tx.execute(sql`
      UPDATE command_drafts SET state = 'abandoned', updated_at = clock_timestamp()
       WHERE business_id = ${businessId}::uuid
         AND id = ${id}::uuid
         AND state = 'superseded'
         AND intent = 'RecordPurchase'`);
  }
}

/**
 * Withdraw a same-member replacement whose preview never reached the merchant
 * (G-68): the new draft is superseded, so no yes confirms a preview nobody saw.
 *
 * The previews it replaced (a funding-answer rebuild, or since G-81 any of
 * that member's own waiting purchase previews of the same total) STAY
 * superseded (OD-63(b) Option B, owner ruling 22 Nov 2026, extending OWN-101(2)
 * to purchases): error recovery never makes a superseded purchase confirmable
 * again, so a send-time failure and a later failed receipt
 * (`markPreviewUndelivered`) leave the same state, and only a fresh preview the
 * merchant is shown can be confirmed. A funding question an undone rebuild
 * answered is reopened separately (`undoRebuild`): a question, never a
 * confirmable purchase. Conditional on `pending`, so a retry changes nothing.
 */
export async function undoReplacement(
  tx: TenantDb,
  businessId: string,
  messageId: string,
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${messageId}::uuid
       AND state = 'pending'`);
}

/**
 * Supersede ONE of the same member's own waiting purchase previews that a
 * newer purchase of the same total replaces (G-81, OD-23 D4: their one
 * purchase is never two confirmable previews). Conditional on `pending`.
 */
export async function supersedeOwnPreview(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'pending'
       AND intent = 'RecordPurchase'
    RETURNING id`);
  return [...rows].length === 1;
}

/** A purchase held for its identity question (G-81), as the answer reads it. */
export interface HeldPurchase {
  id: string;
  command: unknown;
  requestedBy: string | null;
  /** The funding question it was rebuilt from, when it was a rebuild. */
  rebuiltFrom: string | null;
  /** When the question closes: an answer at or after it attaches to nothing. */
  expiresAt: Date;
  /** The records the question named (0158). */
  askedAbout: { draftIds: string[]; expenseIds: string[] };
  /** When it was last re-asked with a record added, or null (0158). */
  reaskedAt: Date | null;
}

type HeldRow = {
  id: string;
  command: unknown;
  requested_by: string | null;
  rebuilt_from: string | null;
  expires_at: Date | string;
  asked_about_drafts: string[] | null;
  asked_about_expenses: string[] | null;
  reasked_at: Date | string | null;
};

const heldOf = (row: HeldRow): HeldPurchase => ({
  id: row.id,
  command: row.command,
  requestedBy: row.requested_by,
  rebuiltFrom: row.rebuilt_from,
  expiresAt: new Date(row.expires_at),
  askedAbout: {
    draftIds: row.asked_about_drafts ?? [],
    expenseIds: row.asked_about_expenses ?? [],
  },
  reaskedAt: row.reasked_at === null ? null : new Date(row.reasked_at),
});

/** The named records as the two id arrays a held row stores. */
function namedArrays(named: readonly { draftId: string | null; expenseId: string | null }[]) {
  const drafts = named.flatMap((r) => (r.draftId ? [r.draftId] : []));
  const expenses = named.flatMap((r) => (r.expenseId ? [r.expenseId] : []));
  return {
    drafts: sql`${`{${drafts.join(',')}}`}::uuid[]`,
    expenses: sql`${`{${expenses.join(',')}}`}::uuid[]`,
  };
}

/**
 * The HELD purchase an identity question is about, or null unless it is
 * this business's, a purchase, and still held. Read-only: nothing here
 * claims, confirms or revives it.
 */
export async function heldPurchaseDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  /** The reply's instant (Codex review of 7f173b6): an answer sent inside
   * the window but processed after it (a backlog, a retry) still finds it. */
  options: { now?: Date } = {},
): Promise<HeldPurchase | null> {
  const rows = await tx.execute<HeldRow>(sql`
    SELECT id, command, requested_by, rebuilt_from, expires_at,
           asked_about_drafts::text[] AS asked_about_drafts,
           asked_about_expenses::text[] AS asked_about_expenses, reasked_at
      FROM command_drafts
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'held'
       AND intent IN ('RecordPurchase', 'RecordExpense')
       /* A question past its window is no longer anything to answer (fresh
        * review of #262): later replies behave as if nothing were waiting. */
       AND expires_at > ${draftClock(options.now)}`);
  const row = [...rows][0];
  return row ? heldOf(row) : null;
}

/**
 * Name the records a held purchase's question is about, as it is first
 * asked (G-81, fresh review of #262). Conditional on `held`.
 */
export async function nameHeldRecords(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  named: readonly { draftId: string | null; expenseId: string | null }[],
): Promise<void> {
  const arrays = namedArrays(named);
  await tx.execute(sql`
    UPDATE command_drafts
       SET asked_about_drafts = ${arrays.drafts},
           asked_about_expenses = ${arrays.expenses},
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'held'`);
}

/**
 * Close a held purchase (`held` to `superseded`), once: by the answer
 * "same" (nothing more is saved), by "separate" (a fresh preview replaces
 * it), or by a "cancel". Conditional, so of two answers racing exactly one
 * acts.
 */
export async function releaseHeld(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  /** The reply's instant, as for `heldPurchaseDraft`. */
  options: { now?: Date } = {},
): Promise<boolean> {
  const rows = await tx.execute<{ id: string }>(sql`
    UPDATE command_drafts SET state = 'superseded', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'held'
       AND expires_at > ${draftClock(options.now)}
    RETURNING id`);
  return [...rows].length === 1;
}

/**
 * A purchase the purchase work refused at the yes (G-81): another purchase
 * of the same total was booked since its preview was shown. The claim the
 * yes made (`confirmed`) is turned into a HELD question naming the booking,
 * in the same transaction, so the claim never stands for a purchase that
 * was not booked. The question window opens now, on the database clock.
 * Returns the confirmation window it had, so a question that is never
 * delivered can put the preview back exactly as it was; null when the draft
 * was not a confirmed purchase.
 */
export async function holdRefusedPurchase(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  named: readonly { draftId: string | null; expenseId: string | null }[],
): Promise<{ previousExpiresAt: Date } | null> {
  const arrays = namedArrays(named);
  const rows = await tx.execute<{ previous_expires_at: Date | string }>(sql`
    UPDATE command_drafts d
       SET state = 'held',
           asked_about_drafts = ${arrays.drafts},
           asked_about_expenses = ${arrays.expenses},
           expires_at = clock_timestamp() + make_interval(secs => ${PURCHASE_QUESTION_SECONDS}),
           updated_at = clock_timestamp()
      FROM (SELECT id, expires_at FROM command_drafts
             WHERE id = ${draftId}::uuid AND business_id = ${businessId}::uuid
             FOR UPDATE) old
     WHERE d.id = old.id
       AND d.state = 'confirmed'
       AND d.intent IN ('RecordPurchase', 'RecordExpense')
    RETURNING old.expires_at AS previous_expires_at`);
  const row = [...rows][0];
  return row ? { previousExpiresAt: new Date(row.previous_expires_at) } : null;
}

/**
 * The question asked at a refused yes never reached the merchant (fresh
 * review of #262): the purchase goes back to exactly what it was before the
 * yes, a pending preview with its own window, so the next yes is refused
 * and asked again, never answered by an older preview behind it.
 * Conditional on `held`.
 */
export async function unholdRefusedPurchase(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  previousExpiresAt: Date,
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts
       SET state = 'pending',
           asked_about_drafts = NULL,
           asked_about_expenses = NULL,
           expires_at = ${previousExpiresAt.toISOString()}::timestamptz,
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'held'`);
}

/**
 * Ask a held purchase's identity question AGAIN, about records that appeared
 * since it was asked: they are ADDED to what it names, and the question gets
 * a fresh window, so a "separate" to it excuses exactly what it has named.
 * Returns what it named and its window before (for a send that fails) and
 * the new window, or null when the draft is no longer held.
 */
export async function reaskHeld(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  added: readonly { draftId: string | null; expenseId: string | null }[],
): Promise<{
  previous: { draftIds: string[]; expenseIds: string[]; expiresAt: Date; reaskedAt: Date | null };
  expiresAt: Date;
} | null> {
  const arrays = namedArrays(added);
  const rows = await tx.execute<{
    previous_drafts: string[] | null;
    previous_expenses: string[] | null;
    previous_expires_at: Date | string;
    previous_reasked_at: Date | string | null;
    expires_at: Date | string;
  }>(sql`
    UPDATE command_drafts d
       SET asked_about_drafts = coalesce(old.asked_about_drafts, '{}'::uuid[]) || ${arrays.drafts},
           asked_about_expenses =
             coalesce(old.asked_about_expenses, '{}'::uuid[]) || ${arrays.expenses},
           expires_at = clock_timestamp() + make_interval(secs => ${PURCHASE_QUESTION_SECONDS}),
           reasked_at = clock_timestamp(),
           updated_at = clock_timestamp()
      FROM (SELECT id, asked_about_drafts, asked_about_expenses, expires_at, reasked_at
              FROM command_drafts
             WHERE id = ${draftId}::uuid AND business_id = ${businessId}::uuid
             FOR UPDATE) old
     WHERE d.id = old.id AND d.state = 'held'
    RETURNING old.asked_about_drafts::text[] AS previous_drafts,
              old.asked_about_expenses::text[] AS previous_expenses,
              old.expires_at AS previous_expires_at,
              old.reasked_at AS previous_reasked_at, d.expires_at`);
  const row = [...rows][0];
  return row
    ? {
        previous: {
          draftIds: row.previous_drafts ?? [],
          expenseIds: row.previous_expenses ?? [],
          expiresAt: new Date(row.previous_expires_at),
          reaskedAt: row.previous_reasked_at === null ? null : new Date(row.previous_reasked_at),
        },
        expiresAt: new Date(row.expires_at),
      }
    : null;
}

/**
 * Remember the inbound message the latest identity question WhatsApp accepted answered (0249,
 * #439), so only that question's late failure withdraws the hold (`markPreviewUndelivered`).
 */
export async function setHeldQuestionMessage(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  messageId: string,
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts SET held_question_message_id = ${messageId}::uuid
     WHERE business_id = ${businessId}::uuid AND id = ${draftId}::uuid AND state = 'held'`);
}

/**
 * A re-asked identity question that never reached the merchant: what it
 * names and its window go back to what the merchant last saw, so nothing it
 * newly named is treated as declared separate. Conditional on `held`.
 */
export async function restoreHeldAsk(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  previous: { draftIds: string[]; expenseIds: string[]; expiresAt: Date; reaskedAt: Date | null },
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts
       SET asked_about_drafts = ${`{${previous.draftIds.join(',')}}`}::uuid[],
           asked_about_expenses = ${`{${previous.expenseIds.join(',')}}`}::uuid[],
           expires_at = ${previous.expiresAt.toISOString()}::timestamptz,
           reasked_at = ${previous.reaskedAt ? previous.reaskedAt.toISOString() : null}::timestamptz,
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'held'`);
}

/**
 * The newest purchase still HELD and inside its window that THIS member was
 * asked about and that is newer than `afterDraftId` (fresh review of #262).
 * A yes, a no or a doubtful answer from someone still being asked is about
 * that question, even after they said something else, and never confirms
 * an older preview behind it.
 */
export async function askedHeldNewerThan(
  tx: TenantDb,
  businessId: string,
  userId: string,
  afterDraftId: string | null,
  options: { now?: Date } = {},
): Promise<string | null> {
  const rows = await tx.execute<{ id: string }>(sql`
    SELECT h.id FROM command_drafts h
     WHERE h.business_id = ${businessId}::uuid
       AND h.state = 'held'
       AND h.expires_at > ${draftClock(options.now)}
       /* Asked BEFORE this reply was sent (Codex review): a retried earlier
        * reply never answers a question it could not have seen. */
       AND h.created_at <= ${draftClock(options.now)}
       AND (${afterDraftId}::uuid IS NULL OR h.insertion_seq > (
             SELECT d.insertion_seq FROM command_drafts d
              WHERE d.id = ${afterDraftId}::uuid AND d.business_id = ${businessId}::uuid))
       AND EXISTS (
             SELECT 1 FROM conversation_continuations c
              WHERE c.business_id = h.business_id
                AND c.user_id = ${userId}::uuid
                AND c.expects = 'purchase_identity'
                AND c.draft_id = h.id
                AND c.created_at <= ${draftClock(options.now)})
     ORDER BY h.insertion_seq DESC
     LIMIT 1`);
  return [...rows][0]?.id ?? null;
}

/**
 * An identity question that never reached the merchant (the send failed):
 * nobody was asked, so the held purchase it named is withdrawn (superseded
 * and marked, never the latest thing to answer), as an unseen preview is.
 * By the HELD DRAFT, not the message: a question asked at a refused yes
 * names a purchase drafted by an earlier message (Codex review).
 */
export async function withdrawHeld(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts
       SET state = 'superseded', withdrawn = true, updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${draftId}::uuid
       AND state = 'held'`);
}

/**
 * The fresh preview a "separate" answer built never reached the merchant:
 * it is withdrawn (never confirmable, never the latest thing to answer) and
 * the held purchase it closed is held again, so the question can still be
 * answered inside its window. Conditional on each draft's state, so it
 * undoes only what this message did.
 */
export async function undoSeparate(
  tx: TenantDb,
  businessId: string,
  messageId: string,
  heldId: string,
): Promise<void> {
  await tx.execute(sql`
    UPDATE command_drafts
       SET state = 'superseded', withdrawn = true, updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${messageId}::uuid
       AND state = 'pending'`);
  await tx.execute(sql`
    UPDATE command_drafts SET state = 'held', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${heldId}::uuid
       AND state = 'superseded'
       AND NOT withdrawn
       AND intent IN ('RecordPurchase', 'RecordExpense')`);
}

/**
 * Undo a funding-answer rebuild whose preview never reached the merchant
 * (G-68, Codex review): the new draft is superseded so no yes can confirm a
 * preview nobody saw, and the retired question is restored to `abandoned`
 * so it can be answered again. Conditional on each draft's state, so it
 * undoes only what this message did.
 */
export async function undoRebuild(
  tx: TenantDb,
  businessId: string,
  rebuiltFromId: string,
  messageId: string,
): Promise<void> {
  /* Marked explicitly as the undone rebuild of THIS question (0156), the
   * one newer draft that does not close it in `retiredPurchaseDraft`. */
  await tx.execute(sql`
    UPDATE command_drafts
       SET state = 'superseded', undone_rebuild_of = ${rebuiltFromId}::uuid,
           updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND conversation_message_id = ${messageId}::uuid
       AND state = 'pending'`);
  await tx.execute(sql`
    UPDATE command_drafts SET state = 'abandoned', updated_at = clock_timestamp()
     WHERE business_id = ${businessId}::uuid
       AND id = ${rebuiltFromId}::uuid
       AND state = 'superseded'`);
}

/**
 * A "no" to a retired question closes it (G-61): it becomes an ordinary
 * cancelled draft, so a later "yes" does not ask it again. Only the one
 * draft named, and only while retired. Also used as the one-shot claim of
 * a short funding answer's rebuild (G-68). A question answered by a resend
 * is closed the same way, by `closeRetiredQuestionsBefore`, and stays on
 * the record as `superseded`.
 */
export async function closeRetiredDraft(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<boolean> {
  const updated = await tx
    .update(commandDrafts)
    .set({ state: 'superseded', updatedAt: new Date() })
    .where(
      and(
        eq(commandDrafts.businessId, businessId),
        eq(commandDrafts.id, draftId),
        eq(commandDrafts.state, 'abandoned'),
      ),
    )
    .returning({ id: commandDrafts.id });
  return updated.length === 1;
}

/**
 * Whether a retired purchase question was asked AFTER this draft (G-61).
 *
 * The merchant answers such a question by sending the purchase again, so
 * a preview left waiting from before it is no longer what a "yes" is
 * about: neither straight after the question nor after the replacement is
 * confirmed (a double-tapped yes). The older draft stays pending, never
 * confirmable by yes; a "no" clears it as before.
 */
export async function isBehindRetiredQuestion(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<boolean> {
  const rows = await tx.execute<{ behind: boolean }>(sql`
    SELECT EXISTS (
      SELECT 1 FROM command_drafts q
       WHERE q.business_id = ${businessId}::uuid
         AND q.state = 'abandoned'
         AND q.insertion_seq > (
           SELECT d.insertion_seq FROM command_drafts d
            WHERE d.id = ${draftId}::uuid AND d.business_id = ${businessId}::uuid)
    ) AS behind`);
  return [...rows][0]?.behind === true;
}

/**
 * Fill in the body of a message that was already claimed.
 *
 * The voice path inserts the row FIRST, as its idempotency claim, before the
 * transcript exists: that claim is what stops a redelivered webhook
 * transcribing and metering the same recording twice. The words arrive a
 * moment later and land here.
 *
 * Returns true so the caller can treat it exactly like a fresh
 * `recordInbound` — the row is new, it just filled up in two steps. Pinned on
 * `business_id` as well as the id: this table is under row-level security,
 * and a stray id from a job payload deserves the second predicate anyway.
 */
export async function setInboundBody(
  tx: TenantDb,
  businessId: string,
  messageId: string,
  body: string,
): Promise<boolean> {
  const rows = await tx
    .update(conversationMessages)
    .set({ body })
    .where(
      and(eq(conversationMessages.id, messageId), eq(conversationMessages.businessId, businessId)),
    )
    .returning({ id: conversationMessages.id });
  return rows.length === 1;
}

/** The held purchase a draft was declared separate from (0158), or null. */
export async function separateFromOf(
  tx: TenantDb,
  businessId: string,
  draftId: string,
): Promise<string | null> {
  const rows = await tx.execute<{ separate_from: string | null }>(sql`
    SELECT separate_from FROM command_drafts
     WHERE business_id = ${businessId}::uuid AND id = ${draftId}::uuid`);
  return [...rows][0]?.separate_from ?? null;
}

/**
 * Where an identity question stands, for a "same" or "separate" that arrives
 * with nothing open (fresh review of #262): the held draft's state and
 * window, and whether the fresh preview a "separate" answer made is still
 * waiting for a yes. Null when the draft is not a purchase of this business.
 */
export async function identityQuestionState(
  tx: TenantDb,
  businessId: string,
  draftId: string,
  options: { now?: Date } = {},
): Promise<{ state: string; expiresAt: Date; freshPreviewWaiting: boolean } | null> {
  const rows = await tx.execute<{
    state: string;
    expires_at: Date | string;
    fresh: boolean;
  }>(sql`
    SELECT d.state, d.expires_at,
           EXISTS (SELECT 1 FROM command_drafts f
                    WHERE f.business_id = d.business_id
                      AND f.separate_from = d.id
                      AND f.state = 'pending'
                      AND f.previewed
                      AND f.expires_at > ${draftClock(options.now)}) AS fresh
      FROM command_drafts d
     WHERE d.business_id = ${businessId}::uuid
       AND d.id = ${draftId}::uuid
       AND d.intent IN ('RecordPurchase', 'RecordExpense')`);
  const row = [...rows][0];
  return row
    ? { state: row.state, expiresAt: new Date(row.expires_at), freshPreviewWaiting: row.fresh }
    : null;
}

/** What an erased message body reads as: a fact that a message was here, nothing it said. */
export const ERASED_BODY = '[erased]';

/**
 * The structural bodies the product writes, exactly, and nothing else (independent
 * review and Codex on #437): a deterministic intent by its name (`[affirm]`,
 * `[number:2]`), a placeholder (`[text message]`, `[voice note]`, `[receipt photo]`,
 * `[customer message]`, `[reply]`), a non-text Meta message by its type, a template
 * by its name, the gateway's refusals, and `[erased]`. A body is exempt only when it
 * is one of these; anything else in brackets ("[ask Bola Ige]", "[ada]") is text
 * and is erased. A kind added to the router later and missing here is erased too,
 * which loses nothing: the body is a label, and the row stays.
 */
const DETERMINISTIC_KINDS = [
  'affirm',
  'business_email',
  'cancel',
  'dashboard',
  'debtors',
  'delete_my_data',
  'deny',
  'greeting',
  'help',
  'payment_details',
  'records',
  'remind',
  'resend',
  'start',
  'stock',
  'stop',
  'unsure',
  'upgrade',
];
const META_TYPES = [
  'audio',
  'button',
  'contacts',
  'document',
  'image',
  'interactive',
  'location',
  'order',
  'reaction',
  'sticker',
  'system',
  'unsupported',
  'video',
];
/**
 * Exempt only in the direction the product writes it (owner review of #437 at
 * 3a60b0f): what a merchant or a customer SENT is inbound, so an inbound body is
 * exempt only as one of the inbound labels; "[reply]" and "[template name]" are
 * only ever Rekoda's own outbound messages, and is the only outbound label kept. Before this a merchant's pre-G-136
 * message typed as "[template chiamaka]" matched a label and kept its text.
 */
const anchored = (labels: readonly string[]) => '^\\[(?:' + labels.join('|') + ')\\]$';
const INBOUND_STRUCTURAL_BODY = anchored([
  ...DETERMINISTIC_KINDS,
  'number:[0-9]{1,2}',
  ...META_TYPES.map((t) => `${t} message`),
  'text message',
  'voice note',
  'receipt photo',
  'customer message',
  'erased',
  'message too long to read',
  'message withheld: it held a protected detail',
]);
/* No "[template name]": the shape alone does not prove Rekoda's template writer made it
 * (a merchant's message to a customer was stored as its text before G-136), and erasing
 * a real label loses nothing (CodeRabbit on #437). */
const OUTBOUND_STRUCTURAL_BODY = anchored(['reply', 'erased']);

/**
 * Replace the stored text of this business's conversation history with a
 * placeholder (G-136 R1 and R4, owner directive on #437, 20 Nov 2026).
 *
 * Only rows whose body is not one of the structural bodies of its direction
 * (`INBOUND_STRUCTURAL_BODY`, `OUTBOUND_STRUCTURAL_BODY`):
 * since G-136 every new model-routed message is stored as one, so what is left
 * is text written before it, which can hold a name nobody recorded. The rows
 * themselves stay (ids, direction, timing, provider ids, the drafts and
 * receipts that reference them); no financial record is touched.
 *
 * Bounded (`limit` rows per call, oldest first) and `before` a cutoff, so an
 * operator run walks a business in batches. `dryRun` counts and writes
 * nothing. Returns the count only: nothing of what was erased is read out.
 */
export async function eraseStoredText(
  tx: TenantDb,
  businessId: string,
  options: EraseBatchOptions = {},
): Promise<ErasedBatch> {
  return eraseInBatches(tx, businessId, options, {
    name: 'eraseStoredText',
    table: sql`conversation_messages`,
    eligible: sql`NOT (
        (t.direction = 'inbound' AND t.body ~ ${INBOUND_STRUCTURAL_BODY}) OR
        (t.direction = 'outbound' AND t.body ~ ${OUTBOUND_STRUCTURAL_BODY}))`,
    set: sql`body = ${ERASED_BODY}`,
  });
}

/** Options of a bounded erasure pass (`eraseStoredText`, `eraseFinishedMessagePayloads`). */
export interface EraseBatchOptions {
  /** Count every eligible row, ignoring `limit` and `after`, and write nothing. */
  dryRun?: boolean;
  /** Only rows created before this instant. */
  before?: Date;
  /** At most this many rows (default 5,000). */
  limit?: number;
  /** Only rows whose id sorts after this one: the `last` of the previous pass. */
  after?: string | null;
}

/** What one pass erased (or, dry, would erase), and where the next pass starts. */
export interface ErasedBatch {
  count: number;
  /** The greatest id this pass touched, or null when it touched none. */
  last: string | null;
}

/**
 * One bounded pass of an erasure over a business's rows, in id order (owner review of
 * #437 at 3a60b0f).
 *
 * Keyset-paged by id, and the update finds its batch by primary key. On
 * `conversation_messages` the `(business_id, id)` index makes a pass read about
 * `limit` rows; `external_events` has only a `business_id` index, so its pass reads
 * the business's events once (0.26 s at 200,000 rows, measured). The earlier form (`id IN (SELECT ...
 * ORDER BY created_at, id LIMIT n)`) was planned as a nested loop over the whole
 * business: one 5,000-row batch of a 12,345-row business took 17.7 s, so a larger
 * business would pass the 30 s statement timeout and its DELETE MY DATA could never
 * complete. A dry run counts every eligible row (the exact figure an operator is
 * shown), not the first `limit`.
 */
export async function eraseInBatches(
  tx: TenantDb,
  businessId: string,
  options: EraseBatchOptions,
  target: { name: string; table: SQL; eligible: SQL; set: SQL },
): Promise<ErasedBatch> {
  const limit = options.limit ?? 5_000;
  if (!Number.isSafeInteger(limit) || limit <= 0) {
    throw new Error(`${target.name}: limit must be a positive integer, got ${limit}`);
  }
  const before = options.before?.toISOString() ?? null;
  const scope = sql`t.business_id = ${businessId}::uuid
      AND ${target.eligible}
      AND (${before}::timestamptz IS NULL OR t.created_at < ${before}::timestamptz)`;
  if (options.dryRun) {
    const rows = await tx.execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM ${target.table} t WHERE ${scope}`,
    );
    return { count: [...rows][0]?.n ?? 0, last: null };
  }
  const after = options.after ?? null;
  /* The batch is chosen in this business by code (`scope`) and resolved once (an
   * InitPlan), and the update finds its rows by primary key, so it can only touch ids
   * that selection returned: rows of this business, whatever role runs it. RLS is the
   * second guard, as on every statement here. Repeating `business_id = ...` on the
   * update side is deliberately left out: with it the planner walks the business's whole
   * history and tests each row against the 5,000 ids (4 s a pass at 200,000 rows,
   * measured), instead of 5,000 primary-key lookups (0.2 s). */
  const rows = await tx.execute<{ n: number; last: string | null }>(sql`
    WITH erased AS (
      UPDATE ${target.table} u SET ${target.set}
       WHERE u.id = ANY (ARRAY (
         SELECT t.id FROM ${target.table} t
          WHERE ${scope}
            AND (${after}::uuid IS NULL OR t.id > ${after}::uuid)
          ORDER BY t.id
          LIMIT ${limit}))
      RETURNING u.id)
    SELECT count(*)::int AS n, max(id::text) AS last FROM erased`);
  const row = [...rows][0];
  return { count: row?.n ?? 0, last: row?.last ?? null };
}
