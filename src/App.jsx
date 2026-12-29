import { useCallback, useEffect, useRef, useState } from 'react'
import { useRun } from './lib/useRun'
import { authFetch, useAuth } from './lib/auth'
import { craftTiltProps, isSfxMuted, playCraftSfx, setSfxMuted } from './lib/craftHover'
import LiveBackground from './components/LiveBackground'
import VoxelBackground from './components/VoxelBackground'
import AuthPage from './components/AuthPage'
import PlanFeed from './components/PlanFeed'
import PipelineStrip from './components/PipelineStrip'
import ImpactPanel from './components/ImpactPanel'
import TradeOffTable from './components/TradeOffTable'
import NegotiationLoopView from './components/NegotiationLoopView'
import TraceLog from './components/TraceLog'
import FinalPlanView from './components/FinalPlanView'
import SupplierInbox from './components/SupplierInbox'

function Card({ title, children, delay = 0 }) {
  return (
    <section
      {...craftTiltProps(2.5)}
      className="mc-interactive glass anim-slide-in rounded-2xl p-5"
      style={{ animationDelay: `${delay}ms` }}
    >
      <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-300/80">
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
        {title}
      </h2>
      {children}
    </section>
  )
}

const STEPS = [
  { i: '📡', t: 'Detect', d: 'The Monitor Agent spots a disruption — a port closure, a factory fire — without anyone asking.' },
  { i: '📊', t: 'Assess', d: 'The Impact Agent finds every order and customer at risk and ranks them by urgency.' },
  { i: '🔎', t: 'Source & negotiate', d: 'Sourcing scores alternate suppliers; Negotiation drafts the outreach and sends it via n8n.' },
  { i: '⚖️', t: 'Enforce policy', d: 'The Budget Agent can reject a plan and force re-sourcing — until a compliant plan is approved.' },
]

const DEFAULT_RULES = [
  { id: 'MAX_PRICE_MULTIPLIER', label: 'Price ≤ 1.15x baseline' },
  { id: 'MAX_LEAD_TIME', label: 'Lead ≤ 14 days' },
  { id: 'MIN_RELIABILITY', label: 'Reliability ≥ 80%' },
  { id: 'MAX_TOTAL_SPEND', label: 'Spend ≤ ₹15L cap' },
]

function formatRulePill(r) {
  if (r.id === 'MAX_PRICE_MULTIPLIER') return `Price ≤ ${r.max_multiplier}x`
  if (r.id === 'MAX_LEAD_TIME') return `Lead ≤ ${r.max_days}d`
  if (r.id === 'MIN_RELIABILITY') return `Rel ≥ ${Math.round(r.min_score * 100)}%`
  if (r.id === 'MAX_TOTAL_SPEND') return `Cap ≤ ₹${Number(r.cap).toLocaleString('en-IN')}`
  return r.id
}

export default function App() {
  const auth = useAuth()
  const signedIn = !!auth.user
  const inApp = signedIn || auth.guest

  // theme: 'craft' (pixel/blocky, default) or 'neon' (glass). Remembered between visits.
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('sentinel_theme') || 'craft'
    } catch {
      return 'craft'
    }
  })
  const [muted, setMuted] = useState(() => isSfxMuted())
  const [runStatus, setRunStatus] = useState('idle')

  useEffect(() => {
    document.documentElement.classList.toggle('craft', theme === 'craft')
    try {
      localStorage.setItem('sentinel_theme', theme)
    } catch {
      /* ignore */
    }
  }, [theme])

  const toggleSfx = () => {
    const next = setSfxMuted(!muted)
    setMuted(next)
    if (!next) playCraftSfx('click')
  }

  return (
    <div className="relative min-h-screen text-slate-100">
      {theme === 'craft' ? <VoxelBackground status={runStatus} /> : <LiveBackground />}
      <div className="relative z-10 pb-14 sm:pb-0">
        {inApp ? (
          <Dashboard auth={auth} onStatusChange={setRunStatus} />
        ) : (
          <AuthPage onLogin={auth.login} onSignup={auth.signup} onGuest={auth.enterGuest} />
        )}
      </div>
      <div className="fixed bottom-3 left-3 z-30 flex items-center gap-2">
        <button
          onClick={() => {
            playCraftSfx('click')
            setTheme(theme === 'craft' ? 'neon' : 'craft')
          }}
          title="Switch theme"
          className="btn-glow rounded-xl border border-slate-500/60 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur"
        >
          {theme === 'craft' ? '✨ Neon theme' : '🧱 Craft theme'}
        </button>
        {theme === 'craft' && (
          <button
            onClick={toggleSfx}
            title="Toggle retro Minecraft sound effects"
            className="btn-glow rounded-xl border border-slate-500/60 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-100 backdrop-blur"
          >
            {muted ? '🔇 Muted' : '🔊 SFX'}
          </button>
        )}
      </div>
    </div>
  )
}

function Dashboard({ auth, onStatusChange }) {
  const live = !!auth.user
  const [plans, setPlans] = useState([])
  const [metrics, setMetrics] = useState(null)
  const [ai, setAi] = useState(null)
  const [n8n, setN8n] = useState(null)
  const [nodes, setNodes] = useState(['Mumbai', 'Chennai', 'Delhi', 'Kolkata'])
  const [rules, setRules] = useState([])

  const refresh = useCallback(() => {
    if (!live) return
    authFetch('/api/plans')
      .then((r) => (r.ok ? r.json() : []))
      .then(setPlans)
      .catch(() => {})
    authFetch('/api/metrics')
      .then((r) => (r.ok ? r.json() : null))
      .then(setMetrics)
      .catch(() => {})
  }, [live])

  const { run, startLive, startDemo, attach, override, reset } = useRun(refresh)
  const [pick, setPick] = useState('')
  const [showCustom, setShowCustom] = useState(false)
  const [customLoc, setCustomLoc] = useState('Delhi')
  const [customType, setCustomType] = useState('cyclone_warning')
  const [customSev, setCustomSev] = useState(0.85)
  const [customHeadline, setCustomHeadline] = useState('')
  const prevStatusRef = useRef(run.status)

  useEffect(() => {
    onStatusChange?.(run.status)
    if (prevStatusRef.current !== run.status) {
      if (run.status === 'approved') playCraftSfx('approve')
      else if (run.status === 'escalated') playCraftSfx('reject')
      prevStatusRef.current = run.status
    }
  }, [run.status, onStatusChange])

  useEffect(() => {
    if (!live) return
    authFetch('/api/system/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setAi(d.llm)
          setN8n(d.n8n)
          if (Array.isArray(d.nodes) && d.nodes.length) setNodes(d.nodes)
          if (Array.isArray(d.policy_rules)) setRules(d.policy_rules)
        }
      })
      .catch(() => {})
  }, [live])

  useEffect(() => {
    refresh()
    if (!live) return
    const t = setInterval(refresh, 3000)
    return () => clearInterval(t)
  }, [refresh, live])

  const handleDeletePlan = async (planId) => {
    if (!live) return
    const r = await authFetch(`/api/plans/${planId}`, { method: 'DELETE' }).catch(() => null)
    if (r?.ok) {
      if (run.planId === planId) reset()
      refresh()
    }
  }

  const submitCustom = (e) => {
    e.preventDefault()
    playCraftSfx('click')
    setShowCustom(false)
    startLive('custom', {
      location: customLoc,
      disruption_type: customType,
      severity: Number(customSev),
      headline: customHeadline.trim() || undefined,
    })
  }

  const busy = run.running
  const idle = run.status === 'idle'
  const btn = 'btn-glow rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 sm:px-5'

  const kpiCards = live && metrics
    ? [
        { label: 'Value Protected', val: `₹${Number(metrics.total_value_protected).toLocaleString('en-IN')}`, icon: '💎', accent: 'border-cyan-300/60 bg-cyan-500/20 text-cyan-100' },
        { label: 'Orders Saved', val: String(metrics.total_orders_protected), icon: '📦', accent: 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100' },
        { label: 'Auto-Resolve', val: `${metrics.auto_resolution_rate}%`, icon: '⚡', accent: 'border-amber-300/60 bg-amber-500/20 text-amber-100' },
        { label: 'Avg Rounds', val: metrics.avg_attempts ? `${metrics.avg_attempts}` : '—', icon: '🔁', accent: 'border-violet-300/60 bg-violet-500/20 text-violet-100' },
      ]
    : [
        { label: 'Autonomous Agents', val: '5 Active', icon: '🤖', accent: 'border-cyan-300/60 bg-cyan-500/20 text-cyan-100' },
        { label: 'Hubs Monitored', val: '4 Nodes', icon: '🗺️', accent: 'border-emerald-300/60 bg-emerald-500/20 text-emerald-100' },
        { label: 'Policy Guardrails', val: '4 Rules', icon: '⚖️', accent: 'border-amber-300/60 bg-amber-500/20 text-amber-100' },
        { label: 'Offline Demo', val: 'Ready', icon: '▶', accent: 'border-violet-300/60 bg-violet-500/20 text-violet-100' },
      ]

  const Buttons = (
    <div className="flex flex-wrap justify-center gap-2">
      <button
        disabled={busy || !live}
        title={live ? '' : 'Sign in to run live disruptions'}
        onClick={() => {
          playCraftSfx('click')
          startLive('port_closure')
        }}
        className={`${btn} bg-gradient-to-r from-sky-400 to-cyan-300 text-slate-950`}
      >
        ⚓ Trigger port closure
      </button>
      <button
        disabled={busy || !live}
        title={live ? '' : 'Sign in to run live disruptions'}
        onClick={() => {
          playCraftSfx('click')
          startLive('factory_fire')
        }}
        className={`${btn} bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950`}
      >
        🔥 Trigger factory fire
      </button>
      <button
        disabled={busy || !live}
        title={
          live
            ? 'Scans real news + weather for your supply nodes (falls back to the scripted event if nothing is found)'
            : 'Sign in to run live disruptions'
        }
        onClick={() => {
          playCraftSfx('click')
          startLive('live_scan')
        }}
        className={`${btn} bg-gradient-to-r from-violet-400 to-fuchsia-400 text-slate-950`}
      >
        📡 Live scan
      </button>
      <button
        disabled={busy || !live}
        title={live ? 'Simulate a disruption at Mumbai, Chennai, Delhi, or Kolkata' : 'Sign in to customize disruptions'}
        onClick={() => {
          playCraftSfx('click')
          setShowCustom((s) => !s)
        }}
        className={`${btn} bg-emerald-400 text-slate-950`}
      >
        🧪 Custom hub
      </button>
      <button
        disabled={busy}
        onClick={() => {
          playCraftSfx('click')
          startDemo()
        }}
        className={`${btn} border border-slate-500/60 bg-white/10 text-slate-100 backdrop-blur`}
      >
        ▶ Run demo (no backend)
      </button>
    </div>
  )

  return (
    <>
      <header className="glass sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-x-0 border-t-0 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <span
            onPointerEnter={() => playCraftSfx('hover')}
            onClick={() => {
              playCraftSfx('click')
              reset()
            }}
            className="mc-emblem text-3xl"
            title="Supply Chain Sentinel (Click for Overview)"
          >
            🛰️
          </span>
          <div>
            <h1 className="gradient-text brand-title text-xl font-extrabold leading-tight">Supply Chain Sentinel</h1>
            <p className="text-xs text-slate-300">Autonomous disruption response · live agent trace</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {!idle && (
            <button
              onClick={() => {
                playCraftSfx('click')
                reset()
              }}
              className="btn-glow rounded-xl border border-slate-500/60 bg-white/10 px-3 py-2 text-xs font-semibold text-slate-100"
            >
              ← Overview
            </button>
          )}
          {!idle && Buttons}
          {n8n && (
            <div
              title="Automation layer that delivers outreach and notifications"
              className="hidden rounded-xl border border-slate-400/40 bg-white/10 px-3 py-1.5 text-xs text-slate-100 md:block"
            >
              ⚙️ {n8n.reachable ? 'n8n connected' : n8n.configured ? 'n8n unreachable' : 'n8n mock mode'}
            </div>
          )}
          {ai && (
            <div
              title="Language model used by the agents"
              className="hidden rounded-xl border border-slate-400/40 bg-white/10 px-3 py-1.5 text-xs text-slate-100 md:block"
            >
              🧠 {ai.configured ? `${ai.provider} · ${ai.model}` : 'Rules mode (no LLM key)'}
            </div>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-slate-400/40 bg-white/10 py-1.5 pl-3 pr-1.5 text-sm">
            <span className="text-slate-100">👤 {live ? auth.user.name : 'Guest'}</span>
            <button
              onClick={() => {
                playCraftSfx('click')
                auth.logout()
              }}
              className="rounded-lg bg-slate-700/80 px-3 py-1 text-xs font-semibold text-slate-100 hover:bg-slate-600"
            >
              {live ? 'Log out' : 'Sign in'}
            </button>
          </div>
        </div>
      </header>

      <div className={idle ? 'mx-auto max-w-6xl px-4 py-6 sm:px-6' : 'grid gap-6 p-4 sm:p-6 lg:grid-cols-[270px_1fr]'}>
        {!idle && (
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-200">Plans</h2>
            <PlanFeed plans={plans} selected={run.planId} onSelect={attach} onDelete={live ? handleDeletePlan : null} />
          </aside>
        )}

        <main className="flex min-w-0 flex-col gap-6">
          {run.error && (
            <div className="anim-slide-in rounded-xl border border-red-400/70 bg-red-500/20 p-3 text-sm text-red-100 backdrop-blur">
              {run.error}
            </div>
          )}

          {showCustom && live && (
            <form onSubmit={submitCustom} {...craftTiltProps(2)} className="mc-interactive glass anim-slide-in rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">🧪 Custom Disruption Simulator</h2>
                <button type="button" onClick={() => setShowCustom(false)} className="text-xs text-slate-300 hover:text-white">
                  ✕ Close
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs text-slate-200">
                  Logistics Hub
                  <select value={customLoc} onChange={(e) => setCustomLoc(e.target.value)} className="rounded-lg border border-slate-500 bg-slate-900 px-3 py-2 text-sm text-white">
                    {nodes.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-200">
                  Disruption Type
                  <select value={customType} onChange={(e) => setCustomType(e.target.value)} className="rounded-lg border border-slate-500 bg-slate-900 px-3 py-2 text-sm text-white">
                    <option value="cyclone_warning">Cyclone / Storm</option>
                    <option value="port_closure">Port Closure</option>
                    <option value="supplier_factory_fire">Factory Fire</option>
                    <option value="customs_hold">Customs Hold</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-200">
                  Severity ({Math.round(customSev * 100)}%)
                  <input type="range" min="0.2" max="1" step="0.05" value={customSev} onChange={(e) => setCustomSev(e.target.value)} className="mt-2 accent-amber-400" />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-200">
                  Custom Headline (optional)
                  <input
                    value={customHeadline}
                    onChange={(e) => setCustomHeadline(e.target.value)}
                    placeholder={`Disruption at ${customLoc} hub`}
                    className="rounded-lg border border-slate-500 bg-slate-900 px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button type="submit" disabled={busy} className="btn-glow rounded-xl bg-emerald-400 px-5 py-2 text-sm font-bold text-slate-950">
                  🚀 Launch Scenario
                </button>
              </div>
            </form>
          )}

          {idle ? (
            <div className="flex flex-col items-center py-4 text-center sm:py-6">
              <div
                onPointerEnter={() => playCraftSfx('hover')}
                className="mc-emblem float text-7xl drop-shadow-[0_0_30px_rgba(56,189,248,.6)]"
                title="Hover to bounce!"
              >
                🛰️
              </div>
              <h2 className="gradient-text hero-title mt-5 text-4xl font-extrabold md:text-6xl">
                Supply chains that fix themselves
              </h2>
              <div className="splash">Fully autonomous!</div>
              <p className="hero-copy mt-4 max-w-2xl text-base text-slate-100 md:text-lg">
                Five autonomous agents detect a disruption, work out what it breaks, find a replacement, negotiate it,
                and get it past budget policy — with no human in the loop.
              </p>
              <div className="mt-7">{Buttons}</div>
              <p className="mt-3 text-xs text-slate-200 drop-shadow">
                {live
                  ? 'Tip: Try “Custom hub” for Delhi/Kolkata or “Run demo” for an instant walkthrough.'
                  : 'You’re in guest mode: sign in to run live disruptions across Mumbai, Chennai, Delhi & Kolkata.'}
              </p>

              {/* Command Center KPI Strip */}
              <div className="mt-8 grid w-full grid-cols-2 gap-3 text-left md:grid-cols-4">
                {kpiCards.map((k) => (
                  <div
                    key={k.label}
                    {...craftTiltProps(7)}
                    onPointerEnter={() => playCraftSfx('hover')}
                    className={`mc-interactive glass rounded-2xl border p-4 ${k.accent}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider opacity-90">{k.label}</span>
                      <span className="mc-icon-bob inline-block text-xl">{k.icon}</span>
                    </div>
                    <div className="mt-1.5 text-2xl font-extrabold">{k.val}</div>
                  </div>
                ))}
              </div>

              <div className="mt-8 grid w-full gap-4 text-left md:grid-cols-2 xl:grid-cols-4">
                {STEPS.map((s, i) => (
                  <div
                    key={s.t}
                    {...craftTiltProps(7)}
                    onPointerEnter={() => playCraftSfx('hover')}
                    className="mc-interactive glass anim-slide-in rounded-2xl p-5"
                    style={{ animationDelay: `${i * 120}ms` }}
                  >
                    <div className="mb-2 flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-cyan-400/25 text-xs font-bold text-cyan-200">
                        {i + 1}
                      </span>
                      <span className="mc-icon-bob inline-block text-2xl">{s.i}</span>
                    </div>
                    <h3 className="font-semibold text-white">{s.t}</h3>
                    <p className="mt-1 text-sm text-slate-200">{s.d}</p>
                  </div>
                ))}
              </div>

              {plans.length > 0 && (
                <div className="mt-10 w-full text-left">
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-100 drop-shadow">Recent plans</h2>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    <PlanFeed plans={plans.slice(0, 6)} selected={run.planId} onSelect={attach} onDelete={live ? handleDeletePlan : null} />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Card title={`Agent pipeline — ${run.status}${run.mode === 'demo' ? ' (offline demo)' : ''}`}>
                <PipelineStrip entries={run.entries} status={run.status} />
              </Card>

              <Card title="Impact radar — affected orders & SLA exposure" delay={40}>
                <ImpactPanel impact={run.impact} />
              </Card>

              <Card title="Negotiation loop (Budget ⇄ Sourcing)" delay={80}>
                <div className="mb-3 flex flex-wrap gap-2">
                  {(rules.length > 0 ? rules.map((r) => ({ id: r.id, label: formatRulePill(r) })) : DEFAULT_RULES).map((r) => (
                    <span
                      key={r.id}
                      className="border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-xs font-semibold text-amber-100"
                    >
                      ⚖️ {r.label}
                    </span>
                  ))}
                </div>
                <NegotiationLoopView history={run.history} status={run.status} />
              </Card>

              <Card title="Supplier trade-off table" delay={160}>
                <TradeOffTable shortlist={run.shortlist} planStatus={run.status} />
              </Card>

              <Card title="Supplier inbox — outreach delivered by n8n" delay={200}>
                <SupplierInbox outbox={run.outbox} />
              </Card>

              <FinalPlanView plan={run.final} attempts={run.history.length} />

              {run.status === 'escalated' && run.mode === 'live' && (
                <Card title="Human override required">
                  <p className="mb-3 text-sm text-slate-200">
                    The agents exhausted their attempts. Pick a supplier to approve manually.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={pick}
                      onChange={(e) => setPick(e.target.value)}
                      className="rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm"
                    >
                      <option value="">Choose supplier…</option>
                      {run.shortlist.map((s) => (
                        <option key={s.supplier_id} value={s.supplier_id}>
                          {s.name} (₹{s.unit_price}, {s.lead_time_days}d)
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={!pick}
                      onClick={() => {
                        playCraftSfx('approve')
                        override(pick, 'Approved by team lead')
                      }}
                      className={`${btn} bg-emerald-400 text-slate-950`}
                    >
                      Approve override
                    </button>
                  </div>
                </Card>
              )}

              <Card title="Live agent trace" delay={240}>
                <TraceLog entries={run.entries} />
              </Card>
            </>
          )}
        </main>
      </div>
    </>
  )
}
