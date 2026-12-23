# Muse bridge

Chat prompts from this preview can route to Muse instead of the sample
replies: Settings → Muse (toggle + pairing code), persisted in localStorage
(`muse-bridge-enabled`, `muse-bridge-pairing-code`).

The queue API is `bridge-api.js` in this folder, deployed as its own Vercel
project (`muse-bridge`, https://muse-bridge-mkkl.vercel.app) because the
function builder's install step breaks this monorepo's pnpm pin. The preview
proxies `/api/bridge/*` to it via the rewrite in the root `vercel.json`, so
the client stays same-origin. To redeploy the API after editing
`bridge-api.js`, deploy this file as `api/bridge.js` in the muse-bridge
project (with a minimal package.json and the same rewrite).

Storage: private Vercel Blob store `muse-bridge-queue` (fra1), one JSON blob
per message at `bridge/<id>.json`. Auth: client routes need the pairing code
(`x-pairing-code` header, sha256 hash in `MUSE_BRIDGE_PAIRING_HASH` env);
Muse routes need `Authorization: Bearer <token>` (hash in
`MUSE_BRIDGE_TOKEN_HASH`). No secrets in the repo or client bundle.

Endpoints: POST /api/bridge/messages, GET /api/bridge/messages/:id,
GET /api/bridge/pending, POST /api/bridge/messages/:id/reply,
DELETE /api/bridge/messages/:id, GET /api/bridge/health.
Client polls for the reply every 3s for up to 10 minutes.

## Approval notices

Approval-gated actions (git pushes, sends, purchases, ...) still stop on
Muse's runtime approval card in the main chat — this platform only mirrors
them. Convention: before triggering such an action, Muse POSTs an
`approval_needed` notice; after the decision/outcome, Muse POSTs an
`approval_decided` notice with the result. The client (Muse mode on) polls
notices every 5s and shows dismissible cards; notices older than 24h are
ignored client-side. The user may record an approve/deny *intent* on a card
— that is guidance Muse can read back, never a substitute for approving
in Muse.

- `POST /api/bridge/notices` (Muse token) `{kind, title, detail?, related_message_id?}`
  where kind is `approval_needed` | `approval_decided` | `info`,
  title ≤ 200 chars, detail ≤ 2000 chars → `201 {id, created_at}`
- `GET /api/bridge/notices?since=<epoch-ms>` (pairing code or Muse token)
  → `{notices: [{id, kind, title, detail, related_message_id, created_at, intent, intent_at}]}`
  (newest 50 after `since`, oldest first)
- `POST /api/bridge/notices/:id/intent` (pairing code) `{intent: "approve"|"deny"}`
  → `{ok, id, intent}` — guidance only, not an approval
- `DELETE /api/bridge/notices/:id` (Muse token) → `{ok, id}`

Notices are stored one JSON blob each at `notices/<id>.json` in the same
Blob store.
