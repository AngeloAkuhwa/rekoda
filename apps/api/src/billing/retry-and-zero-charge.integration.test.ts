/**
 * Plan-change retries and zero-kobo upgrades (G-105).
 *
 * Three ways a merchant was left with a charge they could not use:
 *  - an upgrade priced at ₦0 (under a day left) opened an unpayable charge;
 *  - a first purchase of a different plan the same Lagos day was handed the
 *    FIRST plan's charge, labelled as the new plan;
 *  - a failed first purchase or renewal held its cycle forever, so every retry
 *    was refused.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb, identity, sql, subscriptionsRepo, withBusiness, type Db } from '@rekoda/db';
import {
  applyFixtureCycle,
  migrate,
  requireUrls,
  truncateAll,
  type Urls,
  settlementDb,
  setPricingSource,
  applicationDb,
} from '@rekoda/db/testing';
import { setPlanForTest } from '@rekoda/db/testing';
import { applySettledCharge, BillingService } from './billing.service.js';
import { applyNoChargeUpgradeHandler } from '../jobs/apply-no-charge-upgrade.handler.js';

let urls: Urls;
let appDb: Db;
let closeApp: () => Promise<void>;
let ownerDb: Db;
let closeOwner: () => Promise<void>;

beforeAll(async () => {
  urls = requireUrls();
  await migrate(urls);
  ({ db: appDb, close: closeApp } = createDb(urls.app, { max: 4 }));
  ({ db: ownerDb, close: closeOwner } = createDb(urls.owner, { max: 2 }));
});

afterAll(async () => {
  await closeApp?.();
  await closeOwner?.();
});

beforeEach(async () => {
  await truncateAll(urls);
  /* This suite prices from the compiled constants; the database is told so (OD-51.6, 0215). */
  await setPricingSource(urls, 'constants');
});

const config = {
  planCatalogueReads: false,
  paystackSecretKey: 'sk_test_x',
  paystackPlatformConfirmed: true,
};
/**
 * The API service with a stand-in worker beside it (OD-51): a zero-priced upgrade is applied by the
 * worker's `billing.apply_no_charge` job, which holds the settlement credential; the API answers
 * `applied` once that job has run. Here the job is run by the test, as the worker would.
 */
const billing = () => {
  const service = new BillingService(config as never, appDb);
  service.zeroChargeWaitMs = 3_000;
  const changePlan = service.changePlan.bind(service);
  service.changePlan = async (...args: Parameters<BillingService['changePlan']>) => {
    const answer = changePlan(...args);
    let done = false;
    void answer.finally(() => (done = true));
    while (!done) {
      const due = await ownerDb.execute<{ id: string; business_id: string; reference: string }>(sql`
        SELECT id, business_id, payload->>'reference' AS reference FROM jobs
        WHERE kind = 'billing.apply_no_charge' AND state = 'pending'`);
      for (const job of due) {
        await withBusiness(settlementDb(), job.business_id, (tx) =>
          applyNoChargeUpgradeHandler({ config: config as never })({
            tx,
            jobId: job.id,
            businessId: job.business_id,
            payload: { reference: job.reference },
            attempt: 1,
            maxAttempts: 5,
          }),
        );
        await ownerDb.execute(sql`UPDATE jobs SET state = 'done' WHERE id = ${job.id}::uuid`);
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return answer;
  };
  return service;
};

let seq = 0;
async function seedBusiness(): Promise<string> {
  seq += 1;
  const user = await identity.upsertUserByPhone(appDb, `+23481710${String(seq).padStart(4, '0')}`);
  const business = await identity.createBusinessWithOwner(appDb, {
    name: 'Retry Ltd',
    businessType: null,
    ownerUserId: user.id,
  });
  return business.id;
}

const DAY = 86_400_000;

/** A paid plan whose current cycle ends `msLeft` from now. */
async function onPlan(businessId: string, plan: string, msLeft: number): Promise<void> {
  await setPlanForTest(appDb, {
    businessId,
    plan,
    expiresAt: new Date(Date.now() + msLeft),
    actor: 'operator:test-g105',
  });
  /* A standard monthly cycle (OWN-33): an operator grant starts at the grant, so
   * a short expiry would be a custom span that is never prorated automatically. */
  const renewsAt = new Date(Date.now() + msLeft);
  await withBusiness(appDb, businessId, (tx) =>
    applyFixtureCycle(tx, businessId, {
      plan,
      cycleStartedAt: new Date(renewsAt.getTime() - 30 * DAY),
      renewsAt,
      anchorDay: new Date(renewsAt.getTime() + 3_600_000).getUTCDate(),
    }),
  );
}

const subscription = (businessId: string) =>
  withBusiness(appDb, businessId, (tx) => subscriptionsRepo.subscriptionFor(tx, businessId));

const chargesOf = (businessId: string) =>
  withBusiness(appDb, businessId, async (tx) => {
    const rows = await tx.execute<{
      reference: string;
      plan: string | null;
      kind: string;
      status: string;
      amount_k: string;
      superseded_at: string | null;
    }>(sql`
      SELECT reference, plan, kind, status, amount_k::text AS amount_k, superseded_at
      FROM subscription_charges ORDER BY created_at
    `);
    return [...rows];
  });

describe('an upgrade that costs nothing', () => {
  it('under a day left switches at once and opens no charge', async () => {
    const businessId = await seedBusiness();
    await onPlan(businessId, 'chat', 10 * 3_600_000);
    const before = await subscription(businessId);

    const answer = await billing().changePlan(businessId, 'complete');

    expect(answer).toMatchObject({ state: 'applied', plan: 'complete' });
    const after = await subscription(businessId);
    expect(after?.plan).toBe('complete');
    expect(after?.planExpiresAt?.getTime()).toBe(before?.planExpiresAt?.getTime());
    // Nothing for the merchant to pay, so no unpayable ₦0 payment link.
    expect((await chargesOf(businessId)).filter((c) => c.status === 'pending')).toEqual([]);
  });

  it('a cycle that has already ended is refused, not switched for free', async () => {
    const businessId = await seedBusiness();
    await onPlan(businessId, 'chat', -2 * DAY);
    await ownerDb.execute(sql`UPDATE businesses SET payment_failed_at = now() - interval '1 day'`);

    const answer = await billing().changePlan(businessId, 'complete');

    expect(answer).toEqual({ state: 'unavailable', reason: 'cycle_ended' });
    expect((await subscription(businessId))?.plan).toBe('chat');
    expect(await chargesOf(businessId)).toEqual([]);
  });
});

/* A-3 (independent review of the PR #432 remediation): an upgrade the worker withdrew (its cycle
 * ended while it waited, G3-1) is answered as withdrawn, not "switching your plan on now". */
describe('a zero-priced upgrade withdrawn within the wait', () => {
  it('is answered upgrade_withdrawn, and the plan is unchanged', async () => {
    const businessId = await seedBusiness();
    await onPlan(businessId, 'chat', 10 * 3_600_000);
    const service = new BillingService(config as never, appDb);
    service.zeroChargeWaitMs = 5_000;
    const answer = service.changePlan(businessId, 'complete');
    for (let i = 0; i < 50; i += 1) {
      const [job] = await ownerDb.execute<{ id: string; reference: string }>(sql`
        SELECT id, payload->>'reference' AS reference FROM jobs
        WHERE business_id = ${businessId}::uuid AND kind = 'billing.apply_no_charge'`);
      if (job) {
        /* A backlog: the job runs after the paid-through date. */
        await ownerDb.execute(sql`
          UPDATE businesses SET plan_expires_at = now() - interval '1 minute'
          WHERE id = ${businessId}::uuid`);
        await withBusiness(settlementDb(), businessId, (tx) =>
          applyNoChargeUpgradeHandler({ config: config as never })({
            tx,
            jobId: job.id,
            businessId,
            payload: { reference: job.reference },
            attempt: 1,
            maxAttempts: 5,
          }),
        );
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect(await answer).toEqual({ state: 'unavailable', reason: 'upgrade_withdrawn' });
    expect((await subscription(businessId))?.plan).toBe('chat');
  });
});

/* R03 (second review of PR #432): when the database refuses to record a support review it was
 * asked for, the merchant is not told one was started. The refusal is forced by a test trigger
 * standing in for any fact the database checks that the application did not (a race, a catalogue
 * gap). An operator-granted half-year cycle is custom (OWN-33, OWN-34), so the upgrade goes to
 * review. */
describe('a support review the database refuses', () => {
  it('is answered support_review_unavailable, recording and changing nothing', async () => {
    const businessId = await seedBusiness();
    await setPlanForTest(appDb, {
      businessId,
      plan: 'chat',
      expiresAt: new Date(Date.now() + 120 * DAY),
      actor: 'operator:test-r03',
    });
    const before = await subscription(businessId);
    await ownerDb.execute(sql`
      CREATE OR REPLACE FUNCTION public.test_refuse_plan_review() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN
        RAISE EXCEPTION 'test: review refused' USING ERRCODE = '22023';
      END $$`);
    await ownerDb.execute(sql`
      CREATE TRIGGER test_refuse_plan_review BEFORE INSERT ON plan_change_reviews
      FOR EACH ROW EXECUTE FUNCTION public.test_refuse_plan_review()`);
    try {
      const service = new BillingService(config as never, appDb);
      expect(await service.changePlan(businessId, 'complete')).toEqual({
        state: 'unavailable',
        reason: 'support_review_unavailable',
      });
      const [n] = await ownerDb.execute<{ n: number }>(sql`
        SELECT count(*)::int AS n FROM plan_change_reviews WHERE business_id = ${businessId}::uuid`);
      expect(n!.n).toBe(0);
      expect(await chargesOf(businessId)).toEqual([]);
      expect(await subscription(businessId)).toEqual(before);
    } finally {
      await ownerDb.execute(
        sql`DROP TRIGGER IF EXISTS test_refuse_plan_review ON plan_change_reviews`,
      );
      await ownerDb.execute(sql`DROP FUNCTION IF EXISTS public.test_refuse_plan_review()`);
    }
  });
});

describe('free upgrades repeat', () => {
  it('two businesses can each switch free (the provider reference is unique per charge)', async () => {
    const a = await seedBusiness();
    const b = await seedBusiness();
    await onPlan(a, 'chat', 10 * 3_600_000);
    await onPlan(b, 'chat', 10 * 3_600_000);

    expect(await billing().changePlan(a, 'complete')).toMatchObject({ state: 'applied' });
    expect(await billing().changePlan(b, 'complete')).toMatchObject({ state: 'applied' });
  });

  it('a pending upgrade to the same plan is retired when the upgrade becomes free', async () => {
    const businessId = await seedBusiness();
    await onPlan(businessId, 'chat', 20 * DAY);
    const paid = await billing().changePlan(businessId, 'complete');
    if (paid.state !== 'payment_required') throw new Error('payable first');
    // The cycle runs down to under a day: the same upgrade is now free.
    await ownerDb.execute(sql`
      UPDATE businesses
      SET plan_expires_at = now() + interval '10 hours',
          cycle_started_at = now() + interval '10 hours' - interval '30 days'
    `);

    expect(await billing().changePlan(businessId, 'complete')).toMatchObject({ state: 'applied' });

    const rows = await chargesOf(businessId);
    expect(rows.find((c) => c.reference === paid.reference)?.superseded_at).not.toBeNull();
  });

  it('a cycle ending exactly now is refused, not switched for free', async () => {
    const businessId = await seedBusiness();
    await onPlan(businessId, 'chat', 60_000);
    await ownerDb.execute(sql`UPDATE businesses SET plan_expires_at = now()`);

    const answer = await billing().changePlan(businessId, 'complete');

    expect(answer).toEqual({ state: 'unavailable', reason: 'cycle_ended' });
  });
});

describe('a first purchase is retryable and plan-specific', () => {
  it('a different plan the same day gets its own charge, not the first plan’s', async () => {
    const businessId = await seedBusiness();

    const first = await billing().changePlan(businessId, 'chat');
    const second = await billing().changePlan(businessId, 'complete');

    if (first.state !== 'payment_required' || second.state !== 'payment_required') {
      throw new Error('both should be payable');
    }
    expect(second.reference).not.toBe(first.reference);
    expect(second.plan).toBe('complete');
    expect(second.amountK).toBeGreaterThan(first.amountK);

    const rows = await chargesOf(businessId);
    expect(rows.find((c) => c.reference === second.reference)?.plan).toBe('complete');
    // The abandoned link cannot be handed out again.
    expect(rows.find((c) => c.reference === first.reference)?.superseded_at).not.toBeNull();
  });

  it('paying the second plan’s charge buys the second plan', async () => {
    const businessId = await seedBusiness();
    await billing().changePlan(businessId, 'chat');
    const second = await billing().changePlan(businessId, 'complete');
    if (second.state !== 'payment_required') throw new Error('payable');

    await withBusiness(settlementDb(), businessId, (tx) =>
      applySettledCharge(tx, {
        businessId,
        reference: second.reference,
        providerReference: 'ps_second',
        when: new Date(),
        config,
      }),
    );

    expect((await subscription(businessId))?.plan).toBe('complete');
  });

  it('the abandoned link paid after the new one is recorded but buys nothing', async () => {
    const businessId = await seedBusiness();
    const first = await billing().changePlan(businessId, 'chat');
    const second = await billing().changePlan(businessId, 'complete');
    if (first.state !== 'payment_required' || second.state !== 'payment_required') {
      throw new Error('both should be payable');
    }
    const pay = (reference: string) =>
      withBusiness(settlementDb(), businessId, (tx) =>
        applySettledCharge(tx, {
          businessId,
          reference,
          providerReference: `ps_${reference}`,
          when: new Date(),
          config,
        }),
      );

    expect(await pay(second.reference)).toBe('applied');
    expect(await pay(first.reference)).toBe('superseded');

    expect((await subscription(businessId))?.plan).toBe('complete');
    const rows = await chargesOf(businessId);
    expect(rows.find((c) => c.reference === first.reference)?.status).toBe('paid');
  });

  it('an abandoned link paid on its own still buys its plan', async () => {
    const businessId = await seedBusiness();
    const first = await billing().changePlan(businessId, 'chat');
    await billing().changePlan(businessId, 'complete');
    if (first.state !== 'payment_required') throw new Error('payable');

    const outcome = await withBusiness(settlementDb(), businessId, (tx) =>
      applySettledCharge(tx, {
        businessId,
        reference: first.reference,
        providerReference: 'ps_first_only',
        when: new Date(),
        config,
      }),
    );

    expect(outcome).toBe('applied');
    expect((await subscription(businessId))?.plan).toBe('chat');
  });

  it('a failed first purchase can be retried', async () => {
    const businessId = await seedBusiness();
    const first = await billing().changePlan(businessId, 'chat');
    if (first.state !== 'payment_required') throw new Error('payable');
    await withBusiness(settlementDb(), businessId, (tx) =>
      subscriptionsRepo.settleCharge(tx, {
        reference: first.reference,
        status: 'failed',
        failureReason: 'declined',
        when: new Date(),
      }),
    );

    const retry = await billing().changePlan(businessId, 'chat');

    expect(retry.state).toBe('payment_required');
    if (retry.state === 'payment_required') expect(retry.reference).not.toBe(first.reference);
  });
});

describe('a failed renewal does not hold its cycle', () => {
  it('a second renewal charge for the same period can be opened after the first failed', async () => {
    const businessId = await seedBusiness();
    await onPlan(businessId, 'chat', -1 * DAY);
    const periodStart = (await subscription(businessId))?.planExpiresAt ?? new Date();
    const open = (reference: string) =>
      withBusiness(applicationDb(), businessId, (tx) =>
        subscriptionsRepo.openCharge(tx, {
          businessId,
          kind: 'renewal',
          plan: 'chat',
          amountK: 990_000,
          reference,
          periodStart,
        }),
      );

    expect(await open('RKD-SUB-RENEW-A')).not.toBeNull();
    // While the first is still pending the cycle is held (no double charge).
    expect(await open('RKD-SUB-RENEW-DUP')).toBeNull();

    await withBusiness(settlementDb(), businessId, (tx) =>
      subscriptionsRepo.settleCharge(tx, {
        reference: 'RKD-SUB-RENEW-A',
        status: 'failed',
        failureReason: 'declined',
        when: new Date(),
      }),
    );

    expect(await open('RKD-SUB-RENEW-B')).not.toBeNull();
  });
});
