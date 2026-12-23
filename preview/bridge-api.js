// Muse bridge — durable message queue between this preview client and Muse.
//
// The preview is world-readable, so every route is authenticated:
//   client routes  require the pairing code (header `x-pairing-code`),
//                  validated against MUSE_BRIDGE_PAIRING_HASH (sha256 hex).
//   Muse routes    require `Authorization: Bearer <token>`, validated
//                  against MUSE_BRIDGE_TOKEN_HASH (sha256 hex).
// Secrets themselves never live in the repo or the client bundle.
//
// Storage: one private Vercel Blob per message at bridge/<id>.json
// (store: muse-bridge, fra1). No dependencies — Blob REST API via fetch.
//
// Routes (rewritten from /api/bridge/*, see vercel.json):
//   GET    /api/bridge/health                 -> { ok, configured }
//   POST   /api/bridge/messages               { text, session_id? } -> { id, status }
//   GET    /api/bridge/messages/:id           -> { id, status, reply, created_at, answered_at }
//   GET    /api/bridge/pending                -> { messages: [{ id, text, session_id, created_at, status }] }
//   POST   /api/bridge/messages/:id/reply     { reply } -> { ok, id, status }
//   DELETE /api/bridge/messages/:id           -> { ok, id }   (Muse token only)
//   POST   /api/bridge/notices                { kind, title, detail?, related_message_id? } -> { id, created_at } (Muse token)
//   GET    /api/bridge/notices?since=<ms>     -> { notices: [...] }  (pairing code or Muse token)
//   POST   /api/bridge/notices/:id/intent     { intent: "approve"|"deny" } -> { ok, id, intent } (pairing code; guidance only)
//   DELETE /api/bridge/notices/:id            -> { ok, id }   (Muse token only)

const crypto = require('node:crypto')

const BLOB_API = 'https://blob.vercel-storage.com'
const MAX_TEXT = 8000
const MAX_REPLY = 20000
const MAX_NOTICE_TITLE = 200
const MAX_NOTICE_DETAIL = 2000
const NOTICE_KINDS = ['approval_needed', 'approval_decided', 'info']

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex')
}

function secretMatches(presented, expectedHash) {
  if (!presented || !expectedHash) return false
  const a = Buffer.from(sha256(presented))
  const b = Buffer.from(String(expectedHash).toLowerCase())
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

function blobHeaders(extra) {
  return {
    authorization: `Bearer ${process.env.BLOB_READ_WRITE_TOKEN}`,
    'x-api-version': '12',
    ...(extra || {})
  }
}

async function blobPut(pathname, data) {
  const res = await fetch(`${BLOB_API}/?pathname=${encodeURIComponent(pathname)}`, {
    method: 'PUT',
    headers: blobHeaders({
      'x-vercel-blob-access': 'private',
      'x-add-random-suffix': '0',
      'x-allow-overwrite': '1',
      'x-content-type': 'application/json',
      'x-cache-control-max-age': '0'
    }),
    body: JSON.stringify(data)
  })
  if (!res.ok) throw new Error(`blob put ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return res.json()
}

async function blobList(prefix) {
  const res = await fetch(`${BLOB_API}/?prefix=${encodeURIComponent(prefix)}&limit=100`, {
    headers: blobHeaders()
  })
  if (!res.ok) throw new Error(`blob list ${res.status}: ${(await res.text()).slice(0, 300)}`)
  const data = await res.json()
  return data.blobs || []
}

async function blobGetJson(url) {
  const res = await fetch(url, { headers: blobHeaders() })
  if (!res.ok) return null
  try {
    return await res.json()
  } catch {
    return null
  }
}

async function blobDelete(urls) {
  const res = await fetch(`${BLOB_API}/delete`, {
    method: 'POST',
    headers: blobHeaders({ 'content-type': 'application/json' }),
    body: JSON.stringify({ urls })
  })
  if (!res.ok) throw new Error(`blob delete ${res.status}: ${(await res.text()).slice(0, 300)}`)
}

async function findBlob(prefix, id) {
  const blobs = await blobList(`${prefix}/${id}.json`)
  const blob = blobs.find(b => b.pathname === `${prefix}/${id}.json`)
  if (!blob) return null
  const data = await blobGetJson(blob.url)
  return data ? { blob, data } : null
}
const findMessage = id => findBlob('bridge', id)
const findNotice = id => findBlob('notices', id)

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 128 * 1024) throw new Error('body too large')
    chunks.push(chunk)
  }
  if (!chunks.length) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return {}
  }
}

module.exports = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost')
    // Path arrives either rewritten (?path=messages/<id>) or direct.
    const rawPath = url.searchParams.get('path') || url.pathname.replace(/^\/api\/bridge\/?/, '')
    const parts = rawPath.split('/').filter(Boolean)
    const method = req.method

    const configured = Boolean(
      process.env.BLOB_READ_WRITE_TOKEN &&
        process.env.MUSE_BRIDGE_PAIRING_HASH &&
        process.env.MUSE_BRIDGE_TOKEN_HASH
    )

    if (parts[0] === 'health' && method === 'GET') {
      return send(res, 200, { ok: true, configured })
    }
    if (!configured) return send(res, 503, { error: 'bridge not configured' })

    const pairingOk = secretMatches(req.headers['x-pairing-code'], process.env.MUSE_BRIDGE_PAIRING_HASH)
    const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    const museOk = secretMatches(bearer, process.env.MUSE_BRIDGE_TOKEN_HASH)

    // Muse side: list pending (unanswered) messages, oldest first.
    if (parts[0] === 'pending' && method === 'GET') {
      if (!museOk) return send(res, 401, { error: 'unauthorized' })
      const blobs = await blobList('bridge/')
      const messages = []
      for (const blob of blobs) {
        const data = await blobGetJson(blob.url)
        if (data && data.status === 'pending') {
          messages.push({
            id: data.id,
            text: data.text,
            session_id: data.session_id || null,
            created_at: data.created_at,
            status: data.status
          })
        }
      }
      messages.sort((a, b) => a.created_at - b.created_at)
      return send(res, 200, { messages })
    }


    // Notices: approval/info events Muse mirrors to the client platform.
    // The platform is a notification surface only — the real approval card
    // lives in Muse; an intent recorded here is guidance, not approval.
    if (parts[0] === 'notices' && parts.length === 1 && method === 'POST') {
      if (!museOk) return send(res, 401, { error: 'unauthorized' })
      const body = await readBody(req)
      const kind = String(body.kind || '')
      if (!NOTICE_KINDS.includes(kind)) return send(res, 400, { error: 'kind must be one of ' + NOTICE_KINDS.join(', ') })
      const title = String(body.title || '').trim()
      if (!title) return send(res, 400, { error: 'title required' })
      if (title.length > MAX_NOTICE_TITLE) return send(res, 413, { error: `title over ${MAX_NOTICE_TITLE} chars` })
      const detail = String(body.detail || '').trim()
      if (detail.length > MAX_NOTICE_DETAIL) return send(res, 413, { error: `detail over ${MAX_NOTICE_DETAIL} chars` })
      const id = crypto.randomUUID()
      const data = {
        id, kind, title, detail: detail || null,
        related_message_id: body.related_message_id ? String(body.related_message_id).slice(0, 128) : null,
        created_at: Date.now(), intent: null, intent_at: null
      }
      await blobPut(`notices/${id}.json`, data)
      return send(res, 201, { id, created_at: data.created_at })
    }

    if (parts[0] === 'notices' && parts.length === 1 && method === 'GET') {
      if (!pairingOk && !museOk) return send(res, 401, { error: 'unauthorized' })
      const since = Number(url.searchParams.get('since') || 0) || 0
      const blobs = await blobList('notices/')
      const notices = []
      for (const blob of blobs) {
        const data = await blobGetJson(blob.url)
        if (data && data.created_at > since) notices.push(data)
      }
      notices.sort((a, b) => a.created_at - b.created_at)
      return send(res, 200, { notices: notices.slice(-50) })
    }

    if (parts[0] === 'notices' && parts.length >= 2) {
      const id = parts[1]
      if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: 'bad id' })
      if (parts.length === 3 && parts[2] === 'intent' && method === 'POST') {
        if (!pairingOk) return send(res, 401, { error: 'invalid pairing code' })
        const body = await readBody(req)
        const intent = String(body.intent || '')
        if (!['approve', 'deny'].includes(intent)) return send(res, 400, { error: 'intent must be approve or deny' })
        const found = await findNotice(id)
        if (!found) return send(res, 404, { error: 'not found' })
        const data = { ...found.data, intent, intent_at: Date.now() }
        await blobPut(`notices/${id}.json`, data)
        return send(res, 200, { ok: true, id, intent })
      }
      if (parts.length === 2 && method === 'DELETE') {
        if (!museOk) return send(res, 401, { error: 'unauthorized' })
        const found = await findNotice(id)
        if (found) await blobDelete([found.blob.url])
        return send(res, 200, { ok: true, id })
      }
    }

    // Client side: submit a message.
    if (parts[0] === 'messages' && parts.length === 1 && method === 'POST') {
      if (!pairingOk) return send(res, 401, { error: 'invalid pairing code' })
      const body = await readBody(req)
      const text = String(body.text || '').trim()
      if (!text) return send(res, 400, { error: 'text required' })
      if (text.length > MAX_TEXT) return send(res, 413, { error: `text over ${MAX_TEXT} chars` })
      const id = crypto.randomUUID()
      const data = {
        id,
        text,
        session_id: body.session_id ? String(body.session_id).slice(0, 128) : null,
        created_at: Date.now(),
        status: 'pending',
        reply: null,
        answered_at: null
      }
      await blobPut(`bridge/${id}.json`, data)
      return send(res, 201, { id, status: 'pending' })
    }

    // Client side: poll one message. Muse side: reply / delete.
    if (parts[0] === 'messages' && parts.length >= 2) {
      const id = parts[1]
      if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: 'bad id' })

      if (parts.length === 2 && method === 'GET') {
        if (!pairingOk && !museOk) return send(res, 401, { error: 'unauthorized' })
        const found = await findMessage(id)
        if (!found) return send(res, 404, { error: 'not found' })
        const d = found.data
        return send(res, 200, {
          id: d.id,
          status: d.status,
          reply: d.reply,
          created_at: d.created_at,
          answered_at: d.answered_at
        })
      }

      if (parts.length === 3 && parts[2] === 'reply' && method === 'POST') {
        if (!museOk) return send(res, 401, { error: 'unauthorized' })
        const body = await readBody(req)
        const reply = String(body.reply || '').trim()
        if (!reply) return send(res, 400, { error: 'reply required' })
        if (reply.length > MAX_REPLY) return send(res, 413, { error: `reply over ${MAX_REPLY} chars` })
        const found = await findMessage(id)
        if (!found) return send(res, 404, { error: 'not found' })
        const data = { ...found.data, status: 'answered', reply, answered_at: Date.now() }
        await blobPut(`bridge/${id}.json`, data)
        return send(res, 200, { ok: true, id, status: 'answered' })
      }

      if (parts.length === 2 && method === 'DELETE') {
        if (!museOk) return send(res, 401, { error: 'unauthorized' })
        const found = await findMessage(id)
        if (found) await blobDelete([found.blob.url])
        return send(res, 200, { ok: true, id })
      }
    }

    return send(res, 404, { error: 'unknown bridge route' })
  } catch (err) {
    return send(res, 500, { error: String((err && err.message) || err).slice(0, 300) })
  }
}
