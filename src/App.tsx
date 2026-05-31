import { InfoPopover } from '@/components/InfoPopover'
import { Kpis } from '@/components/Kpis'
import { Legend } from '@/components/Legend'
import { MapView } from '@/components/Map'
import { Sidebar } from '@/components/Sidebar'
import { Button } from '@/components/ui/button'
import { useStore } from '@/lib/store'
import { writeUrl } from '@/lib/url'
import { Check, Filter as FilterIcon, Moon, Share2, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const SYSTEM_THEME: 'light' | 'dark' =
	typeof matchMedia !== 'undefined' &&
	matchMedia('(prefers-color-scheme: dark)').matches
		? 'dark'
		: 'light'

export default function App() {
	const status = useStore((s) => s.status)
	const error = useStore((s) => s.error)
	const load = useStore((s) => s.load)
	const theme = useStore((s) => s.theme)
	const drawerOpen = useStore((s) => s.drawerOpen)
	const setDrawerOpen = useStore((s) => s.setDrawerOpen)

	const loading = status === 'loading'

	// Kick off the data fetch once.
	useEffect(() => {
		load()
	}, [load])

	// Apply the theme class to <html> so the basemap + chrome stay in sync.
	useEffect(() => {
		document.documentElement.classList.toggle('dark', theme === 'dark')
	}, [theme])

	// Persist view state to the URL (debounced replaceState — back button stays
	// useful). Subscribes to every slice that defines the shareable view.
	const selectedClasses = useStore((s) => s.selectedClasses)
	const selectedNbhds = useStore((s) => s.selectedNbhds)
	const selectedBins = useStore((s) => s.selectedBins)
	const groupBy = useStore((s) => s.groupBy)
	const highlightedPin = useStore((s) => s.highlightedPin)
	useEffect(() => {
		const id = setTimeout(() => {
			writeUrl({
				classes: selectedClasses,
				nbhds: selectedNbhds,
				bins: selectedBins,
				group: groupBy,
				pin: highlightedPin,
				theme,
				systemTheme: SYSTEM_THEME,
			})
		}, 200)
		return () => clearTimeout(id)
	}, [
		selectedClasses,
		selectedNbhds,
		selectedBins,
		groupBy,
		highlightedPin,
		theme,
	])

	return (
		<div className="flex h-dvh flex-col overflow-hidden">
			<Header />

			<div className="relative flex flex-1 overflow-hidden">
				{/* Sidebar: static column ≥md, slide-in drawer below. */}
				<aside
					className={`absolute z-[1000] h-full w-[20rem] max-w-[85vw] shrink-0 border-r border-border bg-background shadow-xl transition-transform motion-reduce:transition-none md:static md:z-auto md:translate-x-0 md:shadow-none ${
						drawerOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
					}`}
				>
					{drawerOpen && (
						<button
							type="button"
							aria-label="Close filters"
							onClick={() => setDrawerOpen(false)}
							className="absolute right-2 top-2 z-10 rounded-md p-1 text-muted-foreground hover:bg-accent md:hidden"
						>
							<X className="size-5" />
						</button>
					)}
					{status === 'error' ? (
						<ErrorCard
							message={error?.message}
							url={error?.url}
							status={error?.status}
							onRetry={load}
						/>
					) : (
						<Sidebar loading={loading} />
					)}
				</aside>

				{/* Map fills the rest. */}
				<main className="relative flex-1">
					<MapView />

					{/* Legend: bottom-left, thumb-reachable, clear of the drawer trigger. */}
					<div className="pointer-events-auto absolute bottom-4 left-3 z-[800]">
						<Legend />
					</div>

					{/* Mobile: floating KPI card + filters rail tab when drawer closed. */}
					{!drawerOpen && (
						<>
							<div className="absolute left-3 right-3 top-3 z-[700] md:hidden">
								<div className="rounded-md border border-border bg-background/95 p-2 shadow-md backdrop-blur">
									<Kpis loading={loading} />
								</div>
							</div>
							<button
								type="button"
								onClick={() => setDrawerOpen(true)}
								className="absolute bottom-4 left-1/2 z-[810] flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-primary px-4 py-2 text-xs font-medium text-primary-foreground shadow-lg md:hidden"
							>
								<FilterIcon className="size-4" /> Filters &amp; summary
							</button>
						</>
					)}
				</main>
			</div>
		</div>
	)
}

function Header() {
	const manifest = useStore((s) => s.manifest)
	const theme = useStore((s) => s.theme)
	const toggleTheme = useStore((s) => s.toggleTheme)
	const asOf = manifest
		? new Date(manifest.generatedAt).toLocaleDateString('en-US', {
				month: 'short',
				day: 'numeric',
				year: 'numeric',
			})
		: null

	return (
		<header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-3 py-2">
			<div className="min-w-0">
				<h1 className="truncate text-sm font-semibold leading-tight">
					River Forest{' '}
					<span className="text-muted-foreground">2026 Reassessment</span>
				</h1>
				<p className="truncate text-[0.7rem] text-muted-foreground">
					Every parcel's estimated market value &amp; year-over-year change
					{asOf ? ` · Data as of ${asOf}` : ''}
				</p>
			</div>
			<div className="flex shrink-0 items-center gap-1.5">
				<ShareButton />
				<Button
					variant="outline"
					size="icon"
					aria-label={
						theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
					}
					aria-pressed={theme === 'dark'}
					onClick={toggleTheme}
				>
					{theme === 'dark' ? <Sun /> : <Moon />}
				</Button>
				<InfoPopover />
			</div>
		</header>
	)
}

function ShareButton() {
	const [copied, setCopied] = useState(false)
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
	return (
		<Button
			variant="outline"
			size="sm"
			onClick={() => {
				navigator.clipboard?.writeText(location.href)
				setCopied(true)
				if (timer.current) clearTimeout(timer.current)
				timer.current = setTimeout(() => setCopied(false), 1800)
			}}
		>
			{copied ? <Check /> : <Share2 />}
			<span className="hidden sm:inline">
				{copied ? 'Copied' : 'Share view'}
			</span>
		</Button>
	)
}

function ErrorCard({
	message,
	url,
	status,
	onRetry,
}: {
	message?: string
	url?: string
	status?: number
	onRetry: () => void
}) {
	return (
		<div className="flex h-full flex-col items-start gap-2 p-4">
			<div className="w-full rounded-md border border-destructive/40 bg-destructive/5 p-3">
				<h2 className="text-sm font-semibold text-destructive">
					Couldn't load the data
				</h2>
				<p className="mt-1 text-xs text-muted-foreground">{message}</p>
				{url && (
					<p className="mt-1 break-all text-[0.7rem] text-muted-foreground">
						{status ? `HTTP ${status} · ` : ''}
						{url}
					</p>
				)}
				<Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
					Retry
				</Button>
			</div>
		</div>
	)
}
