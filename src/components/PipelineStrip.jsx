import { craftTiltProps, playCraftSfx } from '../lib/craftHover'

const STAGES = [
  { id: 'monitor', label: 'Monitor', icon: '📡', hint: 'Scans live disruption feeds' },
  { id: 'impact', label: 'Impact', icon: '📊', hint: 'Ranks exposed orders & customers' },
  { id: 'sourcing', label: 'Sourcing', icon: '🔎', hint: 'Scores backup suppliers' },
  { id: 'negotiation', label: 'Negotiation', icon: '✉️', hint: 'Drafts outreach via n8n' },
  { id: 'budget', label: 'Budget', icon: '⚖️', hint: 'Enforces spend & policy rules' },
]

export default function PipelineStrip({ entries, status }) {
  const seen = new Set(entries.map((e) => e.agent))
  const last = [...entries].reverse().find((e) => STAGES.some((s) => s.id === e.agent))
  const lastRaw = entries[entries.length - 1]
  // after a loop-back the plan is "in" sourcing again
  const active = lastRaw?.agent === 'orchestrator' && status === 'sourcing' ? 'sourcing' : last?.agent
  const finished = status === 'approved' || status === 'escalated'

  const completedCount = finished
    ? STAGES.length
    : STAGES.filter((s) => seen.has(s.id) && s.id !== active).length + (active ? 0.5 : 0)
  const xpPct = Math.round((completedCount / STAGES.length) * 100)
  const lvl = Math.min(5, Math.max(1, Math.ceil(completedCount)))

  return (
    <div className="flex flex-col gap-3">
      {/* Minecraft XP / Quest Progress Bar */}
      <div className="flex items-center gap-3">
        <span className="shrink-0 bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/40">
          LVL {lvl}
        </span>
        <div className="mc-xp-track flex-1" role="progressbar" aria-valuenow={xpPct} aria-valuemin={0} aria-valuemax={100}>
          <div className="mc-xp-fill" style={{ width: `${Math.max(8, xpPct)}%` }} />
        </div>
        <span className="shrink-0 font-mono text-xs text-slate-300">{xpPct}%</span>
      </div>

      {/* Responsive Stage Blocks + Redstone Wire Connectors */}
      <div className="flex flex-wrap items-center gap-2">
        {STAGES.map((s, i) => {
          const done = seen.has(s.id) && (finished || s.id !== active)
          const isActive = !finished && s.id === active
          const wireLit = done || isActive
          return (
            <div key={s.id} className="flex items-center gap-2">
              <div
                {...craftTiltProps(8)}
                onPointerEnter={() => playCraftSfx('hover')}
                title={s.hint}
                className={`mc-interactive group flex min-w-[92px] cursor-default flex-col items-center rounded-xl border px-3.5 py-2.5 transition-all duration-300 sm:px-4 sm:py-3 ${
                  isActive
                    ? 'anim-active border-sky-400 bg-sky-500/15'
                    : done
                      ? 'border-emerald-500/60 bg-emerald-500/15'
                      : 'border-slate-600/60 bg-slate-900/50'
                }`}
              >
                <span className="mc-icon-bob text-xl sm:text-2xl">{s.icon}</span>
                <span className="mt-1 text-xs font-medium text-slate-100">{s.label}</span>
                <span className="mt-0.5 text-[10px] text-slate-400 opacity-85 transition-opacity group-hover:text-amber-200 group-hover:opacity-100">
                  {isActive ? '⚡ Active' : done ? '✔ Done' : 'Pending'}
                </span>
              </div>
              {i < STAGES.length - 1 && (
                <div className={`mc-redstone-wire hidden sm:block ${wireLit ? 'is-lit' : ''}`} aria-hidden="true" />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
