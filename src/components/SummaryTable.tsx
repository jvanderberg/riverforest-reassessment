import { Badge } from '@/components/ui/badge'
import { SENTINEL, fmtCurrency, fmtPct } from '@/lib/format'
import { type GroupBy, useFilteredRecords, useStore } from '@/lib/store'
import { summarize } from '@/lib/summary'
import type { PropertyRecord } from '@/lib/types'
import { useMemo } from 'react'

const labelers: Record<GroupBy, (r: PropertyRecord) => string> = {
	nbhd: (r) => `Nbhd ${r.nbhd || '—'}`,
	class: (r) => `${r.classCode} · ${r.classDesc}`,
}

/** Grouped breakdown of the filtered population, toggleable by neighborhood or
 *  class. Stays live: any filter updates this together with the KPIs + map. */
export function SummaryTable() {
	const records = useFilteredRecords()
	const groupBy = useStore((s) => s.groupBy)
	const setGroupBy = useStore((s) => s.setGroupBy)
	const rows = useMemo(
		() => summarize(records, groupBy, labelers[groupBy]),
		[records, groupBy],
	)

	return (
		<div className="rounded-md border border-border bg-card shadow-sm">
			<div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
				<h2 className="text-sm font-semibold">Breakdown</h2>
				<div
					className="flex rounded-md border border-border bg-muted p-0.5"
					aria-label="Group by"
				>
					<GroupToggle
						active={groupBy === 'nbhd'}
						onClick={() => setGroupBy('nbhd')}
					>
						Neighborhood
					</GroupToggle>
					<GroupToggle
						active={groupBy === 'class'}
						onClick={() => setGroupBy('class')}
					>
						Class
					</GroupToggle>
				</div>
			</div>

			<div className="max-h-72 overflow-y-auto thin-scroll">
				<table className="w-full text-xs">
					<thead className="sticky top-0 z-10 bg-muted text-muted-foreground">
						<tr>
							<th className="px-3 py-1.5 text-left font-medium">
								{groupBy === 'nbhd' ? 'Neighborhood' : 'Class'}
							</th>
							<th className="px-2 py-1.5 text-right font-medium">Parcels</th>
							<th className="px-3 py-1.5 text-right font-medium">
								Median value
							</th>
						</tr>
					</thead>
					<tbody>
						{rows.length === 0 ? (
							<tr>
								<td
									colSpan={3}
									className="px-3 py-6 text-center text-muted-foreground"
								>
									{SENTINEL} No parcels match the current filters.
								</td>
							</tr>
						) : (
							rows.map((row) => {
								const up = row.aggPct != null && row.aggPct > 0
								return (
									<tr
										key={row.key}
										className="border-b border-border last:border-0"
									>
										<td
											className="max-w-[10rem] truncate px-3 py-1.5"
											title={row.label}
										>
											{row.label}
										</td>
										<td className="px-2 py-1.5 text-right tabular-nums">
											{row.count}
										</td>
										<td className="px-3 py-1.5 text-right tabular-nums">
											<div>{fmtCurrency(row.medianVal)}</div>
											<div
												className={
													up
														? 'text-[0.7rem] text-destructive'
														: 'text-[0.7rem] text-muted-foreground'
												}
											>
												{fmtPct(row.aggPct)}
											</div>
										</td>
									</tr>
								)
							})
						)}
					</tbody>
				</table>
			</div>

			<div className="flex items-center justify-between border-t border-border px-3 py-1.5 text-[0.7rem] text-muted-foreground">
				<span>{rows.length} groups</span>
				<Badge variant="muted">{records.length} parcels</Badge>
			</div>
		</div>
	)
}

function GroupToggle({
	active,
	onClick,
	children,
}: {
	active: boolean
	onClick: () => void
	children: React.ReactNode
}) {
	return (
		<button
			type="button"
			aria-pressed={active}
			onClick={onClick}
			className={`rounded px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
				active
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground hover:text-foreground'
			}`}
		>
			{children}
		</button>
	)
}
