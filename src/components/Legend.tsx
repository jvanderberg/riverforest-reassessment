import { BINS, binFor } from '@/lib/bins'
import { useFilteredRecords, useStore } from '@/lib/store'
import { useMemo } from 'react'

/** Color-coded legend whose swatches are filter buttons. Clicking one isolates
 *  that change-bin on the map without touching the summary totals — visitors
 *  can probe "where are the 60%+ jumps?" without losing the denominator. */
export function Legend() {
	const records = useFilteredRecords()
	const selectedBins = useStore((s) => s.selectedBins)
	const toggleBin = useStore((s) => s.toggleBin)
	const clearBins = useStore((s) => s.clearBins)

	const counts = useMemo(() => {
		const m = new Map<string, number>()
		for (const r of records) {
			const key = binFor(r.pct)
			if (key) m.set(key, (m.get(key) ?? 0) + 1)
		}
		return m
	}, [records])

	const filtering = selectedBins.size > 0

	return (
		<div className="rounded-md border border-border bg-background/95 p-2 shadow-sm backdrop-blur">
			<div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
				<span className="text-[0.7rem] font-semibold uppercase tracking-wide text-muted-foreground">
					Value change ’
					{String(useStore.getState().manifest?.priorYear ?? 25).slice(-2)}→’
					{String(useStore.getState().manifest?.reassessmentYear ?? 26).slice(
						-2,
					)}
				</span>
				{filtering && (
					<button
						type="button"
						onClick={clearBins}
						className="text-[0.7rem] text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						Clear
					</button>
				)}
			</div>
			<div className="flex flex-col gap-0.5">
				{BINS.map((bin) => {
					const active = selectedBins.has(bin.key)
					const dimmed = filtering && !active
					return (
						<button
							key={bin.key}
							type="button"
							aria-pressed={active}
							onClick={() => toggleBin(bin.key)}
							title={`${bin.label} — click to isolate on map`}
							className={`flex items-center gap-2 rounded px-1 py-0.5 text-left text-[0.7rem] transition-opacity hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
								dimmed ? 'opacity-40' : ''
							} ${active ? 'bg-accent' : ''}`}
						>
							<span
								className="size-3 shrink-0 rounded-[3px] border border-black/10"
								style={{ background: bin.color }}
							/>
							<span className="flex-1 tabular-nums">{bin.label}</span>
							<span className="tabular-nums text-muted-foreground">
								{counts.get(bin.key) ?? 0}
							</span>
						</button>
					)
				})}
			</div>
		</div>
	)
}
