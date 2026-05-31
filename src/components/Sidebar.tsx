import { Filters } from '@/components/Filters'
import { Kpis } from '@/components/Kpis'
import { Search } from '@/components/Search'
import { SummaryTable } from '@/components/SummaryTable'
import { Button } from '@/components/ui/button'
import { useFilteredRecords, useStore } from '@/lib/store'
import { RotateCcw } from 'lucide-react'

export function Sidebar({ loading = false }: { loading?: boolean }) {
	const filtered = useFilteredRecords()
	const records = useStore((s) => s.records)
	const resetFilters = useStore((s) => s.resetFilters)
	const selectedClasses = useStore((s) => s.selectedClasses)
	const selectedNbhds = useStore((s) => s.selectedNbhds)
	const selectedBins = useStore((s) => s.selectedBins)
	const search = useStore((s) => s.search)

	const filtersActive =
		selectedClasses.size > 0 ||
		selectedNbhds.size > 0 ||
		selectedBins.size > 0 ||
		search.length > 0
	const empty = !loading && records.length > 0 && filtered.length === 0

	return (
		<div className="flex h-full flex-col gap-3 overflow-y-auto p-3 thin-scroll">
			<Search />
			<Kpis loading={loading} />

			{empty ? (
				<div className="rounded-md border border-border bg-card p-4 text-center text-xs shadow-sm">
					<p className="text-muted-foreground">
						No parcels match the current filters.
					</p>
					<Button
						variant="outline"
						size="sm"
						className="mt-2"
						onClick={resetFilters}
					>
						<RotateCcw /> Reset filters
					</Button>
				</div>
			) : (
				<SummaryTable />
			)}

			<div className="flex items-center justify-between px-0.5">
				<h2 className="text-sm font-semibold">Filters</h2>
				{filtersActive && (
					<button
						type="button"
						onClick={resetFilters}
						className="flex items-center gap-1 text-[0.7rem] text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
					>
						<RotateCcw className="size-3" /> Reset
					</button>
				)}
			</div>
			<Filters />

			<p className="mt-auto px-0.5 pt-2 text-[0.65rem] leading-relaxed text-muted-foreground">
				Estimated market values, derived from the Cook County Assessor's
				assessed values via each class's level of assessment (10% residential,
				25% commercial). A reassessment changes a property's value, not its tax
				bill directly. Use the ? for sources and caveats.
			</p>
		</div>
	)
}
