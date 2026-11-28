/**
 * Environment, validated once at boot.
 *
 * A misconfigured deployment must fail on startup with the name of the missing
 * variable, not at 2am on a merchant's first OTP. Every secret here has a
 * minimum length because a short one is a configuration mistake wearing a
 * valid-looking value.
 */
import type { OperatorAuthConfig } from './auth/operator-identity.js';
import {
  parseTrustedProxies,
  parseTrustedWeb,
  universalProblem,
  type Range,
} from './http/client-address.js';
import { MONO_API, PAYSTACK_API, nonPublicReason } from './endpoints.js';
import { paystackKeyKind } from './billing/paystack-key.js';
import {
  billingPageUrl,
  configuredTemplates,
  templateConfigProblems,
  type MetaTemplates,
} from './channels/template-slots.js';

export interface ApiConfig {
  port: number;
  /**
   * Which build is running, reported by `/health` so an operator can tell
   * after a deploy or a rollback which image answered. Baked into the image
   * by the Dockerfile from build arguments (G-01); a process started any
   * other way reports "unversioned" and "unknown" rather than guessing.
   */
  release: string;
  commit: string;
  databaseUrl: string;
  /** Server-side pepper for OTP hashing. Never stored beside the hash. */
  otpPepper: string;
  /** Signs setup grants and session-adjacent artefacts. */
  secret: string;
  /**
   * The DEVELOPMENT stand-in for operator identity, and only that.
   *
   * A shared header string cannot say WHICH person acted: the audit trail
   * reads the same whoever holds it, and rotating it is the only way to
   * remove anybody. Production verifies `operatorAuth` instead, and refuses
   * to boot if this is set there — a shared secret people believe still
   * works is worse than one that does.
   *
   * DELIBERATELY not `secret`. That one signs setup grants, so reusing it
   * here would mean every proxy access log, shell history and ops runbook
   * that ever saw the header now holds a key that forges those grants: a
   * capability far beyond the endpoint it was typed for.
   *
   * Null when unset, and the endpoints refuse rather than fall back. A gate
   * that silently degrades to a different key is the failure being fixed.
   */
  operatorSecret: string | null;
  /**
   * Where the dashboard lives, for the sign-in link chat sends.
   *
   * Null when unset, and the chat path says so plainly rather than sending a
   * link to nowhere: a merchant who taps one and lands on an error learns
   * that Rekoda's links do not work, and that lesson outlasts the outage.
   */
  webUrl: string | null;
  /**
   * Rekoda's own support mailbox (REKODA_SUPPORT_EMAIL): a separate support contact. It is NOT the
   * Reply-To of a customer payment reminder (OWN-83): that is the business's own verified billing
   * email, so a customer's reply reaches the business that issued the invoice. A bare address, or
   * null when unset; nothing needs it to boot.
   */
  supportEmail: string | null;
  /**
   * Where operational alerts are POSTed as JSON (G-26): a chat incoming-webhook
   * or a mail relay. Null means no destination is configured, and the alert
   * pass then only logs at error level and lists the active alerts on
   * `/v1/ops/health`. https only; in production only a public host.
   */
  opsAlertWebhookUrl: string | null;
  /**
   * Returns the OTP in the API response. Development and end-to-end tests
   * only — refused outright when NODE_ENV is production, because the failure
   * mode is handing every caller a working credential for any number.
   */
  revealOtp: boolean;
  corsOrigins: string[];
  /** Requests per IP per minute. See the note in main.ts. */
  rateLimitMax: number;
  /**
   * The web tier's addresses (G-71): the only peers whose
   * X-Rekoda-Client-IP header names the visitor a request is for. Empty
   * means no peer is believed and web's calls count against web's own
   * address. Required in production, where the web tier is always there.
   */
  trustedWeb: ReturnType<typeof parseTrustedWeb>;
  /**
   * The proxies whose X-Forwarded-For Fastify believes (G-43), as Fastify's
   * `trustProxy` takes them. main.ts reads it through `trustedProxies()`
   * before the app exists; it is here too so a bad value fails the same
   * boot check as everything else.
   */
  trustedProxies: true | string[];
  /**
   * Storefront orders one shop takes per hour before answering `busy`
   * (fix-plan 7, H7b). Counted in the database, so every replica shares one
   * ceiling — unlike the per-IP limiter above. The flood answer, not the
   * capacity one: the monthly plan meter still governs capacity.
   */
  shopOrdersPerHour: number;
  /**
   * Seconds between provider verifies for one Pay-with-Transfer intent
   * (fix-plan 7, H7b). Each status poll used to cost a Paystack call on the
   * merchant's key; the window is claimed in the database so taps beyond the
   * first inside it answer from what is already known.
   */
  transferVerifyMinSeconds: number;
  /** AES-256-GCM key for the identity vault and for sealed event payloads. */
  vaultKey: string;
  /** Keyed HMAC for deterministic identity matching. NOT the vault key. */
  matchKey: string;
  /** Verifies X-Hub-Signature-256 on the Meta webhook. */
  metaAppSecret: string;
  /** Echoed back during Meta's GET subscription handshake. */
  metaVerifyToken: string;
  /**
   * `rekoda_worker` credentials — the only role allowed to claim a job before
   * its tenant is known (migration 0004). Null when this process is not a
   * worker.
   */
  workerDatabaseUrl: string | null;
  /**
   * `rekoda_settlement` credentials (OD-37, migration 0202): the only role that may record a
   * payment on a Rekoda charge, credit pack units or run the provider plan writer. Held by the
   * WORKER alone (OD-51, migration 0209): it settles `billing.process` jobs, applies zero-priced
   * upgrades and opens renewals. An API process (REKODA_WORKER not 1) holds none; a production API
   * given one refuses to start. Never falls back to DATABASE_URL.
   */
  settlementDatabaseUrl: string | null;
  /**
   * `rekoda_billing_operator` credentials (0202): the only role that may run the operator plan
   * writer (`POST /v1/businesses/plan`). Required in an API process; a worker process
   * (REKODA_WORKER=1) needs none, and the production worker service is not given one. Without it
   * the route answers 503 rather than falling back to the application credential.
   */
  operatorDatabaseUrl: string | null;
  /** Whether this process polls the queue as well as serving requests. */
  workerEnabled: boolean;
  /** Concurrent job lanes per worker process. SKIP LOCKED makes N lanes safe. */
  workerConcurrency: number;
  /**
   * A1 rollout flags (spec §25), one per command, default ON since Build 9.
   *
   * The flag decides which path an ingress takes to the SAME work function:
   * on, the command bus (entitlement → risk → idempotency → work); off, the
   * work called directly, which is exactly what the ingress did before the
   * command existed (except PlaceOrder, whose direct path was retired: its
   * off refuses orders and is not a rollback). Only `0` switches one off:
   * an environment that forgot a variable gets the door that checks, never
   * the legacy one. Rollback is `0`, per command: no code deployment, but a
   * configuration change and a restart of the same image (OD-4, OWN-22; the
   * deploy runbook).
   */
  commandRecordSale: boolean;
  commandIssueInvoice: boolean;
  commandRecordPayment: boolean;
  commandConfirmPayment: boolean;
  commandRecordExpense: boolean;
  commandRecordPurchase: boolean;
  commandPostJournal: boolean;
  commandClosePeriod: boolean;
  commandOpeningBalances: boolean;
  commandPlaceOrder: boolean;
  commandRecordOrder: boolean;
  commandIngestFinancialTransaction: boolean;
  commandConfirmReconciliation: boolean;
  commandAdjustInventory: boolean;
  /* EraseData, VoidReceipt and ReopenAccountingPeriod had flags here and no
   * longer do. Each is HIGH_RISK in `COMMAND_RISK`, so a flag choosing the
   * direct path was configuration deciding whether the confirmation ceremony
   * ran. There is no legitimate rollback to a path that skips it, so the
   * seam is gone rather than merely defaulted on. `commandAdjustInventory`
   * stays because it still governs ordinary ADDITIVE stock work; the
   * destructive half crosses the bus regardless of it. */
  /**
   * Which provider interprets a merchant's message.
   *
   * Not a failover pair: extraction quality IS the product experience
   * (ADR 0007), so which model reads a sentence about money is a decision
   * someone makes, not one a network blip makes for them.
   */
  aiProvider: 'anthropic' | 'openai';
  /** Empty means "behave as if the provider is down" — see ai.module.ts. */
  anthropicApiKey: string;
  openaiApiKey: string;
  aiModelDefault: string;
  /**
   * Per-role model selection (docs/ai-model-strategy.md). The interpreter
   * uses aiModelDefault (unchanged); these name the rest of the ensemble.
   * `classifier` and `vision` land with the document slice, `transcriber`
   * with the voice slice, `escalation` behind a confidence gate — declared
   * now so no call site can ever hard-code a model name.
   */
  aiModelClassifier: string;
  aiModelVision: string;
  aiModelEscalation: string;
  aiModelTranscriber: string;
  /**
   * The independent second reader for documents at or above
   * `AI_DUAL_EXTRACT_THRESHOLD_K` (item 9 of the AI hardening plan). Null
   * disables dual extraction: there is no default because the verifier
   * must come from a DIFFERENT provider than the primary reader, and this
   * repository will not guess a second vendor's model id or price. Set it
   * together with an OPENAI_API_KEY and an AI_MODEL_PRICES entry for its
   * family, or boot refuses.
   */
  aiModelVisionVerifier: string | null;
  /**
   * An OpenAI-COMPATIBLE endpoint, when it is not OpenAI's own.
   *
   * Groq, Together, OpenRouter and DeepSeek weights on a US host all speak
   * the same wire format, so switching to one is a deployment decision rather
   * than a new adapter. Null means the SDK's own default.
   *
   * Which host matters. DeepSeek's own API is PRC-hosted and trains on inputs
   * by default, which is not something a merchant's sentence about their
   * customer can be donated to under the NDPA; the same weights behind a data
   * processing agreement are fine. The URL is a compliance decision.
   */
  aiBaseUrl: string | null;
  /**
   * Model prices as JSON, micro-USD per million tokens, keyed by family.
   *
   * Prices for anything outside the Claude families in `@rekoda/core` live
   * with whoever holds the invoice rather than in this repository, where they
   * would go stale silently. See apps/api/src/ai/model-prices.ts.
   */
  aiModelPrices: string | null;
  /**
   * Per-minute prices for hosted transcription models, as JSON keyed by
   * exact model id:
   *
   *   AI_TRANSCRIPTION_PRICES='{"whisper-1":{"perMinuteMicros":6000}}'
   *
   * Required whenever voice transcription is enabled — boot refuses
   * otherwise, for the same reason token roles must be priced: a
   * transcriber with no price is a transcriber whose every call reports
   * as free.
   */
  aiTranscriptionPrices: string | null;
  /**
   * Whether voice notes are transcribed at all (ADR 0032, remediation R3).
   *
   * The launch transcriber is OpenAI, explicitly and only: there is no
   * self-hosted sidecar in the launch architecture and no fallback between
   * engines. Enabled without OPENAI_API_KEY, boot REFUSES — a deployment
   * that promises voice and cannot deliver it should fail in front of the
   * operator, not in front of a merchant. Disabled (the default), voice
   * notes get an honest sentence and no OpenAI credential needs to exist.
   */
  voiceTranscriptionEnabled: boolean;
  /**
   * Whether WhatsApp DELETE MY DATA may run at all (OD-71 Option A, OWN-104(2), issue #438).
   *
   * Off by default and fail-closed: only the exact value `1` turns it on; unset, empty or any
   * other value is off, never permission (an invalid value does not refuse to boot, because off
   * is already the safe reading). Off, neither ask opens a prompt or erases anything, and the
   * merchant is pointed at the email route. The owner sets it explicitly once the release gate
   * in `REKODA_LAUNCH_READINESS.md` (OD-68, OD-71) is met.
   */
  whatsappDataErasureEnabled: boolean;
  /**
   * Whether photographed documents are read at all (ADR 0032, R3).
   *
   * The launch reader is Anthropic Claude vision as a transcription-only
   * processor. Enabled without ANTHROPIC_API_KEY, boot refuses; disabled
   * (the default), a photograph is answered honestly and goes nowhere.
   * The REASONING model still only ever sees tokenised text either way,
   * and a request that cannot reach the configured engine is refused,
   * never rerouted.
   */
  imageAiEnabled: boolean;
  /** Daily ceilings. The thing on the other side of these is a bill. */
  aiCallsPerBusinessPerDay: number;
  aiCallsGlobalPerDay: number;
  /**
   * The PLATFORM's document-reading day (remediation A4): the backstop
   * behind the per-business ceiling, so a thousand tenants at their own
   * limits still cannot make one day cost more than this many reads.
   */
  aiDocExtractionsGlobalPerDay: number;
  /**
   * Hard daily transcription ceilings, in SECONDS (remediation A4).
   * Operational brakes, distinct from the monthly voice allowance the
   * merchant bought: the monthly meter is commercial, these bound what a
   * single runaway day can cost, per business and platform-wide.
   */
  voiceSecondsPerBusinessPerDay: number;
  voiceSecondsGlobalPerDay: number;
  /**
   * The longest voice note Rekoda will transcribe, in seconds
   * (docs/rekoda-chat-v1.md §2). Configuration, never application logic:
   * the commercial limit varies by plan, environment and future pricing.
   *
   * A REJECTION limit, enforced before any transcription provider is called.
   * The webhook does not carry a duration and the media endpoint does not
   * either, but the bytes are downloaded before anything is spent and the
   * container says how long it is: `AudioMetadataProbe` reads it. A note past
   * this never reaches a provider, which is what makes the number cost
   * protection rather than cost reporting.
   */
  voiceNoteMaxDurationSeconds: number;
  /**
   * Invoices at or above this many KOBO get dual-extracted by two different
   * models, with disagreement routed to requires_review
   * (docs/ai-model-strategy.md §6). Configuration, never a literal at a call
   * site — the threshold is a commercial risk decision. Default ₦500,000.
   */
  aiDualExtractThresholdK: number;
  /**
   * Daily ceiling on AI document-understanding calls per business (uploaded
   * receipts, invoices, statements — rekoda-chat-v1 §4–7). This cost class
   * did not exist when the pricing model was researched (16 Aug) and has no
   * plan unit yet; until it is priced, this ceiling is what stops a heavy
   * uploader from quietly eating a plan's margin. Same shape as the message
   * ceilings: the merchant is told plainly, never cut off mid-transaction.
   */
  aiDocExtractionsPerBusinessPerDay: number;
  /**
   * Turns Rekoda's own USD provider costs into the naira figure written to
   * cost telemetry. Cost-model FX (canonical spec §16) and nothing else: a
   * merchant's books never see it, and it is not an accounting rate.
   *
   * NOT stored on the rows it produces. `usage_events` carries
   * `provider_cost_micros`, `cost_currency` and `naira_equivalent_k`, and no
   * rate column; what is frozen is the RESULT, computed at write time, so a
   * past cost is never re-derived when this constant is next changed.
   */
  planningFxNairaPerUsd: number;
  /**
   * How much of the multicurrency capability this deployment may reach.
   *
   * Rekoda's launch is NGN-only (ADR 0033). The FX capability is being
   * BUILT, in the open, against a schema that already carries immutable rate
   * snapshots and the §16 currency invariants — and no merchant, customer,
   * public API consumer, Chat flow or storefront route may reach it until a
   * separate graduation decision says so.
   *
   * `off` is the default and the only setting production accepts today.
   * Darkness is a mode rather than a missing menu item because a menu item is
   * removed by a page and restored by a page, and this has to be removable by
   * neither.
   */
  fxMode: FxMode;
  /**
   * How transactional email leaves Rekoda (G-102 slice 2b, OWN-51). `none` sends
   * nothing and says so; `mock` keeps messages in memory for development and
   * tests and is refused in production; `resend` sends through Resend and
   * needs `RESEND_API_KEY` and `REKODA_EMAIL_FROM`.
   */
  emailProvider: EmailProvider;
  /** Resend API key; empty unless `emailProvider` is `resend`. Never logged. */
  resendApiKey: string;
  /** The verified sending address; empty unless `emailProvider` is `resend`. */
  emailFrom: string;
  /**
   * Resend's webhook signing secret (`whsec_...`). Required with `resend`, because without it
   * no bounce would ever be recorded; empty otherwise. Never logged.
   */
  resendWebhookSecret: string;
  /**
   * How an operator proves who they are (P0-2).
   *
   * `null` means no verifier is configured. In production that is a state
   * `loadConfig` refuses to reach, so a null here is a development or test
   * process where the legacy static secret still stands in.
   */
  operatorAuth: OperatorAuthConfig | null;
  /**
   * Signs Paystack webhooks AND authenticates Paystack API calls — Paystack
   * uses the secret key for both. Empty means every webhook is rejected (the
   * safe direction) and no provider call can be made. Deliberately NOT
   * required in production yet: payments do not go live until the §47
   * platform-model confirmation from Paystack is in writing
   * (docs/payments-v1.md), and requiring the key now would block every
   * non-payment deploy on a credential nobody has.
   */
  paystackSecretKey: string;
  /** Overridden only by tests and sandboxes; production uses the default. */
  paystackBaseUrl: string;
  /**
   * §47 in code (docs/payments-v1.md): auto-onboarding merchants as
   * subaccounts under a LIVE key is forbidden until Paystack's written
   * platform-model confirmation exists. Setting this true is the owner
   * recording that the confirmation is in hand. Test keys (sandbox-first,
   * §36) never need it.
   */
  paystackPlatformConfirmed: boolean;
  /**
   * G-119 / OWN-77: the staging test-business tools (`/v1/ops/staging/*`, one-shot send faults).
   * `REKODA_STAGING_TOOLS=1` only in the staging host's `.env`, never in a compose file. Parsed
   * fail-closed (anything but 0 or 1 refuses to boot), and refused at boot with anything but a
   * TEST Paystack key or with the §47 confirmation set. `NODE_ENV` is not the discriminator:
   * staging and production both run production builds. The database adds its own fence (the
   * staging marker, migration 0197).
   */
  stagingTools: boolean;
  /**
   * Authenticates bank-feed calls to Mono (ADR 0012, fix-plan 4 G5). Empty
   * means the feed door does not exist on this deployment: the bank page
   * says so and the CSV upload carries reconciliation alone, which is how
   * every deployment ran before the feed shipped. Same posture as the
   * Paystack key: optional at boot, refused plainly at call time.
   */
  monoSecretKey: string;
  /** Overridden only by tests and sandboxes; production uses the default. */
  monoBaseUrl: string;
  /**
   * Encrypts merchant settlement details (the full account number) at rest.
   * Deliberately NOT the vault key: customer identities and merchant banking
   * credentials are different blast radii, and holding one must not imply
   * holding the other. Optional at boot — connection onboarding refuses
   * plainly at call time when it is missing, and nothing else needs it.
   */
  connectionKey: string;
  /** Sends replies. Empty means replies are recorded but not delivered. */
  metaAccessToken: string;
  metaPhoneNumberId: string;
  metaGraphVersion: string;
  /**
   * The Meta templates of the five slots (OD-41(b)), each the exact name and language the
   * environment gives (`META_<SLOT>_TEMPLATE` and `..._LOCALE`; OWN-93: no name and no language is
   * assumed by the code). Null where a slot is not configured, which is the honest state before a
   * template is approved: the sender refuses that message as not sent rather than sending
   * free-form text Meta would reject (131047). For each slot: sign-in cannot deliver a code; the
   * grace sweep records reminders and delivers none; the retention sweep warns nobody and so
   * deletes nobody; a document outside the 24-hour window is not announced; the trial sweep sends
   * nothing.
   */
  metaTemplates: MetaTemplates;
  /**
   * USD micros per in-window service reply. Zero today — Meta does not charge
   * for them yet — and chargeable from 1 October 2026, at which point this is
   * the one number that needs changing.
   */
  metaServiceReplyCostMicros: number;
  /**
   * Where Rekoda's own WABA is registered, which decides the authentication
   * rate every sign-in code is billed at.
   *
   * A Nigeria-registered WABA pays $0.0145 per authentication conversation
   * and one registered anywhere else pays $0.0750 for the identical message
   * (docs/pricing-model.md). That is over five times the cost of the single
   * most expensive message Rekoda sends, on the busiest path it has, and the
   * same document carries it as a launch requirement.
   *
   * Defaults to true because that is the launch requirement, not because it
   * is the safe direction: a deployment that moved the WABA and did not set
   * this would under-report its own OTP bill by a factor of five, so the
   * default is the state the business is required to be in and the flag is
   * how an operator admits it is not.
   */
  metaWabaRegisteredInNigeria: boolean;
  /**
   * BL2 cutover flag (spec §30, build plan §10 step D): on, commercial terms
   * (allowances, seats, prices) read from the plan catalogue through the
   * grandfathering pin; off, the pre-BL2 constants in `@rekoda/core`.
   *
   * Defaults ON because the cutover is the required state - the constants
   * are the DRIFTED shape §30 names - and rollback is this one variable set
   * to `0`, no deploy. The old path is deleted only after the catalogue has
   * soaked (step E, with the add-ons slice).
   */
  planCatalogueReads: boolean;
  /**
   * Whether annual billing may be CHOSEN (G-110, OWN-40): a first annual purchase and a switch
   * to annual. Off by default so the migration and every API, worker and sweep process can be
   * on annual-aware code before the first year is sold; a process still on older code would
   * settle a year's charge as one month. Switching back to monthly is always allowed.
   */
  annualBillingSales: boolean;
  /**
   * Release switch for customer payment reminders on every channel (N1, OWN-62/OWN-63). Off unless
   * `REKODA_CUSTOMER_REMINDERS=1`, so configuring an email sender or a Meta connection never starts
   * messaging a merchant's customers by itself; the owner turns it on after the legal sign-off.
   */
  customerReminders: boolean;
  /** R2. All four empty means documents are rendered but not stored. */
  r2AccountId: string;
  r2AccessKeyId: string;
  r2SecretAccessKey: string;
  r2Bucket: string;
  /**
   * Filesystem fallback for development. Never used when R2 is configured —
   * a deployment that quietly wrote a merchant's invoices to a container's
   * local disk would lose them on the next restart.
   */
  localStorageRoot: string;
}

class ConfigError extends Error {}

/**
 * A model id is not portable between providers, so the default follows one.
 *
 * EXACT ids, never `-latest` aliases. An alias that silently moves is an
 * unannounced change to the thing that reads a merchant's sentence about
 * money, and it takes the price with it: cost telemetry keys on the family,
 * so an alias hopping tiers reports last month's rate for this month's bill.
 *
 * There is no OpenAI default any more, and that is deliberate. `gpt-4.1`
 * leaves the API on 14 October 2026, and picking its successor here would
 * mean shipping a price this repository cannot verify. `AI_MODEL_DEFAULT` is
 * required when `AI_PROVIDER=openai`, together with a price for it.
 */
const DEFAULT_MODEL: Record<'anthropic' | 'openai', string | null> = {
  /**
   * Sonnet reads the merchant's sentence (ADR 0031, accuracy-first).
   *
   * ADR 0023 put Haiku here on cost grounds, and its reasoning about the
   * SHAPE of the job still holds: one extraction, one tool call, strict
   * schema, arithmetic recomputed by code that does not trust the answer.
   * (The call is asked for with tool_choice `auto` since G-134: Claude
   * Sonnet 5.5 and Opus 5.5 refuse a forced choice.)
   * What changed is the launch priority and the price. The product optimises
   * for avoiding harmful financial mistakes rather than for answering
   * cheaply, a misread amount that survives the schema is the one error no
   * gate downstream can catch, and Sonnet 5's permanent $2/$10 rate closed
   * most of the gap that justified the small model. Haiku keeps the
   * CLASSIFIER role, where a cheap answer avoids a costlier call and a
   * mistake costs a retry rather than a wrong draft.
   *
   * Escalation stays on Opus for the messages that genuinely need it.
   */
  anthropic: 'claude-sonnet-5',
  openai: null,
};

/**
 * Role defaults (docs/ai-model-strategy.md §1). Every AI call belongs to a
 * ROLE, and each role has its own model — nothing anywhere says "call
 * Sonnet", it says "call the classifier". The reasoning roles default to the
 * Claude family (vision + native PDF + strict tools is where extraction
 * lives). The transcriber defaults to whisper-1 on OpenAI (ADR 0032): the
 * launch architecture is hosted AI end to end with exactly one engine per
 * job, and whisper-1 is the transcription model that reports the audio
 * DURATION, which the voice_seconds meter takes as the provider's number
 * rather than an estimate.
 */
const ROLE_DEFAULTS = {
  classifier: 'claude-haiku-4-5',
  /* Vision keeps the bigger model: reading a photographed receipt is a
   * harder job than parsing a sentence somebody typed, and it is rare. */
  vision: 'claude-sonnet-5',
  escalation: 'claude-opus-5',
  transcriber: 'whisper-1',
} as const;

/**
 * The operator credential, held to the same 32 characters as every other
 * secret here. Optional outside production so a developer is not blocked by
 * a key they do not need; when it is absent the endpoints answer 401, which
 * is the correct behaviour for a gate with no key rather than a reason to
 * open a different one.
 */
/**
 * The dashboard's public origin, with any trailing slash removed so the one
 * place that builds a URL never produces a double slash.
 *
 * Refused unless it is http(s). A link is something a merchant taps, and a
 * scheme somebody typed into an environment variable is not a thing to hand
 * a phone unchecked.
 */
function webUrl(env: NodeJS.ProcessEnv): string | null {
  const raw = env['REKODA_WEB_URL']?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** One bare mailbox: an RFC 5322 dot-atom local part and dot-separated ASCII domain labels. */
const BARE_ADDRESS =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;

/**
 * REKODA_SUPPORT_EMAIL: Rekoda's separate support contact (not the reminder Reply-To, OWN-83). A
 * value that is set but is not one bare address refuses to boot in every environment, so a display
 * name, a list or a stray character never reaches mail a customer receives. Unset or empty is
 * null. The value is never echoed.
 */
function supportEmail(env: NodeJS.ProcessEnv): string | null {
  // Empty is unset, as for the other optional names (a copied .env.example boots).
  const value = env['REKODA_SUPPORT_EMAIL']?.trim() ?? '';
  if (value === '') return null;
  const [local = '', domain = ''] = value.split('@');
  const withinLimits =
    value.length <= 254 &&
    local.length <= 64 &&
    domain.split('.').every((label) => label.length <= 63);
  if (!withinLimits || !BARE_ADDRESS.test(value)) {
    throw new ConfigError(
      'REKODA_SUPPORT_EMAIL must be one email address, such as help@example.com (no name, no list)',
    );
  }
  return value;
}

/**
 * The alert destination (G-26). A malformed or non-https value refuses to
 * boot: an alert path that silently goes nowhere is the failure this exists
 * to prevent, and "unset" is the honest way to say there is no destination.
 */
function opsAlertWebhookUrl(env: NodeJS.ProcessEnv, isProduction: boolean): string | null {
  const raw = env['REKODA_ALERT_WEBHOOK_URL']?.trim();
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ConfigError('REKODA_ALERT_WEBHOOK_URL is not a URL');
  }
  if (url.protocol !== 'https:') {
    throw new ConfigError('REKODA_ALERT_WEBHOOK_URL must be https');
  }
  publicInProduction('REKODA_ALERT_WEBHOOK_URL', raw, isProduction);
  return raw;
}

/**
 * A release or commit label, shown on the unauthenticated `/health`.
 *
 * Validated rather than echoed: whatever this holds is served to anyone who
 * asks, so it is a short, printable token (a tag such as `v0.4.1`, a short
 * SHA) and never free text. It is also the Docker image tag the production
 * compose file builds and starts (`rekoda-app:<release>`), so it keeps to
 * that grammar: no `+`, which Docker refuses in a tag. Unset or blank takes
 * the fallback; a value outside the shape refuses to boot, like every other
 * bad config value.
 */
const RELEASE_LABEL = /^[0-9A-Za-z][0-9A-Za-z._-]{0,63}$/;
function releaseLabel(env: NodeJS.ProcessEnv, key: string, fallback: string): string {
  const raw = env[key]?.trim();
  if (!raw) return fallback;
  if (!RELEASE_LABEL.test(raw)) {
    throw new ConfigError(
      `${key} must be 1 to 64 letters, digits, dots, dashes or underscores (a Docker image tag)`,
    );
  }
  return raw;
}

/**
 * Required in production, like REKODA_TRUSTED_PROXIES: without it every
 * visitor the web tier calls for shares web's one address, so one busy
 * dashboard throttles everyone's sign-in (G-71). A value that does not parse
 * refuses to boot everywhere.
 */
function trustedWeb(env: NodeJS.ProcessEnv, isProduction: boolean) {
  const raw = env['REKODA_TRUSTED_WEB']?.trim();
  if (!raw) {
    if (isProduction) {
      throw new ConfigError(
        'REKODA_TRUSTED_WEB is required in production: the address of the web tier, or every visitor it calls for shares one rate-limit bucket',
      );
    }
    return [];
  }
  let ranges: Range[];
  try {
    ranges = parseTrustedWeb(raw);
  } catch (error) {
    throw new ConfigError((error as Error).message);
  }
  if (isProduction) refuseUniversal('REKODA_TRUSTED_WEB', ranges);
  return ranges;
}

/**
 * The proxies whose X-Forwarded-For Fastify believes (G-43), as Fastify's
 * `trustProxy` takes them: `true` (every proxy) only outside production and
 * only when unset, which is development's long-standing default. Exported
 * because main.ts needs it before the app, and so its config, exists.
 *
 * Production must name its proxies, and "production" is anything not
 * explicitly dev or test, so a typo'd NODE_ENV fails closed. A value that is
 * set but names nothing (bare commas) is refused everywhere: it used to pass
 * the "is it set" check and trust no proxy at all, putting every direct
 * caller on Caddy's one address. In production an entry that trusts
 * effectively the whole internet is refused too (G-72).
 */
export function trustedProxies(env: NodeJS.ProcessEnv): true | string[] {
  const isProduction = isProductionEnv(env);
  const raw = env['REKODA_TRUSTED_PROXIES']?.trim();
  if (!raw) {
    if (isProduction) {
      throw new ConfigError(
        'REKODA_TRUSTED_PROXIES is required in production: set it to your ' +
          'proxy/load-balancer addresses or CIDRs, or the per-IP rate limit ' +
          'is defeated by a forged X-Forwarded-For.',
      );
    }
    return true;
  }
  let parsed: ReturnType<typeof parseTrustedProxies>;
  try {
    parsed = parseTrustedProxies(raw);
  } catch (error) {
    throw new ConfigError((error as Error).message);
  }
  if (isProduction) refuseUniversal('REKODA_TRUSTED_PROXIES', parsed.ranges);
  return parsed.entries;
}

function refuseUniversal(name: string, ranges: readonly Range[]): void {
  const problem = universalProblem(name, ranges);
  if (problem) throw new ConfigError(problem);
}

/**
 * A provider's base URL (G-72). Tests and sandboxes point it at a fake;
 * production refuses any value but the provider's own host, written exactly,
 * because every request carries the secret key and a different host is a
 * different party holding it. Blank means unset everywhere.
 */
function providerBaseUrl(
  env: NodeJS.ProcessEnv,
  name: string,
  canonical: string,
  isProduction: boolean,
): string {
  const raw = env[name]?.trim();
  if (!raw) return canonical;
  if (isProduction && raw !== canonical) {
    throw new ConfigError(
      `${name} must be blank or exactly ${canonical} in production: any other value points the ` +
        `provider's requests, and the secret key they carry, at a host other than ${canonical}. ` +
        `Leave it unset, or set it to exactly ${canonical}.`,
    );
  }
  return raw;
}

/** An endpoint production may choose, but only on the public internet (G-72). */
function publicInProduction(name: string, value: string, isProduction: boolean): void {
  if (!isProduction) return;
  const reason = nonPublicReason(value);
  if (reason) {
    throw new ConfigError(`${name} ${reason}; production only calls public https hosts`);
  }
}

/**
 * An OpenAI-compatible host (see `aiBaseUrl`). Production may choose one,
 * which is a compliance decision, but only a public https host: a model
 * server on this machine or its network is a sidecar ADR 0032 rules out,
 * and a local mock would receive every merchant message (G-72).
 */
function aiBaseUrl(env: NodeJS.ProcessEnv, isProduction: boolean): string | null {
  const raw = env['AI_BASE_URL']?.trim();
  if (!raw) return null;
  publicInProduction('AI_BASE_URL', raw, isProduction);
  return raw;
}

/**
 * The documents folder, for development only (G-72). A production container
 * loses its disk on every restart and its code is read-only, so a merchant's
 * invoices written there would vanish; production uses R2 or refuses
 * document storage loudly (NoStorageConfigured), never the filesystem.
 */
function localStorageRoot(env: NodeJS.ProcessEnv, isProduction: boolean): string {
  const raw = env['REKODA_LOCAL_STORAGE']?.trim() ?? '';
  if (raw && isProduction) {
    throw new ConfigError(
      'REKODA_LOCAL_STORAGE must not be set in production: documents written to the ' +
        "container's disk are lost on restart. Configure R2 (R2_ACCOUNT_ID and its keys).",
    );
  }
  return raw;
}

/**
 * The R2 account id becomes the storage host
 * (`https://<id>.r2.cloudflarestorage.com`), so anything but an account id
 * (`evil.example#`, `x@evil.example/`) moves every document to another host
 * (G-72). Cloudflare account ids are 32 hex characters; blank means no R2.
 */
function r2AccountId(env: NodeJS.ProcessEnv): string {
  const raw = env['R2_ACCOUNT_ID']?.trim() ?? '';
  if (raw && !/^[0-9a-f]{32}$/i.test(raw)) {
    throw new ConfigError(
      'R2_ACCOUNT_ID must be the 32-character hex Cloudflare account id: it becomes the storage host',
    );
  }
  return raw;
}

/**
 * R2 is configured as a unit or not at all (G-40).
 *
 * Any one credential set means R2 was wanted, so all four values must be there.
 * A half-set configuration used to boot and fail at the first document (or, with
 * the account id missing, quietly turn storage off), which looks like an outage
 * long after the typo that caused it. A bucket name alone is the
 * `.env.example` default and is not read as intent.
 */
function r2Settings(env: NodeJS.ProcessEnv): {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
} {
  const accountId = r2AccountId(env);
  const accessKeyId = env['R2_ACCESS_KEY_ID']?.trim() ?? '';
  const secretAccessKey = env['R2_SECRET_ACCESS_KEY']?.trim() ?? '';
  const bucket = env['R2_BUCKET']?.trim() ?? '';
  if (accountId || accessKeyId || secretAccessKey) {
    const missing = [
      ['R2_ACCOUNT_ID', accountId],
      ['R2_ACCESS_KEY_ID', accessKeyId],
      ['R2_SECRET_ACCESS_KEY', secretAccessKey],
      ['R2_BUCKET', bucket],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);
    if (missing.length > 0) {
      throw new ConfigError(
        `R2 is partly configured: ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} not set. ` +
          'Set all four R2 values, or none of R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY.',
      );
    }
  }
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

/**
 * The voice length limit, which now gates a capability rather than merely
 * describing one.
 *
 * A blank or mistyped value used to be harmless; since this is the limit a
 * note is measured against before the transcriber runs, a NaN or a zero would
 * refuse every voice note as too long, which reads to a merchant as the
 * product being broken and to an engineer as a metering bug rather than a
 * typo. Boot is the right place to say so.
 */
function voiceWindowSeconds(env: NodeJS.ProcessEnv): number {
  return positiveInteger(env, 'VOICE_NOTE_MAX_DURATION_SECONDS', 120);
}

/**
 * Every numeric environment value, read one way (`planningFx`'s pattern,
 * generalized - the FX brief fixed this once and the rest of the file kept
 * the bug it fixed). Raw `Number(env[...] ?? d)` has three ways to go wrong
 * and the quietest is the worst: `??` only catches undefined, so `NAME=`
 * with nothing after it is an empty STRING and `Number('')` is 0 - not NaN,
 * not the default. A mistyped value gives NaN, which every comparison
 * answers false to, so an AI cost brake set to `oops` simply stops braking
 * and nothing anywhere says so. None of that is a runtime condition to
 * handle; it is a deployment typo, and boot is where a deployment typo
 * belongs: one-line refusal, naming the variable.
 */
function numericEnv(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  requirement: string,
  accepts: (value: number, raw: string) => boolean,
): number {
  const raw = env[name];
  /* Absent means the default. Present-but-blank does NOT: somebody wrote the
   * name down and left the value off, which is a question, not a default -
   * and the check must come BEFORE Number(), because `Number('')` is 0,
   * which the non-negative validators would otherwise wave through as a
   * silent kill switch nobody asked for. */
  if (raw === undefined) return fallback;
  if (raw.trim() === '') {
    throw new ConfigError(`${name} must be ${requirement}`);
  }
  const value = Number(raw);
  if (!accepts(value, raw.trim())) {
    throw new ConfigError(`${name} must be ${requirement}`);
  }
  return value;
}

/**
 * Integers must be WRITTEN as integers. `Number()` happily reads hex
 * (`0x50` is 80), exponents (`6e1` is 60), `-0` and `2.0`, and each of
 * those in an env file is somebody not saying what they meant - the
 * fail-closed rule covers the form, not just the value.
 */
const PLAIN_DIGITS = /^\d+$/;

function positiveInteger(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  return numericEnv(
    env,
    name,
    fallback,
    'a positive whole number, written in plain digits',
    (v, raw) => PLAIN_DIGITS.test(raw) && Number.isInteger(v) && v > 0,
  );
}

/**
 * Zero is a VALUE here, never unlimited (PR-014's rule): a quota of 0 is a
 * deliberate kill switch, and a verify window of 0 is "verify every poll",
 * which one integration suite sets on purpose.
 */
function nonNegativeInteger(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  return numericEnv(
    env,
    name,
    fallback,
    'a whole number, zero or more, written in plain digits',
    (v, raw) => PLAIN_DIGITS.test(raw) && Number.isInteger(v) && v >= 0,
  );
}

/**
 * G-119 / OWN-77: the staging tools exist only on a deployment whose money is never real. A live
 * Paystack key, an unrecognised or missing one, or the §47 confirmation set beside the flag refuses
 * to boot rather than run the tools next to real payments.
 */
function stagingToolsFlag(env: NodeJS.ProcessEnv): boolean {
  if (!zeroOrOneFlag(env, 'REKODA_STAGING_TOOLS')) return false;
  if (!/^sk_test_\S+$/.test(env['PAYSTACK_SECRET_KEY'] ?? '')) {
    throw new Error('REKODA_STAGING_TOOLS=1 needs a Paystack TEST key (sk_test_...)');
  }
  if (env['REKODA_PAYSTACK_PLATFORM_CONFIRMED'] === '1') {
    throw new Error('REKODA_STAGING_TOOLS=1 cannot run with REKODA_PAYSTACK_PLATFORM_CONFIRMED=1');
  }
  return true;
}

/** Absent or `0` is off, `1` is on; anything else refuses to boot rather than quietly selling nothing. */
function zeroOrOneFlag(env: NodeJS.ProcessEnv, name: string): boolean {
  const raw = env[name];
  if (raw === undefined || raw === '0') return false;
  if (raw === '1') return true;
  throw new Error(`${name} must be 0 or 1, got "${raw}"`);
}

function positiveFiniteNumber(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  requirement: string,
): number {
  return numericEnv(env, name, fallback, requirement, (v) => Number.isFinite(v) && v > 0);
}

function boundedInteger(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  return numericEnv(
    env,
    name,
    fallback,
    `a whole number between ${min} and ${max}`,
    (v, raw) => PLAIN_DIGITS.test(raw) && Number.isInteger(v) && v >= min && v <= max,
  );
}

/**
 * The planning FX rate, refused at boot rather than carried into arithmetic.
 *
 * `Number(env[...] ?? 1_450)` had three ways to go wrong and the quietest was
 * the worst. `??` only catches undefined, so `PLANNING_FX_NGN_PER_USD=` with
 * nothing after it is an empty STRING, and `Number('')` is 0 - not NaN, not
 * the default. Every AI call would then record a naira cost of zero, the
 * margin report would read as pure profit, and nothing anywhere would say so.
 * A cost telemetry that reports zero is worse than one that reports nothing,
 * because somebody believes it.
 *
 * The louder failures are still failures in the wrong place. A mistyped value
 * gives NaN, `naira_equivalent_k` is a bigint, and PostgreSQL REFUSES a NaN
 * rather than storing one - so the write fails, inside a job, long after the
 * process started, one cost row at a time. A negative value records negative
 * costs and is accepted all the way down.
 *
 * None of that is a merchant's problem or a runtime condition to handle. It
 * is a deployment typo, and boot is where a deployment typo belongs.
 */
function planningFx(env: NodeJS.ProcessEnv): number {
  return positiveFiniteNumber(
    env,
    'PLANNING_FX_NGN_PER_USD',
    1_450,
    'a positive number of naira per USD',
  );
}

/**
 * The four states of the dark FX capability (ADR 0033).
 *
 * ```
 * off      no provider call, no executable quote, no FX anything.
 * shadow   rates may be OBSERVED for engineering evaluation. No execution.
 * sandbox  a provider's SANDBOX API only, for integration tests.
 * live     the state the graduation gate opens. Not reachable yet.
 * ```
 *
 * The ordering is deliberate and it is not a scale of convenience: each step
 * adds one capability that the step before it could not perform at all.
 */
export const FX_MODES = ['off', 'shadow', 'sandbox', 'live'] as const;
export type FxMode = (typeof FX_MODES)[number];

const EMAIL_PROVIDERS = ['none', 'mock', 'resend'] as const;
export type EmailProvider = (typeof EMAIL_PROVIDERS)[number];

function emailProvider(env: NodeJS.ProcessEnv, isProduction: boolean): EmailProvider {
  const raw = env['REKODA_EMAIL_PROVIDER']?.trim() || 'none';
  if (!(EMAIL_PROVIDERS as readonly string[]).includes(raw)) {
    throw new ConfigError(`REKODA_EMAIL_PROVIDER must be one of ${EMAIL_PROVIDERS.join(', ')}`);
  }
  if (raw === 'mock' && isProduction) {
    throw new ConfigError(
      'REKODA_EMAIL_PROVIDER=mock keeps mail in memory and is refused in production: ' +
        'leave it unset until the real email service is configured',
    );
  }
  return raw as EmailProvider;
}

/** One mailbox, bare or `Name <mailbox>` with both brackets; an RFC 5322 dot-atom local part; dot-separated non-empty ASCII domain labels; no list, no control characters. */
const SENDER_ADDRESS =
  /^(?:[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?|[^<>\u0000-\u001F\u007F-\u009F\u2028\u2029,;"\\]+ <[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?>)$/;

/** Resend needs a key and a verified from-address; a half-set pair refuses to boot (invariant 8). */
function resendSettings(
  env: NodeJS.ProcessEnv,
  provider: EmailProvider,
): { resendApiKey: string; emailFrom: string; resendWebhookSecret: string } {
  if (provider !== 'resend') return { resendApiKey: '', emailFrom: '', resendWebhookSecret: '' };
  const resendApiKey = env['RESEND_API_KEY']?.trim() ?? '';
  const emailFrom = env['REKODA_EMAIL_FROM']?.trim() ?? '';
  if (!resendApiKey) throw new ConfigError('REKODA_EMAIL_PROVIDER=resend needs RESEND_API_KEY');
  if (!SENDER_ADDRESS.test(emailFrom)) {
    throw new ConfigError(
      'REKODA_EMAIL_PROVIDER=resend needs REKODA_EMAIL_FROM, one verified address ' +
        'such as billing@example.com or Rekoda <billing@example.com>',
    );
  }
  const resendWebhookSecret = env['RESEND_WEBHOOK_SECRET']?.trim() ?? '';
  if (!resendWebhookSecret) {
    /* Without it no bounce or complaint is recorded and mail keeps going to dead addresses. */
    throw new ConfigError(
      'REKODA_EMAIL_PROVIDER=resend needs RESEND_WEBHOOK_SECRET, the signing secret of the ' +
        'Resend webhook for /webhooks/resend',
    );
  }
  return { resendApiKey, emailFrom, resendWebhookSecret };
}

/**
 * `live` needs more than one environment variable, and today it needs a
 * decision nobody has made.
 *
 * A kill switch that one typo can flip is a promise, not a control. So
 * production refuses to START on `FX_MODE=live` while the capability is dark:
 * not "ignores it", not "warns and continues", but fails to boot, because a
 * process that came up with live FX believing it was configured to is exactly
 * the accident this exists to prevent. When the FX graduation gate is
 * complete, `live` will additionally require a named approval token and a
 * provider capability record; the refusal below is replaced then, by the PR
 * that opens the gate, and never by an environment change.
 */
function fxMode(env: NodeJS.ProcessEnv, isProduction: boolean): FxMode {
  const raw = env['FX_MODE'] ?? 'off';
  if (!(FX_MODES as readonly string[]).includes(raw)) {
    throw new ConfigError(`FX_MODE must be one of ${FX_MODES.join(', ')}`);
  }
  const mode = raw as FxMode;
  if (mode === 'live' && isProduction) {
    throw new ConfigError(
      'FX live execution has not been graduated: the multicurrency capability is dark ' +
        '(ADR 0033), and FX_MODE=live is refused in production until the FX graduation ' +
        'gate is complete',
    );
  }
  return mode;
}

/**
 * The high-value document verifier (AI hardening item 9), or a refusal to run with one in
 * production (OD-63(c), PR #437, 21 Nov 2026).
 *
 * The verifier reads the same `safeText` the interpreter read, where a name nobody recorded is
 * still plain text, and sends it to OpenAI. Whether OpenAI may receive such names, and how a
 * comparison that also checks name fields would survive their redaction, is an open owner
 * decision. Until it is ruled, a production process refuses to start with the verifier set, as
 * `FX_MODE=live` is refused until its gate opens: the PR that implements the ruling replaces this
 * refusal, never an environment change. Outside production it stays available for development
 * and tests. Unset is the default everywhere.
 */
function visionVerifier(env: NodeJS.ProcessEnv, isProduction: boolean): string | null {
  const model = env['AI_MODEL_VISION_VERIFIER'] || null;
  /* Allowed only where development or test is said explicitly: an unset NODE_ENV names no
   * environment, so a process started from a checkout against real data is refused too
   * (CodeRabbit on #437 at 4d9fa80). */
  if (model && (isProduction || !NON_PRODUCTION_ENVS.has(env['NODE_ENV'] ?? ''))) {
    throw new ConfigError(
      'AI_MODEL_VISION_VERIFIER is refused in production until the owner rules on OD-63(c): ' +
        'the verifier would send names nobody recorded to OpenAI. Unset it to start.',
    );
  }
  return model;
}

/**
 * The OD-59 deployment gate (owner disposition of PR #437, OWN-103(6), 22 Nov 2026). A name nobody
 * recorded reaches the interpreter as plain text (ADR 0005 Amendment 1, OWN-102(5)), and only the
 * approved Anthropic interpretation processor may receive it. Until OD-59 lands, a process
 * refuses to start under either condition below unless NODE_ENV explicitly names development or
 * test:
 *  - with OpenAI, or an OpenAI-compatible host, as the primary interpreter (`AI_PROVIDER=openai`,
 *    or an OpenAI key with no Anthropic key, which picks OpenAI);
 *  - with `AI_BASE_URL` naming any host but Anthropic's own, because the Anthropic transport sends
 *    every interpretation, classification and vision call to that URL.
 * The OpenAI transcription route (`OPENAI_API_KEY` beside an Anthropic primary) is untouched, and
 * the high-value verifier is refused separately (`visionVerifier`, OD-63(c)). Nothing secret is in
 * the message.
 */
function approvedInterpreter(env: NodeJS.ProcessEnv, provider: 'anthropic' | 'openai'): void {
  if (NON_PRODUCTION_ENVS.has(env['NODE_ENV'] ?? '')) return;
  if (provider === 'openai') {
    throw new ConfigError(
      'The primary interpreter must be Anthropic outside explicit development or test until OD-59 lands: ' +
        'set ANTHROPIC_API_KEY (and AI_PROVIDER=anthropic or leave it unset). OPENAI_API_KEY may ' +
        'stay for voice transcription.',
    );
  }
  const raw = env['AI_BASE_URL']?.trim();
  /* A private or local host keeps its own, more specific refusal (deploy smoke pins it). */
  if (raw) publicInProduction('AI_BASE_URL', raw, true);
  if (raw && raw.replace(/\/+$/u, '') !== ANTHROPIC_API_ORIGIN) {
    throw new ConfigError(
      `AI_BASE_URL must be blank or exactly ${ANTHROPIC_API_ORIGIN} outside explicit development or test ` +
        'until OD-59 lands: the interpreter may send unrecorded names only to Anthropic.',
    );
  }
}

/**
 * The operator plane's identity provider, or a refusal to run without one.
 *
 * Provider-neutral on purpose: issuer, audience and key set are deployment
 * facts, so Cloudflare Access, an IAP or a plain OIDC provider all satisfy
 * this and none of them is named in the code.
 *
 * Production requires all three or REFUSES TO BOOT. That is the fail-closed
 * half of the rule and it is not a runtime 503: a process that started
 * without operator identity is a process where somebody will reach for the
 * static secret during an incident, and an incident is exactly when
 * estate-wide authority should be hardest to get. Outside production the
 * absence is ordinary, and the legacy secret covers local work.
 *
 * Partial configuration is refused everywhere, production or not. Two of
 * three is somebody halfway through a deployment change, and silently
 * treating that as "no verifier" would turn a half-finished rollout into a
 * quiet downgrade to the shared secret.
 */
function operatorAuth(env: NodeJS.ProcessEnv, isProduction: boolean): OperatorAuthConfig | null {
  const issuer = env['OPERATOR_OIDC_ISSUER'];
  const audience = env['OPERATOR_OIDC_AUDIENCE'];
  const jwksUrl = env['OPERATOR_OIDC_JWKS_URL'];
  const present = [issuer, audience, jwksUrl].filter(Boolean).length;

  if (present === 0) {
    if (isProduction) {
      throw new ConfigError(
        'the operator plane needs a verified identity in production: set ' +
          'OPERATOR_OIDC_ISSUER, OPERATOR_OIDC_AUDIENCE and OPERATOR_OIDC_JWKS_URL. ' +
          'REKODA_OPERATOR_SECRET is a development stand-in and is never a production fallback',
      );
    }
    return null;
  }
  if (present < 3) {
    throw new ConfigError(
      'operator identity needs all of OPERATOR_OIDC_ISSUER, OPERATOR_OIDC_AUDIENCE and ' +
        'OPERATOR_OIDC_JWKS_URL, or none of them',
    );
  }
  for (const [name, value] of [
    ['OPERATOR_OIDC_ISSUER', issuer],
    ['OPERATOR_OIDC_JWKS_URL', jwksUrl],
  ] as const) {
    if (!/^https:\/\//.test(value!)) {
      throw new ConfigError(`${name} must be an https URL`);
    }
    /* A local identity provider would let whoever runs it sign operator
     * tokens (G-72). */
    publicInProduction(name, value!, isProduction);
  }
  return {
    issuer: issuer!,
    audience: audience!,
    jwksUrl: jwksUrl!,
    /* OIDC's own claim, overridable because providers disagree about it. */
    scopeClaim: env['OPERATOR_OIDC_SCOPE_CLAIM'] ?? 'scope',
  };
}

function operatorSecret(env: NodeJS.ProcessEnv, isProduction: boolean): string | null {
  const value = env['REKODA_OPERATOR_SECRET'];
  if (!value) return null;
  /* Set, in production, where it can no longer authorise anything. Refused
   * rather than ignored: a secret sitting in a production environment reads
   * as a live credential to everyone who finds it, and the one thing worse
   * than a shared secret is a shared secret people believe still works. */
  if (isProduction) {
    throw new ConfigError(
      'REKODA_OPERATOR_SECRET is a development stand-in and must not be set in production; ' +
        'the operator plane uses OPERATOR_OIDC_* there',
    );
  }
  if (value.length < 32) {
    throw new ConfigError('REKODA_OPERATOR_SECRET must be at least 32 characters');
  }
  if (value === env['REKODA_API_SECRET']) {
    throw new ConfigError('REKODA_OPERATOR_SECRET must differ from REKODA_API_SECRET');
  }
  return value;
}

/**
 * The interpreter's model, or a refusal to guess one.
 *
 * A provider with no default here is not an oversight: it means nobody has
 * checked which of its models this product should use or what that model
 * costs, and both are decisions with a bill attached.
 */
function modelDefault(env: NodeJS.ProcessEnv, provider: 'anthropic' | 'openai'): string {
  const configured = env['AI_MODEL_DEFAULT'];
  if (configured) return configured;
  const fallback = DEFAULT_MODEL[provider];
  if (!fallback) {
    throw new ConfigError(
      `AI_PROVIDER=${provider} requires AI_MODEL_DEFAULT (no default ships for it) ` +
        'and a price for that model in AI_MODEL_PRICES',
    );
  }
  return fallback;
}

function required(env: NodeJS.ProcessEnv, key: string, minLength = 0): string {
  const value = env[key];
  if (!value) throw new ConfigError(`${key} is required`);
  if (value.length < minLength) {
    throw new ConfigError(`${key} must be at least ${minLength} characters`);
  }
  return value;
}

/**
 * A 32-byte AES key, as 64 hex characters. Validating the SHAPE at boot, not
 * just the length, is the difference between a misconfiguration caught by an
 * operator at startup and one discovered by a merchant at a money path: a
 * 64-character passphrase clears a length check, boots clean, and then
 * throws `VaultError` from the vault's own `^[0-9a-f]{64}$` gate at the first
 * encrypt - which is exactly the vault key's contract, enforced one layer
 * too late to be a configuration error.
 */
function requiredHexKey(env: NodeJS.ProcessEnv, key: string): string {
  const value = required(env, key, 64);
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    throw new ConfigError(`${key} must be 64 hex characters (openssl rand -hex 32)`);
  }
  return value;
}

/**
 * An OPTIONAL hex key: empty means the capability it protects is off (the
 * call sites all guard on truthiness), but a NON-empty value must be a real
 * key. `CONNECTION_KEY` guards the highest-value secrets in the estate -
 * merchants' Paystack keys, WABA tokens, settlement account numbers - and a
 * `changeme` there previously booted clean and failed at onboarding.
 */
function optionalHexKey(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key];
  if (!value) return '';
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    throw new ConfigError(`${key}, when set, must be 64 hex characters (openssl rand -hex 32)`);
  }
  return value;
}

/**
 * Whether to apply production hardening - and it FAILS CLOSED.
 *
 * The old test was `NODE_ENV === 'production'`, which meant `NODE_ENV=prod`,
 * `Production`, `staging`, or any typo skipped every production requirement:
 * the trusted-proxy rule that stops a forged X-Forwarded-For, the ban on
 * returning live OTP codes, the required Meta secrets. Hardening now applies
 * UNLESS the environment is explicitly one of the known non-production
 * values, so an unrecognised NODE_ENV is treated as production rather than
 * as development. Unset is development (tests and local dev delete it), which
 * is the one non-production state that carries no name.
 */
const NON_PRODUCTION_ENVS = new Set(['development', 'test']);
/** Anthropic's own API origin: the only AI_BASE_URL a production process may name (OD-59). */
const ANTHROPIC_API_ORIGIN = 'https://api.anthropic.com';
/**
 * A command bus rollout flag (OD-4, approved by the owner 8 Oct 2026).
 *
 * Unset or `1` runs the command bus; `0` is the per-command emergency
 * rollback to the same work called directly. Anything else is a deployment
 * typo and refuses to load, in every environment, like every other
 * malformed value here: an operator who typed `false` meant a rollback, and
 * quietly running the bus would misreport what they asked for. No trimming,
 * no synonyms: the contract is exactly two characters.
 */
function commandRolloutFlag(env: NodeJS.ProcessEnv, name: string): boolean {
  const raw = env[name];
  if (raw === undefined || raw === '1') return true;
  if (raw === '0') return false;
  throw new ConfigError(
    `${name} must be 1 (the command bus, also the default when unset) or 0 (emergency rollback to the direct call)`,
  );
}

export function isProductionEnv(env: NodeJS.ProcessEnv): boolean {
  const value = env['NODE_ENV'];
  if (value === undefined || value === '') return false;
  return !NON_PRODUCTION_ENVS.has(value);
}

/** Boolean env flags accept the repo's `1` convention and plain `true`. */
function flag(value: string | undefined): boolean {
  return value === '1' || value === 'true';
}

/**
 * Rekoda's own Paystack secret key (owner decision, 15 Nov 2026: production fails fast without it).
 * The API opens Rekoda's charges and verifies Paystack's webhook signatures with it, and the worker
 * loads this same configuration; with none, a production process would report healthy while every
 * checkout and webhook was refused. Outside production an absent key still degrades honestly
 * (`chargeGate`: payments not configured). The value is classified, never printed.
 */
function platformPaystackKey(env: NodeJS.ProcessEnv, isProduction: boolean): string {
  const key = env['PAYSTACK_SECRET_KEY'] ?? '';
  const kind = paystackKeyKind(key);
  if (isProduction && kind !== 'test' && kind !== 'live') {
    throw new Error(
      `PAYSTACK_SECRET_KEY must be a Paystack secret key (sk_test_... or sk_live_...) in production; it is ${kind === 'missing' ? 'missing' : 'not one'}`,
    );
  }
  return key;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const isProduction = isProductionEnv(env);
  const r2 = r2Settings(env);

  const customerReminders = zeroOrOneFlag(env, 'REKODA_CUSTOMER_REMINDERS');
  // A reminder email carries a signed opt-out link appended to this URL: it must be an https origin, and a
  // path, query or fragment would put the appended route in the wrong place.
  if (customerReminders) {
    const base = webUrl(env);
    const url = base === null ? null : new URL(base);
    // URL.search and URL.hash are empty for a bare trailing `?` or `#`, so the raw text is checked too.
    const raw = env['REKODA_WEB_URL'] ?? '';
    if (
      url === null ||
      url.protocol !== 'https:' ||
      url.pathname !== '/' ||
      url.username !== '' ||
      url.password !== '' ||
      /[?#]/.test(raw)
    ) {
      throw new ConfigError(
        'REKODA_CUSTOMER_REMINDERS=1 needs REKODA_WEB_URL to be an https:// origin with no credentials, path, query or fragment (the opt-out link in a reminder email)',
      );
    }
  }

  const support = supportEmail(env);

  const revealOtp = env['REKODA_REVEAL_OTP'] === '1';
  if (revealOtp && isProduction) {
    throw new ConfigError(
      'REKODA_REVEAL_OTP must never be set in production — it returns live OTP codes to any caller',
    );
  }

  /**
   * A media feature switched ON with no provider to serve it is a promise
   * the deployment cannot keep (ADR 0032, remediation R3): the failure
   * belongs in front of the operator at startup, not in front of a merchant
   * mid-message. Disabled features need no credentials at all.
   */
  if (flag(env['VOICE_TRANSCRIPTION_ENABLED']) && !env['OPENAI_API_KEY']) {
    throw new ConfigError(
      'VOICE_TRANSCRIPTION_ENABLED is set but OPENAI_API_KEY is not. The launch transcriber ' +
        'is OpenAI, explicitly: supply the key, or disable voice transcription.',
    );
  }
  if (flag(env['IMAGE_AI_ENABLED']) && !env['ANTHROPIC_API_KEY']) {
    throw new ConfigError(
      'IMAGE_AI_ENABLED is set but ANTHROPIC_API_KEY is not. The launch document reader ' +
        'is Anthropic Claude vision, explicitly: supply the key, or disable image AI.',
    );
  }

  /**
   * Explicit choice wins. With no choice made, whichever key is present is
   * used — and if BOTH are present, Anthropic, because ADR 0007 names Sonnet
   * the default brain and a coin toss is not a routing policy.
   */
  const requested = env['AI_PROVIDER'];
  if (requested && requested !== 'anthropic' && requested !== 'openai') {
    throw new ConfigError(`AI_PROVIDER must be "anthropic" or "openai", not "${requested}"`);
  }
  const aiProvider: 'anthropic' | 'openai' =
    requested === 'openai' || requested === 'anthropic'
      ? requested
      : env['ANTHROPIC_API_KEY']
        ? 'anthropic'
        : env['OPENAI_API_KEY']
          ? 'openai'
          : 'anthropic';

  if (requested === 'anthropic' && !env['ANTHROPIC_API_KEY']) {
    throw new ConfigError('AI_PROVIDER=anthropic but ANTHROPIC_API_KEY is not set');
  }
  if (requested === 'openai' && !env['OPENAI_API_KEY']) {
    throw new ConfigError('AI_PROVIDER=openai but OPENAI_API_KEY is not set');
  }
  approvedInterpreter(env, aiProvider);

  /* A deployment that can send WhatsApp but has no approved authentication
   * template can take sign-ups and deliver no sign-in codes, and the failure
   * is invisible: the API answers "sent" by design, so nobody can distinguish
   * it from a phone that simply has no WhatsApp. Caught at boot instead. */
  if (isProduction && env['META_ACCESS_TOKEN'] && !env['META_OTP_TEMPLATE']) {
    throw new ConfigError(
      'META_ACCESS_TOKEN is set but META_OTP_TEMPLATE is not: sign-in codes cannot be delivered',
    );
  }
  /* A template name or language Meta cannot have approved is refused at boot, everywhere: every
   * send through it would be rejected, which reads like an approval problem rather than a typo
   * (OD-41(b)). So is a template set without its language: the code assumes none (OWN-93). The
   * value is never echoed. */
  const templateProblem = templateConfigProblems(env)[0];
  if (templateProblem) {
    throw new ConfigError(`${templateProblem.env} ${templateProblem.problem}`);
  }
  /* The grace and trial templates carry a link to the billing page, built from REKODA_WEB_URL.
   * In production a configured template with no https origin to link to is refused at boot
   * rather than sending a message whose link goes nowhere. Outside production the sender
   * refuses those messages as not sent instead. */
  if (isProduction && (env['META_BILLING_TEMPLATE'] || env['META_TRIAL_TEMPLATE'])) {
    const link = billingPageUrl(webUrl(env));
    if (link === null || !link.startsWith('https://')) {
      throw new ConfigError(
        'META_BILLING_TEMPLATE or META_TRIAL_TEMPLATE is set but REKODA_WEB_URL is not an https:// origin: the billing link in those messages would go nowhere',
      );
    }
  }

  const workerEnabled = env['REKODA_WORKER'] === '1';
  if (workerEnabled && !env['WORKER_DATABASE_URL']) {
    throw new ConfigError('REKODA_WORKER=1 requires WORKER_DATABASE_URL (the rekoda_worker role)');
  }
  /* OD-51 (migrations 0202, 0217): settlement and operator plan changes run under their own
   * database principals, each in its OWN process (`settlement-main.ts`, `operator-main.ts`). The
   * API and the worker hold neither credential in production: a process that reads provider data
   * or serves the public must not be able to record a payment or give a business a plan, so a
   * production API or worker handed either one refuses to start (the name is given, never the
   * value). Outside production a single process may be given them and then plays those parts too
   * (`pnpm dev`, the integration suites, the end-to-end stack). */
  const givenSettlementUrl = env['SETTLEMENT_DATABASE_URL'] || null;
  const givenOperatorUrl = env['OPERATOR_DATABASE_URL'] || null;
  if (isProductionEnv(env)) {
    const role = workerEnabled ? 'a worker process' : 'an API process';
    if (givenSettlementUrl) {
      throw new ConfigError(
        `SETTLEMENT_DATABASE_URL must not be set for ${role}: only the dedicated settlement process holds the settlement credential (OD-51)`,
      );
    }
    if (givenOperatorUrl) {
      throw new ConfigError(
        `OPERATOR_DATABASE_URL must not be set for ${role}: only the dedicated operator process holds the billing-operator credential (OD-51)`,
      );
    }
  }
  /* Outside production: a process that runs jobs may run the settlement jobs too, and a process
   * given the operator credential serves the operator plan routes itself. An API-only process has
   * no job runner, so it never opens the settlement credential. */
  const settlementDatabaseUrl = workerEnabled ? givenSettlementUrl : null;
  for (const key of ['SETTLEMENT_DATABASE_URL', 'OPERATOR_DATABASE_URL'] as const) {
    const value = env[key];
    if (value && (value === env['DATABASE_URL'] || value === env['WORKER_DATABASE_URL'])) {
      throw new ConfigError(
        `${key} must be its own credential, not DATABASE_URL or WORKER_DATABASE_URL`,
      );
    }
  }

  return {
    port: boundedInteger(env, 'PORT', 3001, 1, 65535),
    release: releaseLabel(env, 'REKODA_RELEASE', 'unversioned'),
    commit: releaseLabel(env, 'REKODA_COMMIT', 'unknown'),
    databaseUrl: required(env, 'DATABASE_URL'),
    otpPepper: required(env, 'OTP_PEPPER', 32),
    secret: required(env, 'REKODA_API_SECRET', 32),
    operatorSecret: operatorSecret(env, isProduction),
    webUrl: webUrl(env),
    supportEmail: support,
    opsAlertWebhookUrl: opsAlertWebhookUrl(env, isProduction),
    revealOtp,
    /**
     * Both required everywhere, not just in production. A deployment without
     * them cannot store a customer identity or read an inbound message, so
     * "optional in development" would only mean discovering that at the first
     * real message instead of at boot. 64 hex characters = 32 bytes, which is
     * what `openssl rand -hex 32` produces and what AES-256 needs.
     */
    vaultKey: requiredHexKey(env, 'VAULT_KEY'),
    matchKey: requiredHexKey(env, 'MATCH_KEY'),
    corsOrigins: (env['REKODA_CORS_ORIGINS'] ?? 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    // Raised by the integration suite, which legitimately makes a few hundred
    // requests from one address in well under a minute.
    rateLimitMax: positiveInteger(env, 'REKODA_RATE_LIMIT_MAX', 60),
    trustedWeb: trustedWeb(env, isProduction),
    trustedProxies: trustedProxies(env),
    /* Two orders a minute, sustained for an hour, from ONE shop page is a
     * very good day for a small merchant; a flood is something else. */
    /* A BRAKE, so zero is a value: the gate is `recent >= limit`, and 0
     * answers every storefront order `busy` - the incident kill switch this
     * PR's own rule promises the brakes. */
    shopOrdersPerHour: nonNegativeInteger(env, 'REKODA_SHOP_ORDERS_PER_HOUR', 120),
    transferVerifyMinSeconds: nonNegativeInteger(env, 'REKODA_TRANSFER_VERIFY_MIN_SECONDS', 5),
    /**
     * Required in production, optional elsewhere. An empty secret makes
     * `verifyMetaSignature` return false for everything, so a misconfigured
     * deployment rejects webhooks rather than accepting unsigned ones — the
     * safe direction to fail.
     */
    metaAppSecret: isProduction
      ? required(env, 'META_APP_SECRET', 16)
      : (env['META_APP_SECRET'] ?? ''),
    metaVerifyToken: isProduction
      ? required(env, 'META_VERIFY_TOKEN', 16)
      : (env['META_VERIFY_TOKEN'] ?? ''),
    /**
     * No fallback to DATABASE_URL. The obvious convenience —
     * "use the app connection if no worker one is set" — would hand the runner
     * a role with no cross-tenant claim policy, so the queue would appear
     * permanently empty and jobs would pile up silently. Worse, in an
     * environment where DATABASE_URL happens to be the owner, it would hand
     * the runner BYPASSRLS. Absent means absent.
     */
    workerDatabaseUrl: env['WORKER_DATABASE_URL'] ?? null,
    settlementDatabaseUrl,
    /* Empty reads as absent: the production worker service blanks it (docker-compose.prod.yml),
     * because a process that never serves the operator route should not hold the credential. */
    operatorDatabaseUrl: givenOperatorUrl,
    workerEnabled,
    /**
     * Four lanes by default: enough that one slow model call does not stall
     * every document delivery behind it, and comfortably inside the worker
     * connection pool since each in-flight job holds a claim connection and
     * a handler transaction. Raise it with the pool, not instead of it.
     */
    /* The old `Math.max(1, Number(...))` was a floor that could not hold:
     * `Math.max(1, NaN)` is NaN. At most 16 (closeout round G): a worker's application pool is
     * max(10, lanes + 2) (`appPoolSize`), and the estate's worst case must stay inside
     * PostgreSQL's connection limit (docs/runbooks/deploy.md, "Connection budget"). */
    workerConcurrency: numericEnv(
      env,
      'REKODA_WORKER_CONCURRENCY',
      4,
      'a whole number from 1 to 16, written in plain digits',
      (v, raw) => PLAIN_DIGITS.test(raw) && Number.isInteger(v) && v >= 1 && v <= 16,
    ),
    commandRecordSale: commandRolloutFlag(env, 'REKODA_COMMAND_RECORD_SALE'),
    commandIssueInvoice: commandRolloutFlag(env, 'REKODA_COMMAND_ISSUE_INVOICE'),
    commandRecordPayment: commandRolloutFlag(env, 'REKODA_COMMAND_RECORD_PAYMENT'),
    commandConfirmPayment: commandRolloutFlag(env, 'REKODA_COMMAND_CONFIRM_PAYMENT'),
    commandRecordExpense: commandRolloutFlag(env, 'REKODA_COMMAND_RECORD_EXPENSE'),
    commandRecordPurchase: commandRolloutFlag(env, 'REKODA_COMMAND_RECORD_PURCHASE'),
    commandPostJournal: commandRolloutFlag(env, 'REKODA_COMMAND_POST_JOURNAL'),
    commandClosePeriod: commandRolloutFlag(env, 'REKODA_COMMAND_CLOSE_PERIOD'),
    commandOpeningBalances: commandRolloutFlag(env, 'REKODA_COMMAND_OPENING_BALANCES'),
    /**
     * On unless explicitly switched off, like every sibling since Build 9.
     * PlaceOrder finished its rollout first: the storefront and the WABA
     * catalogue both run it in production, and leaving the default at off
     * meant an environment that forgot the variable took orders through a
     * path with no entitlement check and no idempotency key. Absent
     * configuration should mean the safe door, not the legacy one.
     */
    commandPlaceOrder: commandRolloutFlag(env, 'REKODA_COMMAND_PLACE_ORDER'),
    commandRecordOrder: commandRolloutFlag(env, 'REKODA_COMMAND_RECORD_ORDER'),
    commandIngestFinancialTransaction: commandRolloutFlag(
      env,
      'REKODA_COMMAND_INGEST_FINANCIAL_TRANSACTION',
    ),
    commandConfirmReconciliation: commandRolloutFlag(env, 'REKODA_COMMAND_CONFIRM_RECONCILIATION'),
    commandAdjustInventory: commandRolloutFlag(env, 'REKODA_COMMAND_ADJUST_INVENTORY'),
    /**
     * Optional. The deterministic router answers most messages
     * without a model, so a missing key degrades the product rather than
     * breaking it — and a developer running the web app to look at a page
     * should not need an Anthropic account.
     */
    anthropicApiKey: env['ANTHROPIC_API_KEY'] ?? '',
    openaiApiKey: env['OPENAI_API_KEY'] ?? '',
    aiProvider,
    /**
     * The default model follows the provider, because a model id is not
     * portable between them — `claude-haiku-4-5` means nothing to OpenAI.
     * Set `AI_MODEL_DEFAULT` to override. Anthropic has a default; anything
     * else must name its model, because this repository will not guess an id
     * whose price it cannot verify (see DEFAULT_MODEL).
     */
    aiModelDefault: modelDefault(env, aiProvider),
    aiModelClassifier: env['AI_MODEL_CLASSIFIER'] ?? ROLE_DEFAULTS.classifier,
    aiModelVision: env['AI_MODEL_VISION'] ?? ROLE_DEFAULTS.vision,
    aiModelEscalation: env['AI_MODEL_ESCALATION'] ?? ROLE_DEFAULTS.escalation,
    aiModelTranscriber: env['AI_MODEL_TRANSCRIBER'] ?? ROLE_DEFAULTS.transcriber,
    aiModelVisionVerifier: visionVerifier(env, isProduction),
    aiBaseUrl: aiBaseUrl(env, isProduction),
    aiModelPrices: env['AI_MODEL_PRICES'] || null,
    aiTranscriptionPrices: env['AI_TRANSCRIPTION_PRICES'] || null,
    voiceTranscriptionEnabled: flag(env['VOICE_TRANSCRIPTION_ENABLED']),
    whatsappDataErasureEnabled: env['WHATSAPP_DATA_ERASURE_ENABLED'] === '1',
    imageAiEnabled: flag(env['IMAGE_AI_ENABLED']),
    /**
     * Defaults are a ceiling, not a target. At ~₦8 a call (pricing-model.md),
     * 60 per merchant is about ₦480 a day against a subscription, and 5,000
     * platform-wide bounds the worst day this product can have to roughly
     * ₦40,000 — a number that can be absorbed while someone investigates,
     * rather than discovered on an invoice. ₦8 is a planning average, not a
     * per-call bound: these ceilings count calls, and since G-134 a command
     * reading may produce up to 2,048 output tokens (COMMAND_MAX_TOKENS), so
     * the worst day is higher than this arithmetic. Measure output tokens in
     * acceptance before relying on it; changing a quota is a commercial call.
     */
    aiCallsPerBusinessPerDay: nonNegativeInteger(env, 'AI_DAILY_CALLS_PER_BUSINESS', 60),
    aiCallsGlobalPerDay: nonNegativeInteger(env, 'AI_DAILY_CALLS_GLOBAL', 5_000),
    /* 2,000 reads/day platform-wide is roughly ₦16,000 of vision at the
     * planning rate: absorbable while someone investigates. */
    aiDocExtractionsGlobalPerDay: nonNegativeInteger(env, 'AI_DOC_EXTRACTIONS_GLOBAL', 2_000),
    /* 30 minutes a day per business (the largest plan carries 120/month),
     * 10 hours a day platform-wide (~$3.60 at $0.006/min). Generous for
     * every legitimate day; a wall for a scripted one. */
    voiceSecondsPerBusinessPerDay: nonNegativeInteger(
      env,
      'VOICE_SECONDS_PER_BUSINESS_PER_DAY',
      1_800,
    ),
    voiceSecondsGlobalPerDay: nonNegativeInteger(env, 'VOICE_SECONDS_GLOBAL_PER_DAY', 36_000),
    voiceNoteMaxDurationSeconds: voiceWindowSeconds(env),
    aiDualExtractThresholdK: nonNegativeInteger(env, 'AI_DUAL_EXTRACT_THRESHOLD_K', 50_000_000),
    aiDocExtractionsPerBusinessPerDay: nonNegativeInteger(
      env,
      'AI_DOC_EXTRACTIONS_PER_BUSINESS',
      25,
    ),
    planningFxNairaPerUsd: planningFx(env),
    fxMode: fxMode(env, isProduction),
    emailProvider: emailProvider(env, isProduction),
    ...resendSettings(env, emailProvider(env, isProduction)),
    operatorAuth: operatorAuth(env, isProduction),
    paystackSecretKey: platformPaystackKey(env, isProduction),
    paystackBaseUrl: providerBaseUrl(env, 'PAYSTACK_BASE_URL', PAYSTACK_API, isProduction),
    paystackPlatformConfirmed: env['REKODA_PAYSTACK_PLATFORM_CONFIRMED'] === '1',
    stagingTools: stagingToolsFlag(env),
    monoSecretKey: env['MONO_SECRET_KEY'] ?? '',
    monoBaseUrl: providerBaseUrl(env, 'MONO_BASE_URL', MONO_API, isProduction),
    connectionKey: optionalHexKey(env, 'CONNECTION_KEY'),
    metaAccessToken: env['META_ACCESS_TOKEN'] ?? '',
    metaPhoneNumberId: env['META_PHONE_NUMBER_ID'] ?? '',
    metaGraphVersion: env['META_GRAPH_VERSION'] ?? 'v21.0',
    metaTemplates: configuredTemplates(env),
    metaServiceReplyCostMicros: nonNegativeInteger(env, 'META_SERVICE_REPLY_COST_MICROS', 0),
    metaWabaRegisteredInNigeria: env['META_WABA_REGISTERED_IN_NIGERIA'] !== 'false',
    planCatalogueReads: env['REKODA_PLAN_CATALOGUE_READS'] !== '0',
    annualBillingSales: zeroOrOneFlag(env, 'REKODA_ANNUAL_BILLING'),
    customerReminders,
    r2AccountId: r2.accountId,
    r2AccessKeyId: r2.accessKeyId,
    r2SecretAccessKey: r2.secretAccessKey,
    r2Bucket: r2.bucket,
    localStorageRoot: localStorageRoot(env, isProduction),
  };
}

export const CONFIG = Symbol('ApiConfig');
