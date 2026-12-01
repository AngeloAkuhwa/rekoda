/**
 * Production refuses configuration that would point it at non-production
 * infrastructure, or make client-address trust meaningless (G-72).
 *
 * Each value below is one a development or test setup legitimately uses (a
 * fake provider on 127.0.0.1, a local documents folder, trust-everything),
 * which is exactly how it ends up in a production `.env`: copied across. A
 * production boot with any of them exits naming the variable; the same
 * value outside production keeps working.
 */
import { describe, expect, it } from 'vitest';
import { loadConfig, trustedProxies } from '../config.js';
import { BASE } from './env.fixtures.js';

/** A production environment that boots: the compose file's trust values. */
const PROD = {
  ...BASE,
  NODE_ENV: 'production',
  META_APP_SECRET: 'm'.repeat(40),
  META_VERIFY_TOKEN: 'v'.repeat(40),
  OPERATOR_OIDC_ISSUER: 'https://issuer.example.com',
  OPERATOR_OIDC_AUDIENCE: 'rekoda-ops',
  OPERATOR_OIDC_JWKS_URL: 'https://issuer.example.com/jwks',
  REKODA_TRUSTED_PROXIES: '172.30.10.10',
  REKODA_TRUSTED_WEB: '172.30.10.11',
} as NodeJS.ProcessEnv;

const DEV = { ...BASE, NODE_ENV: 'development' } as NodeJS.ProcessEnv;

it('the canonical production environment boots', () => {
  const config = loadConfig(PROD);
  expect(config.paystackBaseUrl).toBe('https://api.paystack.co');
  expect(config.monoBaseUrl).toBe('https://api.withmono.com');
  expect(config.localStorageRoot).toBe('');
  expect(config.trustedProxies).toEqual(['172.30.10.10']);
});

describe.each([
  ['PAYSTACK_BASE_URL', 'https://api.paystack.co', 'paystackBaseUrl'],
  ['MONO_BASE_URL', 'https://api.withmono.com', 'monoBaseUrl'],
] as const)('%s', (name, canonical, field) => {
  /* Every request carries the secret key, so a different host is a
   * different party holding it. Only the provider's own host is accepted,
   * written exactly; anything else, however it is spelt, is refused. */
  it.each([
    'http://127.0.0.1:4010',
    'http://localhost:4010',
    'https://mock-provider:4010',
    `${canonical.replace('https:', 'http:')}`,
    `${canonical}/`,
    `${canonical}.evil.example`,
    `${canonical}@evil.example`,
    `https://evil.example#${canonical.slice(8)}`,
    `${canonical.toUpperCase()}`,
    `${canonical}:443`,
    `${canonical}/v2`,
  ])(`production refuses ${name}=%s`, (value) => {
    expect(() => loadConfig({ ...PROD, [name]: value })).toThrow(
      new RegExp(
        `${name} must be blank or exactly ${canonical.replace(/\./g, '\\.')} in production`,
      ),
    );
  });

  it('production accepts it unset, blank, or exactly the provider', () => {
    expect(loadConfig(PROD)[field]).toBe(canonical);
    expect(loadConfig({ ...PROD, [name]: '' })[field]).toBe(canonical);
    expect(loadConfig({ ...PROD, [name]: canonical })[field]).toBe(canonical);
  });

  it('development and test keep their fake provider', () => {
    expect(loadConfig({ ...DEV, [name]: 'http://127.0.0.1:4010' })[field]).toBe(
      'http://127.0.0.1:4010',
    );
    expect(loadConfig({ ...BASE, NODE_ENV: 'test', [name]: 'http://127.0.0.1:4010' })[field]).toBe(
      'http://127.0.0.1:4010',
    );
    expect(loadConfig({ ...DEV, [name]: '' })[field]).toBe(canonical);
  });
});

describe('REKODA_LOCAL_STORAGE', () => {
  it.each(['/tmp/rekoda', '.', 'C:\\rekoda'])('production refuses %s', (value) => {
    expect(() => loadConfig({ ...PROD, REKODA_LOCAL_STORAGE: value })).toThrow(
      /REKODA_LOCAL_STORAGE must not be set in production/,
    );
  });

  it('production accepts it blank, as the template leaves it', () => {
    expect(loadConfig({ ...PROD, REKODA_LOCAL_STORAGE: '' }).localStorageRoot).toBe('');
  });

  it('development keeps its local folder', () => {
    expect(loadConfig({ ...DEV, REKODA_LOCAL_STORAGE: '/tmp/rekoda' }).localStorageRoot).toBe(
      '/tmp/rekoda',
    );
  });
});

/**
 * Endpoints production may legitimately choose (an OpenAI-compatible host
 * under a data processing agreement; the operators' identity provider) must
 * still be on the public internet over TLS. The URL is read the way fetch
 * reads it, so alternate spellings of a local address are the address.
 */
const LOCAL_ENDPOINTS = [
  ['plain http', 'http://api.groq.com/openai/v1'],
  ['localhost', 'https://localhost:8000/v1'],
  ['localhost with a trailing dot, in capitals', 'https://LOCALHOST./v1'],
  ['a .localhost name', 'https://llm.localhost/v1'],
  ['percent-encoded localhost', 'https://%6c%6fcalhost/v1'],
  ['loopback', 'https://127.0.0.1/v1'],
  ['loopback in hex', 'https://0x7f.1/v1'],
  ['loopback as an integer', 'https://2130706433/v1'],
  ['loopback, short form', 'https://127.1/v1'],
  ['the unspecified address', 'https://0/v1'],
  ['IPv6 loopback', 'https://[::1]/v1'],
  ['IPv4-mapped loopback', 'https://[::ffff:127.0.0.1]/v1'],
  ['a private address', 'https://10.0.0.5/v1'],
  ['a private address, 192.168', 'https://192.168.1.10/v1'],
  ['carrier-grade NAT', 'https://100.64.0.1/v1'],
  ['the cloud metadata address', 'https://169.254.169.254/latest'],
  ['IPv6 unique local', 'https://[fd00::1]/v1'],
  ['IPv6 link local', 'https://[fe80::1]/v1'],
  ['a documentation address', 'https://203.0.113.5/v1'],
  ['a container name', 'https://ollama:11434/v1'],
  ['a .internal name', 'https://llm.internal/v1'],
  ["Docker's host name", 'https://host.docker.internal/v1'],
  ['a .local name', 'https://llm.local/v1'],
  ['a .lan name', 'https://llm.lan/v1'],
  ['a .home.arpa name', 'https://llm.home.arpa/v1'],
  ['a .invalid name', 'https://model.example.invalid/v1'],
  ['a .test name', 'https://issuer.test/v1'],
  ['a .example name', 'https://service.example/v1'],
  ['a .onion name', 'https://model.onion/v1'],
  ['an .alt name', 'https://model.alt/v1'],
  ['credentials in the URL', 'https://user:pw@api.groq.com/openai/v1'],
  ['not a URL', 'api.groq.com/openai/v1'],
] as const;

describe('AI_BASE_URL', () => {
  it.each(LOCAL_ENDPOINTS)('production refuses %s', (_label, value) => {
    expect(() => loadConfig({ ...PROD, AI_BASE_URL: value })).toThrow(/AI_BASE_URL/);
  });

  /* A public host passes the local-host check, but until OD-59 lands production names only
   * Anthropic's own (owner disposition of PR #437, OWN-103(6); `ai-provider.test.ts`). */
  it('production refuses a public https host that is not Anthropic', () => {
    for (const url of ['https://api.groq.com/openai/v1', 'https://8.8.8.8/v1']) {
      expect(() => loadConfig({ ...PROD, AI_BASE_URL: url })).toThrow(
        /AI_BASE_URL must be blank or exactly https:\/\/api\.anthropic\.com outside explicit development or test/,
      );
    }
    expect(loadConfig({ ...PROD, AI_BASE_URL: 'https://api.anthropic.com' }).aiBaseUrl).toBe(
      'https://api.anthropic.com',
    );
  });

  it('development keeps a local model server', () => {
    expect(loadConfig({ ...DEV, AI_BASE_URL: 'http://127.0.0.1:8000/v1' }).aiBaseUrl).toBe(
      'http://127.0.0.1:8000/v1',
    );
  });
});

describe.each(['OPERATOR_OIDC_ISSUER', 'OPERATOR_OIDC_JWKS_URL'])('%s', (name) => {
  /* A local issuer would let whoever runs it sign operator tokens. */
  it.each(LOCAL_ENDPOINTS.filter(([label]) => label !== 'plain http'))(
    'production refuses %s',
    (_label, value) => {
      expect(() => loadConfig({ ...PROD, [name]: value })).toThrow(new RegExp(name));
    },
  );

  it('development keeps a local identity provider', () => {
    expect(
      loadConfig({
        ...DEV,
        OPERATOR_OIDC_ISSUER: 'https://localhost:8443/realms/rekoda',
        OPERATOR_OIDC_AUDIENCE: 'rekoda-ops',
        OPERATOR_OIDC_JWKS_URL: 'https://localhost:8443/realms/rekoda/certs',
      }).operatorAuth?.issuer,
    ).toBe('https://localhost:8443/realms/rekoda');
  });
});

describe('R2_ACCOUNT_ID', () => {
  /* It becomes the storage host (`https://<id>.r2.cloudflarestorage.com`),
   * so anything but an account id moves every document somewhere else. */
  it.each(['evil.example#', 'x@evil.example/', 'evil.example/', 'abc', 'a'.repeat(33)])(
    'refuses %s',
    (value) => {
      expect(() => loadConfig({ ...PROD, R2_ACCOUNT_ID: value })).toThrow(/R2_ACCOUNT_ID/);
      expect(() => loadConfig({ ...DEV, R2_ACCOUNT_ID: value })).toThrow(/R2_ACCOUNT_ID/);
    },
  );

  it('accepts a Cloudflare account id, or nothing', () => {
    expect(loadConfig({ ...PROD, ...R2_FULL }).r2AccountId).toBe(R2_FULL['R2_ACCOUNT_ID']);
    expect(loadConfig({ ...PROD, R2_ACCOUNT_ID: '' }).r2AccountId).toBe('');
  });
});

/**
 * G-40. A half-set R2 configuration used to boot, then fail at the first
 * document: no key and no bucket looks the same as "no storage wanted" to the
 * module's `if (account && key && secret)` test, so a typo in one variable
 * silently turned storage off (or pointed it at an empty bucket). Boot is the
 * place to say which variable is missing.
 */
const R2_FULL = {
  R2_ACCOUNT_ID: '0123456789abcdef0123456789abcdef',
  R2_ACCESS_KEY_ID: 'AKIAEXAMPLE',
  R2_SECRET_ACCESS_KEY: 'secret-example',
  R2_BUCKET: 'rekoda-documents',
} as NodeJS.ProcessEnv;

describe('a partial R2 configuration', () => {
  it.each(['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'])(
    'refuses to boot without %s, naming it',
    (missing) => {
      const env = { ...PROD, ...R2_FULL, [missing]: '' } as NodeJS.ProcessEnv;
      const message = `R2 is partly configured: ${missing} is not set.`;
      expect(() => loadConfig(env)).toThrow(message);
      expect(() => loadConfig({ ...DEV, ...R2_FULL, [missing]: '' })).toThrow(message);
    },
  );

  it('names every missing variable at once', () => {
    expect(() => loadConfig({ ...PROD, R2_ACCESS_KEY_ID: 'AKIAEXAMPLE' })).toThrow(
      'R2 is partly configured: R2_ACCOUNT_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET are not set.',
    );
  });

  it('boots with all four, or with none of the three credentials', () => {
    expect(loadConfig({ ...PROD, ...R2_FULL }).r2Bucket).toBe('rekoda-documents');
    expect(loadConfig(PROD).r2AccountId).toBe('');
    /* A bucket name on its own is the .env.example default, not an intent. */
    expect(() => loadConfig({ ...PROD, R2_BUCKET: 'rekoda-documents' })).not.toThrow();
  });
});

describe('REKODA_TRUSTED_PROXIES', () => {
  it('is required in production', () => {
    const { REKODA_TRUSTED_PROXIES: _dropped, ...unset } = PROD;
    expect(() => loadConfig(unset)).toThrow(/REKODA_TRUSTED_PROXIES is required in production/);
  });

  it('trusts every proxy outside production when unset, as before', () => {
    expect(trustedProxies(DEV)).toBe(true);
  });

  /* A value of bare separators passed the old "is it set" check and trusted
   * no proxy at all, so every direct caller was keyed on Caddy's address. */
  it.each([',', ' , ', ',,'])('refuses %j everywhere: set, but naming nothing', (value) => {
    expect(() => trustedProxies({ ...PROD, REKODA_TRUSTED_PROXIES: value })).toThrow(
      /REKODA_TRUSTED_PROXIES is set but names no/,
    );
    expect(() => trustedProxies({ ...DEV, REKODA_TRUSTED_PROXIES: value })).toThrow(
      /REKODA_TRUSTED_PROXIES is set but names no/,
    );
  });

  it.each(['172.30.10', '0xac.30.10.10', 'caddy', '10.0.0.0/255.0.0.0', '10.0.0.0/33'])(
    'refuses %s, which is not a plain address, CIDR or known range name',
    (value) => {
      expect(() => trustedProxies({ ...DEV, REKODA_TRUSTED_PROXIES: value })).toThrow(
        /REKODA_TRUSTED_PROXIES has an entry/,
      );
    },
  );

  it.each([
    '0.0.0.0/0',
    '::/0',
    '::ffff:0:0/96',
    '0.0.0.0/1',
    '128.0.0.0/2',
    '2000::/3',
    '172.30.10.10, 0.0.0.0/0',
    '::/16',
    '::/80',
    '::/64',
    /* No entry too wide on its own, the union still the whole internet
     * (G-74's aggregate rule, which this list shares). */
    '1.0.0.0/9, 20.0.0.0/9, 40.0.0.0/9',
  ])('production refuses %s, which trusts effectively the whole internet', (value) => {
    expect(() => trustedProxies({ ...PROD, REKODA_TRUSTED_PROXIES: value })).toThrow(
      /REKODA_TRUSTED_PROXIES trusts .* effectively the whole internet/,
    );
  });

  it.each([
    '172.30.10.10',
    '10.0.0.0/8',
    '104.16.0.0/13',
    '2a06:98c0::/29',
    'fc00::/7',
    '::ffff:172.30.10.0/120',
    'loopback, uniquelocal',
  ])('production accepts %s', (value) => {
    expect(trustedProxies({ ...PROD, REKODA_TRUSTED_PROXIES: value })).toEqual(
      value.split(',').map((part) => part.trim()),
    );
  });

  /* Development's own trust-all is the unset path above, which answers
   * `true`. This only says the universal-range rule is a production rule;
   * Fastify itself refuses `0.0.0.0/0` as a range when it compiles one. */
  it('does not apply the universal-range rule outside production', () => {
    expect(trustedProxies({ ...DEV, REKODA_TRUSTED_PROXIES: '0.0.0.0/0' })).toEqual(['0.0.0.0/0']);
  });

  /* A name that is not a range name, but is a property of every object. */
  it.each(['constructor', '__proto__', 'toString'])('refuses %s, naming the variable', (value) => {
    expect(() => trustedProxies({ ...DEV, REKODA_TRUSTED_PROXIES: value })).toThrow(
      /REKODA_TRUSTED_PROXIES has an entry/,
    );
  });
});

describe('REKODA_TRUSTED_WEB', () => {
  it.each(['0.0.0.0/0', '::/0', '::ffff:0:0/96', '0.0.0.0/1', '2000::/3', '172.30.10.11,::/0'])(
    'production refuses %s, which trusts effectively the whole internet',
    (value) => {
      expect(() => loadConfig({ ...PROD, REKODA_TRUSTED_WEB: value })).toThrow(
        /REKODA_TRUSTED_WEB trusts .* effectively the whole internet/,
      );
    },
  );

  it.each(['172.30.10.11', '172.30.10.0/24', '10.0.0.0/8', 'fd00::/8', '::ffff:172.30.10.11'])(
    'production accepts %s',
    (value) => {
      expect(loadConfig({ ...PROD, REKODA_TRUSTED_WEB: value }).trustedWeb.length).toBeGreaterThan(
        0,
      );
    },
  );

  it('development may trust everything', () => {
    expect(loadConfig({ ...DEV, REKODA_TRUSTED_WEB: '0.0.0.0/0' }).trustedWeb).toHaveLength(1);
  });
});

describe('REKODA_EMAIL_PROVIDER (OWN-51)', () => {
  it('defaults to none and accepts mock outside production', () => {
    expect(loadConfig(BASE).emailProvider).toBe('none');
    expect(loadConfig({ ...BASE, REKODA_EMAIL_PROVIDER: 'mock' }).emailProvider).toBe('mock');
  });

  it('refuses mock in production, where mail would vanish into memory', () => {
    expect(() => loadConfig({ ...PROD, REKODA_EMAIL_PROVIDER: 'mock' })).toThrow(
      /REKODA_EMAIL_PROVIDER/,
    );
    expect(loadConfig({ ...PROD, REKODA_EMAIL_PROVIDER: '' }).emailProvider).toBe('none');
  });

  it('resend needs a key and one verified from-address, in production too', () => {
    const ok = {
      REKODA_EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_key',
      REKODA_EMAIL_FROM: 'Rekoda <billing@example.com>',
      RESEND_WEBHOOK_SECRET: ' whsec_abc ',
    };
    const config = loadConfig({ ...PROD, ...ok });
    expect(config.emailProvider).toBe('resend');
    expect(config.resendApiKey).toBe('re_test_key');
    expect(config.emailFrom).toBe('Rekoda <billing@example.com>');
    expect(config.resendWebhookSecret).toBe('whsec_abc');
    expect(() => loadConfig({ ...PROD, ...ok, RESEND_WEBHOOK_SECRET: '' })).toThrow(
      /RESEND_WEBHOOK_SECRET/,
    );
    expect(loadConfig({ ...BASE, ...ok, REKODA_EMAIL_FROM: 'billing@example.com' }).emailFrom).toBe(
      'billing@example.com',
    );

    for (const from of [
      'first.last@example.co.uk',
      'Rekoda Billing <first.last+tag@sub.example.com>',
      "o'neil_x@example-shop.ng",
    ]) {
      expect(loadConfig({ ...BASE, ...ok, REKODA_EMAIL_FROM: from }).emailFrom).toBe(from);
    }

    expect(() => loadConfig({ ...BASE, ...ok, RESEND_API_KEY: '' })).toThrow(/RESEND_API_KEY/);
    for (const from of [
      '',
      'not-an-address',
      'a@b.c, d@e.f',
      'Rekoda <billing@example.com',
      'billing@example.com>',
      'billing@example..com',
      'billing@example.com.',
      'billing@-example.com',
      'billing..team@example.com',
      '.billing@example.com',
      'billing.@example.com',
      'Billing\u0007 <billing@example.com>',
      'Billing\t<billing@example.com>',
      'Billing\u007f <billing@example.com>',
      'Billing\u2028 <billing@example.com>',
      'a@example.com\r\nBcc: x@y.z',
    ]) {
      expect(() => loadConfig({ ...BASE, ...ok, REKODA_EMAIL_FROM: from })).toThrow(
        /REKODA_EMAIL_FROM/,
      );
    }
  });

  it('keeps the Resend settings empty for any other provider', () => {
    const config = loadConfig({ ...BASE, RESEND_API_KEY: 'ignored', REKODA_EMAIL_FROM: 'a@b.co' });
    expect(config.resendApiKey).toBe('');
    expect(config.emailFrom).toBe('');
  });

  it('refuses a value it does not know', () => {
    expect(() => loadConfig({ ...BASE, REKODA_EMAIL_PROVIDER: 'smtp' })).toThrow(
      /REKODA_EMAIL_PROVIDER/,
    );
  });
});

/* Owner decision (15 Nov 2026): production fails fast if the platform Paystack key is missing. The
 * API opens Rekoda's own charges and verifies Paystack's webhook signatures with it, and the worker
 * loads the same configuration; with no key, checkout and every webhook would be refused at run time
 * while the process reported healthy. Built at run time so no key-shaped literal sits in the tree. */
describe('PAYSTACK_SECRET_KEY in production', () => {
  const key = (...parts: string[]) => parts.join('_');
  it.each([
    ['missing', undefined],
    ['blank', ''],
    ['spaces', '   '],
    ['a public key', key('pk', 'live', 'placeholder')],
    ['an unrecognised prefix', key('sk', 'livex', 'placeholder')],
  ])('refuses to boot when it is %s, naming the variable and never the value', (_label, value) => {
    const env = { ...PROD, PAYSTACK_SECRET_KEY: value } as NodeJS.ProcessEnv;
    if (value === undefined) delete env['PAYSTACK_SECRET_KEY'];
    let message = '';
    try {
      loadConfig(env);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/PAYSTACK_SECRET_KEY/);
    if (value && value.trim()) expect(message).not.toContain(value);
  });

  it('boots with a TEST or a LIVE key, and outside production with none', () => {
    for (const value of [key('sk', 'test', 'placeholder'), key('sk', 'live', 'placeholder')]) {
      expect(loadConfig({ ...PROD, PAYSTACK_SECRET_KEY: value }).paystackSecretKey).toBe(value);
    }
    const dev = { ...DEV } as NodeJS.ProcessEnv;
    delete dev['PAYSTACK_SECRET_KEY'];
    expect(loadConfig(dev).paystackSecretKey).toBe('');
  });
});

/* OD-71 Option A (OWN-104(2)): a production deployment carries WhatsApp erasure off unless the
 * owner sets the flag to exactly 1. */
describe('WHATSAPP_DATA_ERASURE_ENABLED', () => {
  it('production boots with WhatsApp erasure off when the flag is unset or blank', () => {
    expect(loadConfig(PROD).whatsappDataErasureEnabled).toBe(false);
    expect(
      loadConfig({ ...PROD, WHATSAPP_DATA_ERASURE_ENABLED: '' }).whatsappDataErasureEnabled,
    ).toBe(false);
  });

  it('production turns it on only for exactly 1', () => {
    expect(
      loadConfig({ ...PROD, WHATSAPP_DATA_ERASURE_ENABLED: '1' }).whatsappDataErasureEnabled,
    ).toBe(true);
  });
});
