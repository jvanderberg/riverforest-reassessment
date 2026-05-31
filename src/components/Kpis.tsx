import { fmtCurrency, fmtPct } from '@/lib/format'
import { useFilteredRecords } from '@/lib/store'
import { computeKpis } from '@/lib/summary'
import { useMemo } from 'react'

/** Two hero numbers above the fold: median + average market value, each with
 *  its reassessment change. Median is shown alongside the mean because civic
 *  value distributions are right-skewed and the mean alone misleads. */
export function Kpis({ loading = false }: { loading?: boolean }) {
	const records = useFilteredRecords()
	const k = useMemo(() => computeKpis(records), [records])

	if (loading) {
		return (
			<div className="grid grid-cols-2 gap-2">
				<KpiSkeleton />
				<KpiSkeleton />
			</div>
		)
	}

	return (
		<div className="grid grid-cols-2 gap-2">
			<KpiCard
				label="Median market value"
				value={fmtCurrency(k.medianVal)}
				sub={k.medianPct}
				subLabel="median change"
			/>
			<KpiCard
				label="Average market value"
				value={fmtCurrency(k.meanVal)}
				sub={k.aggPct}
				subLabel="overall change"
			/>
		</div>
	)
}

function KpiCard({
	label,
	value,
	sub,
	subLabel,
}: {
	label: string
	value: string
	sub: number | null
	subLabel: string
}) {
	const up = sub != null && sub > 0
	const down = sub != null && sub < 0
	return (
		<div className="rounded-lg border border-border bg-card px-3.5 py-3 shadow-sm">
			<div className="text-[0.7rem] font-medium uppercase tracking-wide text-muted-foreground">
				{label}
			</div>
			<div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
				{value}
			</div>
			<div className="mt-1.5 flex items-center gap-1.5 text-xs">
				<span
					className={`inline-flex items-center rounded px-1.5 py-0.5 font-semibold tabular-nums ${
						up
							? 'bg-destructive/10 text-destructive'
							: down
								? 'bg-primary/10 text-primary'
								: 'bg-muted text-muted-foreground'
					}`}
				>
					{fmtPct(sub)}
				</span>
				<span className="text-muted-foreground">{subLabel}</span>
			</div>
		</div>
	)
}

function KpiSkeleton() {
	return (
		<div className="rounded-md border border-border bg-card px-3 py-2.5 shadow-sm">
			<div className="h-3 w-20 animate-pulse rounded bg-muted" />
			<div className="mt-2 h-7 w-28 animate-pulse rounded bg-muted" />
			<div className="mt-2 h-3 w-24 animate-pulse rounded bg-muted" />
		</div>
	)
}
