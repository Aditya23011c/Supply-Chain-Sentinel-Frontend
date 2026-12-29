import { craftTiltProps, playCraftSfx } from '../lib/craftHover'

const DOT = { approved: 'bg-emerald-400', escalated: 'bg-red-400' }

export default function PlanFeed({ plans, selected, onSelect, onDelete }) {
  return (
    <div className="flex flex-col gap-2">
      {plans.length === 0 && <p className="text-sm text-slate-400">No plans yet. Trigger a disruption.</p>}
      {plans.map((p) => (
        <div
          key={p.plan_id}
          {...craftTiltProps(5)}
          className={`mc-interactive group relative rounded-lg border p-3 text-left transition ${
            selected === p.plan_id ? 'border-cyan-300 bg-sky-500/20' : 'glass hover:border-cyan-300/60'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              playCraftSfx('click')
              onSelect(p.plan_id)
            }}
            className="w-full text-left"
          >
            <div className="flex items-center justify-between gap-2 pr-6">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${DOT[p.status] || 'animate-pulse bg-sky-400'}`} />
                <span className="text-xs font-semibold uppercase text-slate-200">{p.status}</span>
                {p.location && (
                  <span className="bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-bold text-cyan-200">{p.location}</span>
                )}
              </div>
            </div>
            <div className="mt-1 line-clamp-2 text-sm text-slate-100">{p.event || 'Detecting…'}</div>
            <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
              <span>{p.plan_id}</span>
              {p.value_at_risk ? <span>₹{Number(p.value_at_risk).toLocaleString('en-IN')}</span> : null}
            </div>
          </button>
          {onDelete && (
            <button
              type="button"
              title="Delete plan"
              onClick={(e) => {
                e.stopPropagation()
                playCraftSfx('click')
                onDelete(p.plan_id)
              }}
              className="absolute right-2 top-2 px-1.5 py-0.5 text-xs text-slate-400 opacity-70 transition hover:bg-rose-500/30 hover:text-rose-200 hover:opacity-100"
            >
              ✕
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
