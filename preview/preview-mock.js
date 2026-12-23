// Hermes client preview mock — SAMPLE DATA ONLY, no backend, no secrets.
// Injected before the app bundle on the Vercel preview so the full dashboard
// UI renders and is clickable without a Hermes gateway. Intercepts same-origin
// /api + /auth fetch calls and the gateway WebSocket, answering with plausible
// sample data. Remove the script tag injection to get the real sign-in flow.
;(function () {
  if (window.__HERMES_PREVIEW_MOCK__) return
  window.__HERMES_PREVIEW_MOCK__ = true
  window.__HERMES_UI_SURFACE__ = 'webapp'
  try {
    sessionStorage.setItem(
      'hermes.webapp.session.v1:' + JSON.stringify([window.location.origin, '']),
      'preview-mock-token'
    )
    localStorage.setItem('hermes-desktop-onboarded-v1', '1')
    localStorage.setItem('hermes-onboarding-skipped-v1', '1')
    localStorage.setItem('hermes.desktop.guidance.v1', JSON.stringify({ renameSplash: 'seen', firstTimeSplash: 'seen', starterIdeas: 'hidden', usageStatsOffer: 'cleared', checkIn: 'dismissed', developerViewOffer: 'declined' }))
  } catch (e) {}
  const log = (...a) => console.log('[preview-mock]', ...a)
  const now = Math.floor(Date.now() / 1000)
  const MODEL = 'sample-model-1'
  const PROVIDER = 'sample-provider'

  const sessions = [
    ['sample-1', 'Plan the product launch (sample)', 'Draft a launch checklist with owners and dates…', 3600, 14],
    ['sample-2', 'Weekly competitor research (sample)', 'Compared pricing pages for five competitors…', 86400, 32],
    ['sample-3', 'Refactor the API client (sample)', 'Split the client into transport and domain modules…', 172800, 47],
    ['sample-4', 'Trip ideas for Lisbon (sample)', 'Three-day itinerary with food stops…', 259200, 9],
    ['sample-5', 'Summarize meeting notes (sample)', 'Decisions, owners, and follow-ups extracted…', 432000, 6]
  ].map(([id, name, preview, ago, count], i) => ({
    id, name, preview, title: name,
    profile: 'default', source: 'desktop', model: MODEL,
    started_at: now - ago - 600, last_active: now - ago, ended_at: now - ago,
    message_count: count, input_tokens: 12000 + i * 3000, output_tokens: 4000 + i * 900,
    is_active: false, archived: false, pinned: i === 0, unread: i === 1,
    cwd: '/home/sample/project', git_branch: 'main', git_repo_root: '/home/sample/project'
  }))

  const profiles = [
    { name: 'default', display_name: 'Hermes (sample)', is_default: true, model: MODEL, provider: PROVIDER, has_env: true, skill_count: 12, path: '/home/sample/.hermes' },
    { name: 'research', display_name: 'Research (sample)', is_default: false, model: MODEL, provider: PROVIDER, has_env: true, skill_count: 7, path: '/home/sample/.hermes/profiles/research' },
    { name: 'coder', display_name: 'Coder (sample)', is_default: false, model: MODEL, provider: PROVIDER, has_env: false, skill_count: 9, path: '/home/sample/.hermes/profiles/coder' }
  ]

  const config = {
    model: { default: MODEL, provider: PROVIDER },
    agent: { max_turns: 90, reasoning_effort: 'medium' },
    approvals: { mode: 'manual' },
    display: { streaming: true, show_reasoning: false },
    memory: { memory_enabled: true, user_profile_enabled: true },
    terminal: { backend: 'local', timeout: 180 },
    browser: { inactivity_timeout: 120 },
    compression: { enabled: true, threshold: 0.5 },
    checkpoints: { enabled: true },
    voice: { auto_tts: false }
  }

  const status = {
    version: '0.0.0-preview', release_date: '2026-12-22', config_version: 1, latest_config_version: 1,
    config_path: '/home/sample/.hermes/config.yaml', env_path: '/home/sample/.hermes/.env',
    hermes_home: '/home/sample/.hermes', gateway_running: true, gateway_pid: 1234,
    gateway_state: 'running', gateway_exit_reason: null, gateway_health_url: null,
    gateway_updated_at: new Date().toISOString(), gateway_platforms: {}, active_sessions: 1
  }

  const cronJobs = [
    { id: 'cron-sample-1', name: 'Morning brief (sample)', prompt: 'Summarize overnight news and calendar.', schedule: '0 8 * * 1-5', schedule_display: 'Weekdays 08:00', enabled: true, state: 'scheduled', next_run_at: new Date((now+36000)*1000).toISOString(), last_run_at: new Date((now-86400)*1000).toISOString(), deliver: 'local', profile: 'default' },
    { id: 'cron-sample-2', name: 'Weekly dependency audit (sample)', prompt: 'Check for outdated dependencies and open a report.', schedule: '0 9 * * 1', schedule_display: 'Mondays 09:00', enabled: true, state: 'scheduled', next_run_at: new Date((now+172800)*1000).toISOString(), last_run_at: new Date((now-432000)*1000).toISOString(), deliver: 'local', profile: 'default' }
  ]

  function mockApi(path, method, body) {
    const p = path
    if (p.includes('socket-ticket') || p.endsWith('/ticket') || p.includes('window-ticket')) return { ticket: 'preview-ticket' }
    if (p === '/api/status') return status
    if (p === '/api/health') return { ok: true, status: 'ok', version: status.version }
    if (p === '/api/profiles') return { profiles }
    if (p === '/api/profiles/active') return { active: 'default', profile: 'default', profiles: profiles.map(x => x.name) }
    if (p === '/api/profiles/sessions/sidebar') return {
      recents: { sessions }, cron: { sessions: [] }, messaging: { sessions: [] }
    }
    if (p === '/api/profiles/sessions' || p === '/api/sessions') return { sessions, total: sessions.length, limit: 50, offset: 0 }
    if (p.startsWith('/api/sessions/') && p.endsWith('/messages')) return { messages: sampleMessages(p.split('/')[3]), session_id: p.split('/')[3] }
    if (p.startsWith('/api/sessions/')) { const s = sessions.find(x => x.id === p.split('/')[3]); return s || sessions[0] }
    if (p === '/api/config' || p === '/api/config/defaults') return method === 'GET' ? config : { ok: true, config }
    if (p === '/api/config/issues') return { issues: [] }
    if (p === '/api/config/schema') return { fields: [], categories: [] }
    if (p === '/api/model/info') return { model: MODEL, provider: PROVIDER, effective_context_length: 200000, auto_context_length: 200000 }
    if (p === '/api/model/options' || p === '/api/model/list') return { providers: [providerOption()], models: [MODEL] }
    if (p === '/api/model/auxiliary') return { auxiliary: {} }
    if (p === '/api/model/moa') return { enabled: false, models: [] }
    if (p.startsWith('/api/model')) return { ok: true, model: MODEL, provider: PROVIDER }
    if (p === '/api/ui-preferences') return { exists: true, revision: 1, values: { 'hermes.desktop.guidance.v1': JSON.stringify({ renameSplash: 'seen', firstTimeSplash: 'seen', starterIdeas: 'hidden', usageStatsOffer: 'cleared', checkIn: 'dismissed', developerViewOffer: 'declined' }) } }
    if (p === '/api/gateway-connections') return { version: 1, primary: 'local', secureTokenStorage: false, connections: [] }
    if (p === '/api/cron/jobs') return method === 'GET' ? cronJobs : { ok: true, job: cronJobs[0] }
    if (p.startsWith('/api/cron')) return { ok: true, jobs: cronJobs }
    if (p === '/api/skills') return sampleSkills()
    if (p.startsWith('/api/skills/hub')) return { sources: [], skills: [], updates: [] }
    if (p.startsWith('/api/skills')) return { ok: true }
    if (p === '/api/memory') return { memory: 'Sample memory: prefers concise answers and dark themes.', user: 'Sample user profile.', entries: [] }
    if (p === '/api/env') return {}
    if (p === '/api/providers/oauth') return { providers: [] }
    if (p.startsWith('/api/providers')) return { ok: true, providers: [], endpoints: [] }
    if (p === '/api/mcp/servers') return { servers: [] }
    if (p.startsWith('/api/messaging')) return { platforms: [], ok: true }
    if (p === '/api/tools/toolsets') return []
    if (p === '/api/tools/terminal/backends') return { backends: [{ id: 'local', name: 'Local', available: true }], active: 'local' }
    if (p.startsWith('/api/tools')) return { ok: true, status: 'ok', granted: false }
    if (p === '/api/fs/default-cwd') return { cwd: '/home/sample/project' }
    if (p.startsWith('/api/fs') || p.startsWith('/api/files')) return { entries: [], files: [], ok: true }
    if (p === '/api/chat/workspaces') return { workspaces: [{ path: '/home/sample/project', name: 'project (sample)' }] }
    if (p.startsWith('/api/git')) return { ok: true, branch: 'main', branches: ['main'], worktrees: [], dirty: false, files: [] }
    if (p.startsWith('/api/audio')) return { ok: true, enabled: false, status: 'idle', config: {} }
    if (p === '/api/desktop-plugins/root') return { root: '', plugins: [] }
    if (p.startsWith('/api/hermes/update') || p.startsWith('/api/actions')) return { ok: true, update_available: false, status: 'idle', lines: [] }
    if (p === '/api/portal') return { connected: false, plan: null }
    if (p === '/api/pairing') return { pending: [], approved: [] }
    if (p === '/api/webhooks') return { base_url: '', enabled: false, subscriptions: [] }
    if (p.startsWith('/api/local-models')) return { enabled: false, models: [], loaded_models: {}, server_running: false }
    if (p === '/api/learning/node') return { nodes: [], edges: [] }
    if (p.startsWith('/api/ops')) return { ok: true, lines: ['Sample output — preview mock.'] }
    if (p.startsWith('/auth/')) return { ok: true }
    if (method !== 'GET') return { ok: true }
    return {}
  }

  function providerOption() {
    return {
      slug: PROVIDER, name: 'Sample Provider', is_current: true, authenticated: true,
      models: [MODEL, 'sample-model-2'], featured_models: [MODEL],
      total_models: 2
    }
  }
  function sampleSkills() {
    return ['web-research', 'code-review', 'daily-brief', 'data-analysis'].map((name, i) => ({
      name, description: 'Sample skill — preview data only.', enabled: true,
      category: 'sample', path: `/home/sample/.hermes/skills/${name}`, usage_count: 10 - i
    }))
  }
  function sampleMessages(id) {
    const s = sessions.find(x => x.id === id) || sessions[0]
    return [
      { id: 1, role: 'user', content: `Help me with: ${s.name.replace(' (sample)', '')}`, timestamp: s.started_at },
      { id: 2, role: 'assistant', content: 'This is sample preview data — no real agent is connected. In the real client, Hermes would work on this task here, using tools, memory, and skills, and stream its progress into this thread.', timestamp: s.started_at + 30 },
      { id: 3, role: 'user', content: 'What can I click through in this preview?', timestamp: s.started_at + 120 },
      { id: 4, role: 'assistant', content: 'Chats, Agents, Connections, Hermes Market, Library, Routines, and Settings in the sidebar — all populated with sample data so you can judge the layout and flows.', timestamp: s.started_at + 150 }
    ]
  }

  const realFetch = window.fetch.bind(window)
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    let u
    try { u = new URL(url, window.location.origin) } catch { return realFetch(input, init) }
    if (u.origin === window.location.origin && !u.pathname.startsWith('/api/bridge/') && (u.pathname.startsWith('/api/') || u.pathname.startsWith('/auth/'))) {
      const method = ((init && init.method) || (typeof input !== 'string' && !(input instanceof URL) && input.method) || 'GET').toUpperCase()
      let body
      try { body = init && init.body ? JSON.parse(init.body) : undefined } catch {}
      const data = mockApi(u.pathname, method, body)
      return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return realFetch(input, init)
  }


  // ---- Muse bridge -------------------------------------------------------
  // When enabled in Settings, chat prompts go to the real bridge API
  // (/api/bridge/*, serverless + private Blob queue) instead of the canned
  // mock reply. Muse polls the queue and posts a reply back; we poll for it
  // here and stream it into the thread. Pairing code lives only in
  // localStorage; the server validates it against a hash in env.
  const MUSE_ENABLED_KEY = 'muse-bridge-enabled'
  const MUSE_CODE_KEY = 'muse-bridge-pairing-code'
  const museEnabled = () => {
    try { return localStorage.getItem(MUSE_ENABLED_KEY) === '1' && !!localStorage.getItem(MUSE_CODE_KEY) } catch { return false }
  }
  const museCode = () => { try { return localStorage.getItem(MUSE_CODE_KEY) || '' } catch { return '' } }

  async function museSubmit(text, sid, socket) {
    const emit = (type, payload) => socket && socket._event(type, { session_id: sid, ...payload })
    emit('message.start', {})
    try {
      const res = await realFetch('/api/bridge/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-pairing-code': museCode() },
        body: JSON.stringify({ text, session_id: sid })
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || ('bridge HTTP ' + res.status))
      emit('message.delta', { text: 'Sent to Muse — waiting for a reply…' })
      const deadline = Date.now() + 10 * 60 * 1000
      while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 3000))
        const poll = await realFetch('/api/bridge/messages/' + data.id, {
          headers: { 'x-pairing-code': museCode() }
        })
        const state = await poll.json().catch(() => ({}))
        if (poll.ok && state.status === 'answered' && state.reply) {
          emit('message.delta', { text: state.reply })
          emit('message.complete', { text: state.reply })
          return
        }
      }
      const timeoutText = 'Muse has not replied yet (10 min). The message is still queued — it may answer later, but this thread has stopped waiting.'
      emit('message.delta', { text: timeoutText })
      emit('message.complete', { text: timeoutText })
    } catch (err) {
      const errText = 'Muse bridge error: ' + (err && err.message ? err.message : String(err)) + '. Check the pairing code in Settings → Muse.'
      emit('message.delta', { text: errText })
      emit('message.complete', { text: errText })
    }
  }

  // Settings → Muse panel. The settings page is React; this preview layer
  // injects a self-contained card under the Settings heading so the toggle
  // and pairing code live where the user expects them, without forking the
  // settings nav. Re-injected by MutationObserver as the SPA re-renders.
  function injectMuseSettings() {
    if (document.getElementById('muse-bridge-settings')) return
    if (!/settings/.test(window.location.pathname + window.location.hash)) return
    const headings = [...document.querySelectorAll('h1, h2')]
    const heading = headings.find(h => h.textContent.trim() === 'Settings')
    if (!heading) return
    const anchor = heading.parentElement && heading.parentElement.parentElement
    if (!anchor) return

    const panel = document.createElement('section')
    panel.id = 'muse-bridge-settings'
    panel.setAttribute('aria-label', 'Muse settings')
    panel.style.cssText = 'margin:16px 0;padding:16px 18px;border:1px solid #333336;border-radius:14px;background:#202022;color:#f5f5f5;font:14px/1.5 system-ui,sans-serif'
    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:16px">
        <div>
          <div style="font-weight:600;font-size:15px">Muse</div>
          <div style="color:#a3a3a8">Send chat messages to Muse instead of the sample replies. Muse polls the bridge queue and its reply appears in the thread (usually 30s–2min).</div>
        </div>
        <label style="display:flex;align-items:center;gap:8px;white-space:nowrap;cursor:pointer">
          <input type="checkbox" id="muse-bridge-toggle" style="width:18px;height:18px;accent-color:#ffffff">
          <span>Enabled</span>
        </label>
      </div>
      <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;align-items:center">
        <input id="muse-bridge-code" type="text" autocomplete="off" spellcheck="false"
          placeholder="Pairing code (XXXX-XXXX-XXXX)"
          style="flex:1;min-width:220px;padding:9px 12px;border:1px solid #3a3a3e;border-radius:10px;background:#1a1a1c;color:#f5f5f5;font:14px ui-monospace,monospace">
        <button id="muse-bridge-test" type="button"
          style="padding:9px 14px;border:1px solid #3a3a3e;border-radius:10px;background:#2a2a2d;color:#f5f5f5;cursor:pointer">Test connection</button>
        <span id="muse-bridge-status" role="status" style="color:#a3a3a8"></span>
      </div>`
    anchor.insertBefore(panel, anchor.children[1] || null)

    const toggle = panel.querySelector('#muse-bridge-toggle')
    const code = panel.querySelector('#muse-bridge-code')
    const status = panel.querySelector('#muse-bridge-status')
    try {
      toggle.checked = localStorage.getItem(MUSE_ENABLED_KEY) === '1'
      code.value = localStorage.getItem(MUSE_CODE_KEY) || ''
    } catch {}
    const reflect = () => {
      status.textContent = museEnabled()
        ? 'On — prompts go to Muse.'
        : toggle.checked ? 'Enter the pairing code to finish setup.' : 'Off — sample replies.'
    }
    toggle.addEventListener('change', () => {
      try { localStorage.setItem(MUSE_ENABLED_KEY, toggle.checked ? '1' : '0') } catch {}
      reflect()
    })
    code.addEventListener('input', () => {
      try { localStorage.setItem(MUSE_CODE_KEY, code.value.trim().toUpperCase()) } catch {}
      reflect()
    })
    panel.querySelector('#muse-bridge-test').addEventListener('click', async () => {
      status.textContent = 'Checking…'
      try {
        // A random id 404s when the pairing code is right, 401s when wrong.
        const res = await realFetch('/api/bridge/messages/00000000-0000-4000-8000-000000000000', {
          headers: { 'x-pairing-code': museCode() }
        })
        status.textContent = res.status === 404
          ? 'Connected — pairing code accepted.'
          : res.status === 401 ? 'Pairing code rejected.' : 'Bridge HTTP ' + res.status
      } catch (err) {
        status.textContent = 'Bridge unreachable: ' + err.message
      }
    })
    reflect()
  }

  // ---- Muse approval notices -------------------------------------------
  // Muse mirrors approval-gated actions (git pushes, sends, ...) here as
  // notices so they are visible on this platform while the work continues
  // in Muse's main chat, where the real approval card lives. Recording an
  // approve/deny intent here is guidance for Muse only — it is NOT the
  // approval itself.
  const NOTICE_DISMISSED_KEY = 'muse-bridge-notices-dismissed'
  const noticeDismissed = () => {
    try { return new Set(JSON.parse(localStorage.getItem(NOTICE_DISMISSED_KEY) || '[]')) } catch { return new Set() }
  }
  const saveDismissed = set => {
    try { localStorage.setItem(NOTICE_DISMISSED_KEY, JSON.stringify([...set].slice(-100))) } catch {}
  }
  const shownNotices = new Set()

  function noticeCard(notice) {
    const card = document.createElement('section')
    card.id = 'muse-notice-' + notice.id
    card.setAttribute('aria-label', 'Muse notice: ' + notice.title)
    const accent = notice.kind === 'approval_needed' ? '#f0d48a' : notice.kind === 'approval_decided' ? '#b7e3c0' : '#a3a3a8'
    card.style.cssText = 'pointer-events:auto;width:min(380px,calc(100vw - 32px));padding:14px 16px;border:1px solid #3a3a3e;border-left:4px solid ' + accent + ';border-radius:14px;background:#202022;color:#f5f5f5;font:14px/1.5 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.45)'
    const when = new Date(notice.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const kindLabel = notice.kind === 'approval_needed' ? 'Approval needed in Muse'
      : notice.kind === 'approval_decided' ? 'Approval decided' : 'Muse update'
    const esc = t => String(t || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
        <div style="font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:${accent}">${kindLabel} · ${when}</div>
        <button type="button" data-dismiss aria-label="Dismiss notice" style="border:0;background:none;color:#a3a3a8;cursor:pointer;font-size:16px;line-height:1;padding:0">×</button>
      </div>
      <div style="font-weight:600;margin-top:4px">${esc(notice.title)}</div>
      ${notice.detail ? `<div style="color:#c9c9ce;margin-top:4px;white-space:pre-wrap">${esc(notice.detail)}</div>` : ''}
      ${notice.kind === 'approval_needed' ? `
        <div style="color:#a3a3a8;margin-top:8px">Approve in Muse to continue — this platform only mirrors the request.</div>
        <div style="display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap">
          <button type="button" data-intent="approve" style="padding:7px 12px;border:1px solid #3a3a3e;border-radius:9px;background:#2a2a2d;color:#f5f5f5;cursor:pointer">I'd approve</button>
          <button type="button" data-intent="deny" style="padding:7px 12px;border:1px solid #3a3a3e;border-radius:9px;background:#2a2a2d;color:#f5f5f5;cursor:pointer">I'd deny</button>
          <span data-intent-status role="status" style="color:#a3a3a8"></span>
        </div>` : ''}`
    card.querySelector('[data-dismiss]').addEventListener('click', () => {
      const set = noticeDismissed(); set.add(notice.id); saveDismissed(set)
      card.remove()
    })
    card.querySelectorAll('[data-intent]').forEach(btn => btn.addEventListener('click', async () => {
      const status = card.querySelector('[data-intent-status]')
      status.textContent = 'Recording…'
      try {
        const res = await realFetch('/api/bridge/notices/' + notice.id + '/intent', {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-pairing-code': museCode() },
          body: JSON.stringify({ intent: btn.dataset.intent })
        })
        status.textContent = res.ok
          ? 'Intent recorded — still approve in Muse.'
          : 'Could not record intent (HTTP ' + res.status + ').'
      } catch (err) {
        status.textContent = 'Could not record intent: ' + err.message
      }
    }))
    return card
  }

  async function pollNotices() {
    if (!museEnabled()) return
    try {
      const since = Date.now() - 24 * 60 * 60 * 1000
      const res = await realFetch('/api/bridge/notices?since=' + since, {
        headers: { 'x-pairing-code': museCode() }
      })
      if (!res.ok) return
      const data = await res.json().catch(() => ({}))
      const dismissed = noticeDismissed()
      let container = document.getElementById('muse-notices')
      for (const notice of (data.notices || [])) {
        if (dismissed.has(notice.id) || shownNotices.has(notice.id)) continue
        shownNotices.add(notice.id)
        if (!container) {
          container = document.createElement('div')
          container.id = 'muse-notices'
          container.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none'
          document.body.appendChild(container)
        }
        container.appendChild(noticeCard(notice))
      }
    } catch {}
  }
  setInterval(pollNotices, 5000)
  setTimeout(pollNotices, 1500)

  new MutationObserver(() => injectMuseSettings()).observe(document.documentElement, { childList: true, subtree: true })
  window.addEventListener('hashchange', injectMuseSettings)

  // ---- Gateway WebSocket (JSON-RPC) ----
  let sessionSeq = 100
  function mockRpc(method, params, socket) {
    switch (method) {
      case 'client.capabilities': return { server_requests: [] }
      case 'setup.status': return { provider_configured: true, ready: true, inference_provider: PROVIDER, other_providers: false }
      case 'setup.runtime_check': return { ok: true, model: MODEL, provider: PROVIDER }
      case 'free_tier.status': return { has_guest: false, enabled: false, available: false, notice_pending: false, model: '', label: '' }
      case 'config.get': {
        const key = params && params.key
        if (key === 'approvals.mode') return { value: 'manual' }
        return { value: null, config }
      }
      case 'config.set': return { ok: true }
      case 'model.options': return { providers: [providerOption()], model: MODEL, provider: PROVIDER }
      case 'model.info': return { model: MODEL, provider: PROVIDER }
      case 'profiles.list': return { profiles }
      case 'session.active_list': return { sessions: [] }
      case 'session.list': return { sessions }
      case 'session.create': {
        const id = 'sample-new-' + (++sessionSeq)
        setTimeout(() => socket && socket._event('session.created', { session_id: id }), 50)
        return { session_id: id, stored_session_id: id, revision: 1, execution_generation: 0, messages: [], prompts: [], info: { model: MODEL, provider: PROVIDER, profile: 'default' } }
      }
      case 'session.resume':
      case 'session.attach': {
        const id = (params && (params.session_id || params.id)) || sessions[0].id
        return { session_id: id, stored_session_id: id, revision: 1, execution_generation: 0, messages: sampleMessages(id), prompts: [], info: { model: MODEL, provider: PROVIDER, profile: 'default' } }
      }
      case 'session.history': return { messages: sampleMessages(params && params.session_id) }
      case 'prompt.submit':
      case 'chat.send':
      case 'session.prompt': {
        const sid = (params && params.session_id) || sessions[0].id
        if (museEnabled()) {
          const text = String((params && (params.text || params.message || params.prompt || params.content)) || '').trim()
          if (text) {
            museSubmit(text, sid, socket)
            return { ok: true, accepted: true }
          }
        }
        if (socket) {
          setTimeout(() => socket._event('message.start', { session_id: sid }), 120)
          setTimeout(() => socket._event('message.delta', { session_id: sid, text: 'Sample reply from the preview mock — connect a real Hermes gateway to chat for real.' }), 350)
          setTimeout(() => socket._event('message.complete', { session_id: sid, text: 'Sample reply from the preview mock — connect a real Hermes gateway to chat for real.' }), 700)
        }
        return { ok: true, accepted: true }
      }
      case 'prompt.history.list': return { entries: ['Plan the product launch', 'Research competitors', 'Summarize my notes'] }
      case 'inbox.list': return { items: [], unread_count: 0 }
      case 'mcp.servers.status': return { servers: [], checked_at: now }
      case 'groups.list': case 'groups.list_all': return { rooms: [], next_offset: null }
      case 'projects.list': return { projects: [{ id: 'proj-sample', slug: 'sample-project', name: 'Sample Project', description: 'Preview data', icon: null, color: null, board_slug: null, primary_path: '/home/sample/project', archived: false, created_at: now - 864000, folders: [{ path: '/home/sample/project', label: null, is_primary: true, added_at: now - 864000 }] }] }
      case 'projects.tree': return { projects: [], active_id: null, scoped_session_ids: [] }
      case 'pet.info': return { enabled: false, pet: null }
      case 'subagent.roster': return { subagents: [], agents: [] }
      case 'i18n.languages': return { languages: [{ id: 'en', endonym: 'English', rtl: false, source: 'builtin', surfaces: [] }] }
      case 'display.status': return { profile: 'default', supported: false, installed: false, missing: [], running: false, geometry: '' }
      case 'wake.status': return { listening: false, owned_by_caller: false, phrase: '', provider: '', configured_surface: 'gui', input_device: {}, available: false, hint: '', enabled: false, audio_silent: false, capture: 'client' }
      case 'shared_metrics.status': return { enabled: false, send: false, decided: true }
      case 'provider.auth.status': return { providers: [{ slug: PROVIDER, authenticated: true }] }
      case 'cron.list': return { jobs: cronJobs }
      case 'skills.list': return { skills: sampleSkills() }
      case 'tools.list': return { tools: [] }
      case 'gateway.status': case 'status.get': return status
      default:
        if (method.endsWith('.list')) return { items: [], sessions: [], jobs: [], groups: [], rooms: [], entries: [], projects: [], profiles, skills: [], servers: [], tools: [], history: [], count: 0, next_offset: null, unread_count: 0 }
        return { ok: true }
    }
  }

  class MockWS extends EventTarget {
    constructor(url, protocols) {
      super()
      this.url = String(url)
      this.readyState = 0
      this.binaryType = 'blob'
      this.bufferedAmount = 0
      this.extensions = ''
      this.protocol = Array.isArray(protocols) ? protocols[0] || '' : protocols || ''
      setTimeout(() => {
        if (this.readyState !== 0) return
        this.readyState = 1
        const ev = new Event('open')
        this.onopen && this.onopen(ev)
        this.dispatchEvent(ev)
        this._event('gateway.ready', {})
      }, 30)
    }
    _send(obj) {
      const ev = new MessageEvent('message', { data: JSON.stringify(obj) })
      this.onmessage && this.onmessage(ev)
      this.dispatchEvent(ev)
    }
    _event(type, payload) {
      this._send({ jsonrpc: '2.0', method: 'event', params: { type, session_id: payload && payload.session_id, payload: payload || {} } })
    }
    send(data) {
      let frame
      try { frame = JSON.parse(data) } catch { return }
      if (frame.id !== undefined && frame.method) {
        const result = mockRpc(frame.method, frame.params || {}, this)
        setTimeout(() => this._send({ jsonrpc: '2.0', id: frame.id, result }), 15)
      }
    }
    close(code, reason) {
      if (this.readyState === 3) return
      this.readyState = 3
      const ev = new CloseEvent('close', { code: code || 1000, reason: reason || '' })
      this.onclose && this.onclose(ev)
      this.dispatchEvent(ev)
    }
  }
  MockWS.CONNECTING = 0; MockWS.OPEN = 1; MockWS.CLOSING = 2; MockWS.CLOSED = 3
  window.WebSocket = MockWS
  log('installed (sample data)')
})()
