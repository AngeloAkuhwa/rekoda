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
import { db, deps, messagePayload, post, useMetaWebhookHarness } from './meta-webhook.fixtures.js';
import { stubSender } from './meta-webhook.fixtures.js';
import { drain } from './meta-voice-note.fixtures.js';
import { lastWamid } from './meta-preview-expiry.fixtures.js';
import { sealPayload } from '../privacy/payload-vault.js';
import { storeTenantStatus } from './status-receipt.js';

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

describe('the second DELETE MY DATA and a failed receipt for the first prompt (OD-68)', () => {
  it('a receipt in flight when the second ask is processed stops the erasure', async () => {
    const business = await ownerWithCustomer();
    const facets = await facetsOf(business.id);
    await say('DELETE MY DATA', 'wamid.R1');
    expect(stubSender.lastText).toBe(replies.confirmErasure().text);
    const prompt = lastWamid();

    const receipt = openFailedReceipt(business.id, prompt, 'wamid.R1-status-failed');
    await receipt.stored;
    /* The receipt commits shortly after the second ask starts: before the erasure could commit,
     * had it waited. */
    const releaseLater = new Promise<void>((resolve) =>
      setTimeout(() => {
        receipt.release();
        resolve();
      }, 750),
    );
    await Promise.all([say('DELETE MY DATA', 'wamid.R2'), releaseLater, receipt.committed]);
    await drain();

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
});
