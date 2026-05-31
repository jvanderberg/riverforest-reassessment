import { fmtCurrency, fmtPct } from '@/lib/format'
import { useStore } from '@/lib/store'
import { Search as SearchIcon, X } from 'lucide-react'
import { useMemo, useState } from 'react'

/** Address / PIN search. Selecting a result commits the highlighted PIN (which
 *  the map pans to and the URL captures) — keystrokes themselves don't touch
 *  the URL. */
export function Search() {
	const records = useStore((s) => s.records)
	const search = useStore((s) => s.search)
	const setSearch = useStore((s) => s.setSearch)
	const setHighlightedPin = useStore((s) => s.setHighlightedPin)
	const [focused, setFocused] = useState(false)

	const results = useMemo(() => {
		const q = search.trim().toLowerCase()
		if (q.length < 2) return []
		const digits = q.replace(/\D/g, '')
		const out = []
		for (const r of records) {
			const addrMatch = r.address.toLowerCase().includes(q)
			const pinMatch = digits.length >= 3 && r.pin.includes(digits)
			if (addrMatch || pinMatch) {
				out.push(r)
				if (out.length >= 12) break
			}
		}
		return out
	}, [records, search])

	return (
		<div className="relative">
			<div className="relative">
				<SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
				<input
					type="text"
					inputMode="search"
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					onFocus={() => setFocused(true)}
					onBlur={() => setTimeout(() => setFocused(false), 150)}
					placeholder="Search address or PIN…"
					aria-label="Search by address or PIN"
					className="h-9 w-full rounded-md border border-border bg-background pl-9 pr-9 text-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
				/>
				{search && (
					<button
						type="button"
						aria-label="Clear search"
						onClick={() => setSearch('')}
						className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<X className="size-4" />
					</button>
				)}
			</div>

			{focused && results.length > 0 && (
				<ul className="absolute z-[1000] mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-border bg-popover shadow-md thin-scroll">
					{results.map((r) => (
						<li key={r.pin}>
							<button
								type="button"
								onMouseDown={(e) => {
									e.preventDefault()
									setHighlightedPin(r.pin)
									setSearch(r.address || r.pin)
									setFocused(false)
								}}
								className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
							>
								<span className="min-w-0 flex-1">
									<span className="block truncate font-medium">
										{r.address || '(no address)'}
									</span>
									<span className="block truncate text-[0.7rem] text-muted-foreground">
										{r.pin} · {r.classCode}
									</span>
								</span>
								<span className="shrink-0 text-right tabular-nums">
									<span className="block">{fmtCurrency(r.val)}</span>
									<span
										className={
											r.pct != null && r.pct > 0
												? 'block text-[0.7rem] text-destructive'
												: 'block text-[0.7rem] text-muted-foreground'
										}
									>
										{fmtPct(r.pct)}
									</span>
								</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	)
}
