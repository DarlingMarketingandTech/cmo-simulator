# Vercel Rate Limiting

On Vercel serverless functions, an in-memory `Map` does not share state across cold starts or concurrent function instances. Public and mutation endpoints are protected using two layers:

## 1. Vercel Firewall Rate Limiting (Primary Edge Layer)

Configure the following rules in **Vercel Dashboard → Project → Firewall → Rules**:

| Route | Method | Window | Limit per IP | Action |
| --- | --- | --- | --- | --- |
| `/api/leaderboard` | `GET` | 60s | 60 requests | Rate Limit (`429`) |
| `/api/scorecards/*` | `GET` | 60s | 60 requests | Rate Limit (`429`) |
| `/api/simulations/share` | `GET` | 60s | 30 requests | Rate Limit (`429`) |
| `/api/simulations/share` | `POST`, `DELETE` | 60s | 15 requests | Rate Limit (`429`) |

## 2. Optional Distributed KV Limiter (Application Layer)

`src/lib/rateLimit.ts` also supports distributed fixed-window counting via Vercel KV / Upstash Redis REST (`INCR` + `PEXPIRE`). To enable application-level `429` + `Retry-After` + `X-RateLimit-*` headers in addition to Vercel Firewall rules, set either pair in Vercel Project Environment Variables:

- `KV_REST_API_URL` and `KV_REST_API_TOKEN`
- or `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`

When neither pair is set, `applyRateLimit` becomes a deliberate no-op rather than falling back to a single-instance in-memory counter.
