# Production & hardening notes

Operational notes for deploying Lu Gia Jen. Written in Ch12; the app itself is
feature-complete (Ch1–Ch12).

## Deploy (Vercel)

- Framework preset: Next.js (App Router, Turbopack). Build = `next build`, no special config.
- `@react-pdf/renderer` runs on the **nodejs** runtime via `serverExternalPackages` (already set in
  `next.config.ts`) — the PDF route handlers (`app/api/**/pdf/route.ts`) are `runtime = "nodejs"`.
- `src/proxy.ts` (Next 16's renamed middleware) runs on the nodejs runtime and guards the public
  portal (`/athlete/view/:path*`) with rate-limiting + `noindex` / `no-referrer` headers.

### Required env vars

- `DATABASE_URL` — pooled Neon connection (the 95% single-statement path, `src/lib/db.ts`).
- `DATABASE_URL_UNPOOLED` — direct connection for drizzle-kit `migrate`/`push` (DDL only).
- `BETTER_AUTH_SECRET` + `BETTER_AUTH_URL` — Better Auth.
- `MCP_TOKEN` — static bearer for the Claude Code MCP endpoint (`/api/mcp`, ≥32 chars,
  `openssl rand -base64 32`). Unset = endpoint returns 401. Locally the same value goes in
  `LUGIAJEN_MCP_TOKEN` in your shell (read by `.mcp.json`, which points at localhost). To plan
  against prod, add a user-scoped server once:
  `claude mcp add --scope user --transport http lugiajen-prod https://<prod>/api/mcp --header "Authorization: Bearer <prod token>"`.
  Codex: add `[mcp_servers.lugiajen]` with `url = "https://<prod>/api/mcp"` and
  `bearer_token_env_var = "LUGIAJEN_PROD_MCP_TOKEN"` to `~/.codex/config.toml`, and export that
  variable in your shell. Skills for both tools live in `.agents/skills/`.
- Seed the coach account (`pnpm db:seed`) or create it via the invite/seed flow. There is
  **no public registration**.

### Migrations

- A production build runs `pnpm db:migrate` before `next build` (`buildCommand` in `vercel.json`).
  A failed migration fails the build, and the deployment that is live keeps serving.
- Preview builds skip it: Preview and Production share one `DATABASE_URL`, so a preview build would
  migrate the production database from an unmerged branch.
- The live deployment serves while the new one builds, so a migration must work with the code that
  is already live. Add a column or table first; drop or rename it in a later deploy.
- The migrator only applies a migration whose journal `when` is newer than the last one applied.
  When two branches add a migration, renumber the one that merges second and give it a newer stamp.
- By hand, from this repo: `NEON_LOCAL=false vercel env run -e production -- pnpm db:migrate`.
  Without `NEON_LOCAL=false` the `.env` here sends it to the local Docker database.

## Database backups (Neon)

- Enable Neon **point-in-time restore** (history retention) on the production branch.
- For releases, branch the DB (Neon branching) and run migrations on the branch first, then promote —
  this gives an instant rollback point.
- Take a logical dump (`pg_dump`) before any destructive migration.

## Rate limiting

- The portal limiter (`src/lib/rate-limit.ts`) is **in-memory** (per server instance) behind a
  `RateLimiter` interface — basic abuse protection, not distributed.
- **Production swap:** implement `RateLimiter` with Upstash (`@upstash/ratelimit` + `@upstash/redis`)
  and replace `portalRateLimiter`; no caller changes. Add `UPSTASH_REDIS_REST_URL` / `…_TOKEN`.
- **Follow-up:** the public PDF endpoint (`/api/athlete/view/[token]/pdf`) is heavier than a page hit
  and is **not** currently behind the portal `proxy` matcher (`/athlete/view/:path*` ≠ `/api/...`, and
  the limiter's token extraction assumes the portal path shape). Add a dedicated limiter for it before
  exposing the portal widely.

## Security headers

- Baseline headers are set globally in `next.config.ts` `headers()`: `X-Content-Type-Options:
  nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Strict-Transport-Security` (HSTS — inert over plain HTTP in local dev).
- **CSP follow-up:** a strict `Content-Security-Policy` is intentionally not set yet — it needs nonce
  wiring for Next's inline styles/scripts. Add via `proxy.ts` (per-request nonce) when hardening
  further.

## Offline / competition day

- Approach: **local-state buffering** (no service worker). The competition wizard mirrors its state to
  `localStorage` (`components/competition/wizard-draft.ts`) and rehydrates on reload; each save is
  wrapped in `try/catch` so a network blip shows a retryable error without losing entered data.
- A full PWA (manifest + service worker for offline app-shell) was considered and deferred — the
  buffering approach satisfies "competition entry survives a network blip" with far less surface.

## Known deferrals

- **Pagination.** Athlete / competition / per-athlete feedback + competition lists load all rows.
  Fine at club scale (dozens of athletes, a few events/season); add `limit`/`offset` to the
  `lib/queries/*` helpers if a list grows large.
- **CSP** (above). **Distributed rate-limit** + **public-PDF limiter** (above).
- **Vercel project / first deploy** is a manual step (kept out of the codebase).
