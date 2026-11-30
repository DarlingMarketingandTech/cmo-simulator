import { NextResponse, type NextRequest } from "next/server";

export type RateLimitConfig = {
  keyPrefix: string;
  limit: number;
  windowMs: number;
};

export type RateLimitDecision = {
  allowed: boolean;
  enforced: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
};

type KvCredentials = {
  url: string;
  token: string;
};

function getKvCredentials(): KvCredentials | null {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)?.trim();
  const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN)?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

export function getClientIp(request: Pick<NextRequest, "headers">): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "anonymous";
}

export async function checkRateLimit(
  identifier: string,
  config: RateLimitConfig,
  now = Date.now(),
): Promise<RateLimitDecision> {
  const kv = getKvCredentials();
  if (!kv) {
    // Edge rate limiting on Vercel is handled via Vercel Firewall WAF rules
    // (see docs/VERCEL_RATE_LIMITING.md) when no distributed KV store is bound.
    return {
      allowed: true,
      enforced: false,
      limit: config.limit,
      remaining: config.limit,
      resetAt: now + config.windowMs,
      retryAfterSeconds: Math.ceil(config.windowMs / 1000),
    };
  }

  const windowBucket = Math.floor(now / config.windowMs);
  const windowResetAt = (windowBucket + 1) * config.windowMs;
  const key = `ratelimit:${config.keyPrefix}:${identifier}:${windowBucket}`;
  const ttlMs = Math.max(1000, windowResetAt - now);

  const response = await fetch(`${kv.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${kv.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", key],
      ["PEXPIRE", key, ttlMs, "NX"],
    ]),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`KV rate limit pipeline failed with status ${response.status}`);
  }

  const pipeline = (await response.json()) as Array<{ result?: number | string }>;
  const count = Number(pipeline?.[0]?.result ?? 1);
  const remaining = Math.max(0, config.limit - count);
  const retryAfterSeconds = Math.max(1, Math.ceil((windowResetAt - now) / 1000));

  return {
    allowed: count <= config.limit,
    enforced: true,
    limit: config.limit,
    remaining,
    resetAt: windowResetAt,
    retryAfterSeconds,
  };
}

export async function applyRateLimit(
  request: Pick<NextRequest, "headers">,
  config: RateLimitConfig,
  headers: Headers,
  now = Date.now(),
): Promise<NextResponse | null> {
  const ip = getClientIp(request);

  let decision: RateLimitDecision;
  try {
    decision = await checkRateLimit(ip, config, now);
  } catch {
    // Fail open if KV is transiently unreachable so Vercel Firewall remains the backstop.
    return null;
  }

  if (!decision.enforced) {
    return null;
  }

  headers.set("X-RateLimit-Limit", String(decision.limit));
  headers.set("X-RateLimit-Remaining", String(decision.remaining));
  headers.set("X-RateLimit-Reset", String(Math.ceil(decision.resetAt / 1000)));

  if (!decision.allowed) {
    headers.set("Retry-After", String(decision.retryAfterSeconds));
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429, headers },
    );
  }

  return null;
}
