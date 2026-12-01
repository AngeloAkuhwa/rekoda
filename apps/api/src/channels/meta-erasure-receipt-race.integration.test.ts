/**
 * OD-68 (issue #438): the second DELETE MY DATA and a `failed` receipt for the first prompt are
 * serialised by one lock.
 *
 * The second ask erases only when the first prompt was delivered (OWN-102(7)), and the evidence of
 * a failure is the `delivery.status` job the receipt's ingress queues. Without a shared lock a
 * receipt whose transaction is still open when the erasure reads that evidence is invisible to it,
 * and the erasure commits although the prompt was reported failed before the erasure did.
 *
 * Here the receipt's ingress transaction is held open on its own connection, the second ask is
 * processed, and the receipt commits a moment later. With the lock, the erasure waits for the
 * receipt, sees the failure, and erases nothing: the ask becomes a new first ask.
 */
import { describe, expect, it } from 'vitest';
import { replies } from '@rekoda/core';
import { identity, sql, withBusiness } from '@rekoda/db';
import {
  db,
  deps,
  messagePayload,
  post,
  statusPayload,
  useMetaWebhookHarness,
} from './meta-webhook.fixtures.js';
import { stubSender } from './meta-webhook.fixtures.js';
import { drain } from './meta-voice-note.fixtures.js';
import { lastWamid } from './meta-preview-expiry.fixtures.js';
import { sealPayload } from '../privacy/payload-vault.js';
import { storeTenantStatus, storeUnattributedStatus } from './status-receipt.js';

useMetaWebhookHarness();

const OWNER = '2348031234567';

const facetsOf = (businessId: string) =>
  withBusiness(db, businessId, (tx) =>
    tx.execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM customer_identities
           WHERE business_id = ${businessId}::uuid`,
    ),
  ).then((r) => r[0]!.n);

const claimedErasures = (businessId: string) =>
  withBusiness(db, businessId, (tx) =>
    tx.execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM pending_confirmations
           WHERE business_id = ${businessId}::uuid AND command = 'EraseData'
             AND claimed_at IS NOT NULL`,
    ),
  ).then((r) => r[0]!.n);

async function say(text: string, wamid: string) {
  await post(messagePayload(OWNER, wamid, text));
  await drain();
}

async function ownerWithCustomer() {
  const user = await identity.upsertUserByPhone(db, `+${OWNER}`);
  const business = await identity.createBusinessWithOwner(db, {
    name: 'Ada Fashion',
    businessType: null,
    ownerUserId: user.id,
  });
  await deps.gateway.resolveMention(business.id, 'Bola Ige');
  return business;
}

/**
 * The receipt ingress for `wamid`, in a transaction held open until `release` is called. Resolves
 * `stored` once the receipt and its job are written (not yet committed).
 */
function openFailedReceipt(businessId: string, wamid: string, externalId: string) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let markStored!: () => void;
  const stored = new Promise<void>((resolve) => (markStored = resolve));
  const committed = withBusiness(db, businessId, async (tx) => {
    await storeTenantStatus(tx, {
      businessId,
      eventType: 'status.failed',
      externalId,
      sealedPayload: sealPayload({ status: 'failed' }, deps.config.vaultKey, 'meta', externalId),
      failedOutboundMessageId: wamid,
    });
    markStored();
    await released;
  });
  return { stored, release, committed };
}

/**
 * Whether a session is waiting for the delivery lock of `wamid` (`lockOutboundDelivery`: one
 * 64-bit advisory key, `hashtextextended('delivery:<business>:<wamid>', 0)`, which pg_locks shows
 * split into classid (high 32 bits) and objid (low 32 bits) with objsubid 1).
 */
async function waitingOnDeliveryLock(businessId: string, wamid: string): Promise<boolean> {
  const rows = await db.execute<{ n: number }>(sql`
    WITH k AS (SELECT hashtextextended(${`delivery:${businessId}:${wamid}`}, 0) AS key)
    SELECT count(*)::int AS n FROM pg_locks l, k
     WHERE l.locktype = 'advisory' AND NOT l.granted AND l.objsubid = 1
       AND l.classid::bigint = ((k.key >> 32) & 4294967295)
       AND l.objid::bigint = (k.key & 4294967295)`);
  return (rows[0]?.n ?? 0) > 0;
}

/** Failed receipts for `wamid` stored with no business (visible to the app role by 0130's policy). */
const unattributedFailures = (wamid: string) =>
  db
    .execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM external_events
           WHERE provider = 'meta' AND business_id IS NULL AND external_id = ${`${wamid}:failed`}`,
    )
    .then((r) => r[0]!.n);

/** The unattributed receipt ingress for `wamid`, held open until `release` (as above). */
function openUnattributedFailedReceipt(wamid: string) {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let markStored!: () => void;
  const stored = new Promise<void>((resolve) => (markStored = resolve));
  const externalId = `${wamid}:failed`;
  const committed = db.transaction(async (tx) => {
    await storeUnattributedStatus(tx, {
      eventType: 'status.failed',
      externalId,
      sealedPayload: sealPayload({ status: 'failed' }, deps.config.vaultKey, 'meta', externalId),
      failedOutboundMessageId: wamid,
    });
    markStored();
    await released;
  });
  return { stored, release, committed };
}

/** Whether a session is waiting for the advisory key `hashtextextended(key, 0)`. */
async function waitingOnAdvisoryKey(key: string): Promise<boolean> {
  const rows = await db.execute<{ n: number }>(sql`
    WITH k AS (SELECT hashtextextended(${key}, 0) AS key)
    SELECT count(*)::int AS n FROM pg_locks l, k
     WHERE l.locktype = 'advisory' AND NOT l.granted AND l.objsubid = 1
       AND l.classid::bigint = ((k.key >> 32) & 4294967295)
       AND l.objid::bigint = (k.key & 4294967295)`);
  return (rows[0]?.n ?? 0) > 0;
}

describe('the second DELETE MY DATA and a failed receipt for the first prompt (OD-68)', () => {
  it('a receipt in flight when the second ask is processed stops the erasure', async () => {
    const business = await ownerWithCustomer();
    const facets = await facetsOf(business.id);
    await say('DELETE MY DATA', 'wamid.R1');
    expect(stubSender.lastText).toBe(replies.confirmErasure().text);
    const prompt = lastWamid();

    const receipt = openFailedReceipt(business.id, prompt, 'wamid.R1-status-failed');
    let waited = false;
    try {
      /* A receipt that fails to store rejects `committed` before `stored` ever resolves: raced, so
       * the error reaches the test instead of a timeout (CodeRabbit on #448). */
      await Promise.race([receipt.stored, receipt.committed]);
      /* The second ask runs while the receipt's transaction holds the prompt's lock. The receipt
       * is released only once the erasure is seen WAITING on that lock (an explicit checkpoint,
       * never a fixed delay; CodeRabbit on #448), or once the ask has finished without waiting,
       * which is the defect: it then read the evidence without the receipt. */
      let settled = false;
      const asking = say('DELETE MY DATA', 'wamid.R2').finally(() => (settled = true));
      const deadline = Date.now() + 10_000;
      while (!settled && Date.now() < deadline) {
        if (await waitingOnDeliveryLock(business.id, prompt)) {
          waited = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      receipt.release();
      await Promise.all([asking, receipt.committed]);
    } finally {
      receipt.release();
    }
    await drain();

    /* With either lock acquisition removed, the erasure never waits here and erases. */
    expect(waited).toBe(true);
    expect(await claimedErasures(business.id)).toBe(0);
    expect(await facetsOf(business.id)).toBe(facets);
  });

  it('a delivered receipt does not hold back an erasure the merchant confirmed', async () => {
    const business = await ownerWithCustomer();
    await say('DELETE MY DATA', 'wamid.R3');
    const prompt = lastWamid();

    /* A `delivered` receipt queues no job and authorises nothing by itself. */
    await withBusiness(db, business.id, (tx) =>
      storeTenantStatus(tx, {
        businessId: business.id,
        eventType: 'status.delivered',
        externalId: 'wamid.R3-status-delivered',
        sealedPayload: sealPayload(
          { status: 'delivered' },
          deps.config.vaultKey,
          'meta',
          'wamid.R3-status-delivered',
        ),
        failedOutboundMessageId: null,
      }),
    );
    expect(prompt).toBeTruthy();
    await say('DELETE MY DATA', 'wamid.R4');

    expect(stubSender.lastText).toMatch(/^Done\./);
    expect(await claimedErasures(business.id)).toBe(1);
    expect(await facetsOf(business.id)).toBe(0);
  });

  it('a failed receipt after the erasure committed changes nothing, delivered twice', async () => {
    const business = await ownerWithCustomer();
    await say('DELETE MY DATA', 'wamid.R5');
    const prompt = lastWamid();
    await say('DELETE MY DATA', 'wamid.R6');
    expect(await claimedErasures(business.id)).toBe(1);

    for (const id of ['wamid.R5-status-failed', 'wamid.R5-status-failed']) {
      await withBusiness(db, business.id, (tx) =>
        storeTenantStatus(tx, {
          businessId: business.id,
          eventType: 'status.failed',
          externalId: id,
          sealedPayload: sealPayload({ status: 'failed' }, deps.config.vaultKey, 'meta', id),
          failedOutboundMessageId: prompt,
        }),
      );
    }
    await drain();

    /* One erasure, never repeated; a later ask starts again from a first ask. */
    expect(await claimedErasures(business.id)).toBe(1);
    await say('DELETE MY DATA', 'wamid.R7');
    expect(stubSender.lastText).toBe(replies.confirmErasure().text);
    expect(await claimedErasures(business.id)).toBe(1);
  });

  /* OD-81 (CodeRabbit on #448): a `failed` receipt on Rekoda's own number is filed under the
   * business `resolveBusiness` finds for the owner's number, which needs exactly one membership.
   * An owner who gains a second membership after the second ask was stored has the receipt stored
   * with no business: it queues no job, so the job-based evidence never saw it. */
  it('a failed receipt stored with no business stops the erasure (OD-81)', async () => {
    const business = await ownerWithCustomer();
    const facets = await facetsOf(business.id);
    await say('DELETE MY DATA', 'wamid.R8');
    expect(stubSender.lastText).toBe(replies.confirmErasure().text);
    const prompt = lastWamid();

    /* The second ask is stored and queued while the owner has one membership. */
    await post(messagePayload(OWNER, 'wamid.R9', 'DELETE MY DATA'));
    const user = await identity.upsertUserByPhone(db, `+${OWNER}`);
    await identity.createBusinessWithOwner(db, {
      name: 'Ada Shoes',
      businessType: null,
      ownerUserId: user.id,
    });
    /* Then the prompt's failure arrives, through the real ingress, and lands with no business. */
    await post(statusPayload(OWNER, prompt, 'failed'));
    expect(await unattributedFailures(prompt)).toBe(1);

    await drain();

    /* The second ask became a new first ask because the prompt failed, not for another reason. */
    expect(stubSender.lastText).toBe(replies.confirmErasure().text);
    expect(await claimedErasures(business.id)).toBe(0);
    expect(await facetsOf(business.id)).toBe(facets);
  });

  it('an unattributed failed receipt in flight when the second ask is processed stops it (OD-81)', async () => {
    const business = await ownerWithCustomer();
    const facets = await facetsOf(business.id);
    await say('DELETE MY DATA', 'wamid.R10');
    const prompt = lastWamid();

    const receipt = openUnattributedFailedReceipt(prompt);
    let waited = false;
    try {
      await Promise.race([receipt.stored, receipt.committed]);
      let settled = false;
      const asking = say('DELETE MY DATA', 'wamid.R11').finally(() => (settled = true));
      const deadline = Date.now() + 10_000;
      while (!settled && Date.now() < deadline) {
        if (await waitingOnAdvisoryKey(`delivery:unattributed:${prompt}`)) {
          waited = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      receipt.release();
      await Promise.all([asking, receipt.committed]);
    } finally {
      receipt.release();
    }
    await drain();

    /* Without the shared lock the erasure reads the evidence before the receipt commits. */
    expect(waited).toBe(true);
    /* The second ask became a new first ask because the prompt failed, not for another reason. */
    expect(stubSender.lastText).toBe(replies.confirmErasure().text);
    expect(await claimedErasures(business.id)).toBe(0);
    expect(await facetsOf(business.id)).toBe(facets);
  });

  it('an unattributed failed receipt for another message does not hold back the erasure', async () => {
    const business = await ownerWithCustomer();
    await say('DELETE MY DATA', 'wamid.R12');
    await db.transaction((tx) =>
      storeUnattributedStatus(tx, {
        eventType: 'status.failed',
        externalId: 'wamid.someone-else:failed',
        sealedPayload: sealPayload(
          { status: 'failed' },
          deps.config.vaultKey,
          'meta',
          'wamid.someone-else:failed',
        ),
        failedOutboundMessageId: 'wamid.someone-else',
      }),
    );
    await say('DELETE MY DATA', 'wamid.R13');

    expect(stubSender.lastText).toMatch(/^Done\./);
    expect(await claimedErasures(business.id)).toBe(1);
    expect(await facetsOf(business.id)).toBe(0);
  });
});
