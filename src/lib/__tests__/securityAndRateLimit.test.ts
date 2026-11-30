import { getSecurityHeaders } from '@/lib/securityHeaders';
import { applyRateLimit } from '@/lib/rateLimit';

describe('security headers and KV rate limiting', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it('includes CSP-Report-Only with frame-ancestors none, HSTS, and nosniff', () => {
    const prodHeaders = getSecurityHeaders('production');
    const byKey = new Map(prodHeaders.map((h) => [h.key, h.value]));

    expect(byKey.get('Content-Security-Policy-Report-Only')).toContain("frame-ancestors 'none'");
    expect(byKey.get('Strict-Transport-Security')).toContain('max-age=63072000');
    expect(byKey.get('X-Content-Type-Options')).toBe('nosniff');
    expect(byKey.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(byKey.get('X-Frame-Options')).toBe('DENY');
  });

  it('skips app-layer limiting cleanly when KV env vars are not configured (edge firewall handles it)', async () => {
    const config = { keyPrefix: 'test-route', limit: 3, windowMs: 60_000 };
    const req = { headers: new Headers({ 'x-forwarded-for': '203.0.113.5' }) };
    const headers = new Headers();

    const res = await applyRateLimit(req, config, headers, 1_000);
    expect(res).toBeNull();
    expect(headers.get('X-RateLimit-Limit')).toBeNull();
  });

  it('enforces distributed KV limits and returns 429 with Retry-After when exceeded', async () => {
    process.env.KV_REST_API_URL = 'https://example-kv.upstash.io';
    process.env.KV_REST_API_TOKEN = 'test-token';

    let counter = 0;
    global.fetch = jest.fn(async () => {
      counter += 1;
      return new Response(
        JSON.stringify([{ result: counter }, { result: 1 }]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    const config = { keyPrefix: 'test-route', limit: 3, windowMs: 60_000 };
    const makeReq = (ip: string) => ({
      headers: new Headers({ 'x-forwarded-for': ip }),
    });

    for (let i = 0; i < 3; i += 1) {
      const headers = new Headers();
      const res = await applyRateLimit(makeReq('203.0.113.5'), config, headers, 1_000);
      expect(res).toBeNull();
      expect(headers.get('X-RateLimit-Limit')).toBe('3');
      expect(headers.get('X-RateLimit-Remaining')).toBe(String(2 - i));
    }

    const blockedHeaders = new Headers();
    const blocked = await applyRateLimit(makeReq('203.0.113.5'), config, blockedHeaders, 2_000);
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get('Retry-After')).toBe('58');
  });
});
