/**
 * Storing a WhatsApp delivery receipt (G-20) under the tenant whose number sent the message.
 *
 * One transaction: the receipt is stored, and a `failed` one for a tenant's outbound message is
 * queued as a `delivery.status` job in the same commit, so a crash between the two leaves neither.
 * Everything else (sent, delivered, read) is stored processed and queues nothing.
 */
import { conversationsRepo, events, jobsRepo, type TenantDb } from '@rekoda/db';
import { JobKind } from '../jobs/queue.service.js';

/**
 * How many times a `delivery.status` job runs before it dies. It waits on the business's
 * conversation lock, which an inbound job holds across model calls, so a lock timeout is expected
 * now and then: dying on the fifth (about 15 s of backoff) would leave an unseen preview
 * confirmable, and this spans several minutes.
 */
export const DELIVERY_STATUS_MAX_ATTEMPTS = 12;

export interface TenantStatus {
  businessId: string;
  /** `status.<sent|delivered|read|failed>`. */
  eventType: string;
  externalId: string;
  /** The webhook body, already sealed (`sealPayload`). */
  sealedPayload: unknown;
  /** The outbound message a `failed` receipt reports, or null for any other status. */
  failedOutboundMessageId: string | null;
}

export async function storeTenantStatus(
  tx: TenantDb,
  status: TenantStatus,
): ReturnType<typeof events.recordEvent> {
  /* OD-68 (#438): the receipt for an outbound message takes that message's delivery lock before it
   * is stored, so a DELETE MY DATA deciding on the same prompt either sees it or is not overtaken
   * by it. Only a `failed` receipt is evidence of anything; the others are never waited on. */
  if (status.failedOutboundMessageId !== null) {
    await conversationsRepo.lockOutboundDelivery(
      tx,
      status.businessId,
      status.failedOutboundMessageId,
    );
  }
  const stored = await events.recordEvent(tx, {
    provider: 'meta',
    eventType: status.eventType,
    externalId: status.externalId,
    payload: status.sealedPayload,
    businessId: status.businessId,
    processed: status.failedOutboundMessageId === null,
  });
  if (stored.isNew && status.failedOutboundMessageId !== null) {
    await jobsRepo.enqueue(tx, {
      businessId: status.businessId,
      kind: JobKind.DeliveryStatus,
      payload: { eventId: stored.id, outboundMessageId: status.failedOutboundMessageId },
      singletonKey: stored.id,
      maxAttempts: DELIVERY_STATUS_MAX_ATTEMPTS,
    });
  }
  return stored;
}

/** A receipt with no tenant (an unclaimed number, or an owner's number that names no one business). */
export type UnattributedStatus = Omit<TenantStatus, 'businessId'>;

/**
 * Storing a receipt with no tenant: born processed, queues nothing. Call it inside a transaction.
 *
 * OD-81 (CodeRabbit on #448): a `failed` one takes the wamid's unattributed delivery lock first, the
 * lock the second DELETE MY DATA takes for its prompt before reading the delivery evidence, which
 * reads this row. So the receipt either commits first and stops the erasure, or waits for it.
 */
export async function storeUnattributedStatus(
  tx: TenantDb,
  status: UnattributedStatus,
): ReturnType<typeof events.recordEvent> {
  if (status.failedOutboundMessageId !== null) {
    await conversationsRepo.lockUnattributedDelivery(tx, status.failedOutboundMessageId);
  }
  return events.recordEvent(tx, {
    provider: 'meta',
    eventType: status.eventType,
    externalId: status.externalId,
    payload: status.sealedPayload,
    businessId: null,
    processed: true,
  });
}
