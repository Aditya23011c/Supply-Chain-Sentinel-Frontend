import { craftTiltProps, playCraftSfx } from '../lib/craftHover'

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN')

const TIER_BADGE = {
  A: 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/60',
  B: 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-300/60',
  C: 'bg-slate-400/20 text-slate-200 ring-1 ring-slate-300/40',
}

export default function ImpactPanel({ impact }) {
  if (!impact) {
    return <p className="text-sm text-slate-400">Waiting for Impact Agent to analyze affected orders…</p>
  }

  const orders = impact.ranked_impact_report || []
  const count = (impact.affected_orders || []).length

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div {...craftTiltProps(6)} className="mc-interactive rounded-xl border border-amber-400/40 bg-amber-500/15 p-3">
          <div className="text-xs text-amber-200/80">Orders at risk</div>
          <div className="mt-0.5 text-xl font-bold text-amber-100">{count}</div>
        </div>
        <div {...craftTiltProps(6)} className="mc-interactive rounded-xl border border-rose-400/40 bg-rose-500/15 p-3">
          <div className="text-xs text-rose-200/80">Total value exposed</div>
          <div className="mt-0.5 text-xl font-bold text-rose-100">{money(impact.total_value_at_risk)}</div>
        </div>
        <div {...craftTiltProps(6)} className="mc-interactive rounded-xl border border-cyan-400/40 bg-cyan-500/15 p-3">
          <div className="text-xs text-cyan-200/80">Re-sourcing target</div>
          <div className="mt-0.5 text-base font-bold text-cyan-100">
            {Number(impact.resource_quantity || 0).toLocaleString('en-IN')} units · {impact.resource_category}
          </div>
        </div>
      </div>

      {orders.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {orders.map((o) => {
            const sevPct = Math.min(100, Math.round((o.severity_score || 0) * 100))
            return (
              <div
                key={o.order_id}
                {...craftTiltProps(6)}
                onPointerEnter={() => playCraftSfx('hover')}
                className="mc-interactive rounded-xl border border-slate-600/60 bg-slate-900/55 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-300">{o.order_id}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TIER_BADGE[o.customer_tier] || TIER_BADGE.C}`}>
                    Tier {o.customer_tier}
                  </span>
                </div>
                <div className="mt-1 font-semibold text-slate-100">{o.customer}</div>
                <div className="text-xs text-slate-300">{o.product}</div>
                <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
                  <span>{money(o.order_value)}</span>
                  <span>Due {o.due_date}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-2 flex-1 bg-slate-800">
                    <div className="h-full bg-gradient-to-r from-amber-400 to-rose-500" style={{ width: `${sevPct}%` }} />
                  </div>
                  <span className="font-mono text-[11px] text-amber-200">{sevPct}%</span>
                  {o.sla_penalty_pct > 0 && (
                    <span className="bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                      -{o.sla_penalty_pct}% SLA
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
