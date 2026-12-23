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
