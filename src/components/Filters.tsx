import { useStore } from '@/lib/store'
import { Check, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'

interface Option {
	value: string
	label: string
	count: number
}

/** The two collapsible filter sections (class + neighborhood). Each shows
 *  selected/total counts, an All/None pair, and a scrollable checkbox body. */
export function Filters() {
	const records = useStore((s) => s.records)
	const selectedClasses = useStore((s) => s.selectedClasses)
	const selectedNbhds = useStore((s) => s.selectedNbhds)
	const toggleClass = useStore((s) => s.toggleClass)
	const setClasses = useStore((s) => s.setClasses)
	const toggleNbhd = useStore((s) => s.toggleNbhd)
	const setNbhds = useStore((s) => s.setNbhds)

	const classOptions = useMemo<Option[]>(() => {
		const m = new Map<string, { label: string; count: number }>()
		for (const r of records) {
			const e = m.get(r.classCode)
			if (e) e.count++
			else
				m.set(r.classCode, {
					label: `${r.classCode} · ${r.classDesc}`,
					count: 1,
				})
		}
		return [...m.entries()]
			.map(([value, v]) => ({ value, label: v.label, count: v.count }))
			.sort((a, b) => b.count - a.count)
	}, [records])

	const nbhdOptions = useMemo<Option[]>(() => {
		const m = new Map<string, number>()
		for (const r of records) m.set(r.nbhd, (m.get(r.nbhd) ?? 0) + 1)
		return [...m.entries()]
			.map(([value, count]) => ({
				value,
				label: `Neighborhood ${value}`,
				count,
			}))
			.sort((a, b) => a.value.localeCompare(b.value))
	}, [records])

	return (
		<div className="flex flex-col gap-2">
			<FilterSection
				title="Property class"
				options={classOptions}
				selected={selectedClasses}
				onToggle={toggleClass}
				onAll={() => setClasses([])}
				onNone={() => setClasses(['__none__'])}
			/>
			<FilterSection
				title="Neighborhood"
				options={nbhdOptions}
				selected={selectedNbhds}
				onToggle={toggleNbhd}
				onAll={() => setNbhds([])}
				onNone={() => setNbhds(['__none__'])}
			/>
		</div>
	)
}

function FilterSection({
	title,
	options,
	selected,
	onToggle,
	onAll,
	onNone,
}: {
	title: string
	options: Option[]
	selected: Set<string>
	onToggle: (v: string) => void
	onAll: () => void
	onNone: () => void
}) {
	const [open, setOpen] = useState(true)
	// Empty selection means "all"; a sentinel-only set means "none". Count the
	// actually-checked options so both edge cases read correctly.
	const isChecked = (v: string) => selected.size === 0 || selected.has(v)
	const selectedCount = options.reduce(
		(n, o) => n + (isChecked(o.value) ? 1 : 0),
		0,
	)

	return (
		<div className="rounded-md border border-border bg-card shadow-sm">
			<div className="flex items-center justify-between gap-2 px-2 py-1.5">
				<button
					type="button"
					onClick={() => setOpen((o) => !o)}
					aria-expanded={open}
					className="flex flex-1 items-center gap-1 text-left text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
				>
					<ChevronRight
						className={`size-3.5 text-muted-foreground transition-transform motion-reduce:transition-none ${
							open ? 'rotate-90' : ''
						}`}
					/>
					{title}
					<span className="ml-1 font-normal text-muted-foreground">
						{selectedCount}/{options.length}
					</span>
				</button>
				<div className="flex shrink-0 gap-1 text-[0.7rem]">
					<button
						type="button"
						onClick={onAll}
						className="text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-0.5"
					>
						All
					</button>
					<span className="text-border">/</span>
					<button
						type="button"
						onClick={onNone}
						className="text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-0.5"
					>
						None
					</button>
				</div>
			</div>
			{open && (
				<div className="max-h-44 overflow-y-auto border-t border-border thin-scroll">
					{options.map((opt) => {
						const checked = isChecked(opt.value)
						return (
							<button
								type="button"
								key={opt.value}
								aria-pressed={checked}
								onClick={() => onToggle(opt.value)}
								className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
							>
								<span
									aria-hidden
									className={`flex size-4 shrink-0 items-center justify-center rounded-sm border ${
										checked
											? 'border-primary bg-primary text-primary-foreground'
											: 'border-border'
									}`}
								>
									{checked && <Check className="size-3" strokeWidth={3} />}
								</span>
								<span className="flex-1 truncate" title={opt.label}>
									{opt.label}
								</span>
								<span className="tabular-nums text-muted-foreground">
									{opt.count}
								</span>
							</button>
						)
					})}
				</div>
			)}
		</div>
	)
}
