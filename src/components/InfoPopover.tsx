import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from '@/components/ui/popover'
import { useStore } from '@/lib/store'
import { Info } from 'lucide-react'

/** Always-available "?" that discloses the seams: every source URL, the data
 *  freshness stamp, and a frank note about properties not shown on the map. */
export function InfoPopover() {
	const manifest = useStore((s) => s.manifest)

	const asOf = manifest
		? new Date(manifest.generatedAt).toLocaleDateString('en-US', {
				year: 'numeric',
				month: 'long',
				day: 'numeric',
			})
		: null

	const unmapped = manifest ? manifest.recordCount - manifest.mappableCount : 0

	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label="About this data"
					className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground shadow-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
				>
					<Info className="size-4" />
				</button>
			</PopoverTrigger>
			<PopoverContent align="end" className="w-80">
				<h3 className="text-sm font-semibold">About this data</h3>
				{asOf && (
					<p className="mt-1 text-xs text-muted-foreground">
						Data as of{' '}
						<span className="font-medium text-foreground">{asOf}</span>. Shows
						the {manifest?.reassessmentYear} reassessment versus{' '}
						{manifest?.priorYear} for {manifest?.jurisdiction}, IL.
					</p>
				)}

				<div className="mt-2 space-y-1.5">
					{manifest &&
						Object.values(manifest.sources).map((src) => (
							<div key={src.url} className="text-xs">
								<a
									href={src.url}
									target="_blank"
									rel="noreferrer"
									className="font-medium text-primary hover:underline"
								>
									{src.name}
								</a>
								<div className="text-[0.7rem] text-muted-foreground">
									{src.rowCount.toLocaleString()} rows · {src.license}
								</div>
							</div>
						))}
				</div>

				<div className="mt-2 border-t border-border pt-2 text-[0.7rem] text-muted-foreground">
					{manifest && (
						<p>
							Known gap: {unmapped.toLocaleString()} of{' '}
							{manifest.recordCount.toLocaleString()} parcels (
							{((unmapped / manifest.recordCount) * 100).toFixed(1)}%) lack both
							a parcel polygon and a coordinate, so they appear in the totals
							but not on the map. Values shown use the latest assessment stage
							(Board → Certified → mailed).
						</p>
					)}
				</div>
			</PopoverContent>
		</Popover>
	)
}
