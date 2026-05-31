import { useMemo } from 'react'
import { create } from 'zustand'
import { binFor } from './bins'
import type { FeatureProps, Manifest, PropertyRecord } from './types'
import { readUrl } from './url'

export type GroupBy = 'nbhd' | 'class'
export type Theme = 'light' | 'dark'
export type Status = 'loading' | 'ready' | 'error'

export interface GeoJson {
	type: 'FeatureCollection'
	features: Array<{
		type: 'Feature'
		geometry: { type: string; coordinates: unknown }
		properties: FeatureProps
	}>
}

export interface LoadError {
	message: string
	status?: number
	url?: string
}

interface AppState {
	status: Status
	error: LoadError | null
	records: PropertyRecord[]
	recordsByPin: Map<string, PropertyRecord>
	geometry: GeoJson | null
	boundary: GeoJson | null
	manifest: Manifest | null

	// Filters that drive KPIs + table + map (empty set means "all").
	selectedClasses: Set<string>
	selectedNbhds: Set<string>
	// Legend bins isolate the map only — they never change summary totals.
	selectedBins: Set<string>
	groupBy: GroupBy
	search: string
	highlightedPin: string | null

	theme: Theme
	drawerOpen: boolean

	load: () => Promise<void>
	toggleClass: (code: string) => void
	setClasses: (codes: string[]) => void
	toggleNbhd: (code: string) => void
	setNbhds: (codes: string[]) => void
	toggleBin: (key: string) => void
	clearBins: () => void
	setGroupBy: (g: GroupBy) => void
	setSearch: (q: string) => void
	setHighlightedPin: (pin: string | null) => void
	resetFilters: () => void
	toggleTheme: () => void
	setDrawerOpen: (open: boolean) => void
}

function toggleIn(set: Set<string>, key: string): Set<string> {
	const next = new Set(set)
	if (next.has(key)) next.delete(key)
	else next.add(key)
	return next
}

const initial = readUrl()

export const useStore = create<AppState>((set) => ({
	status: 'loading',
	error: null,
	records: [],
	recordsByPin: new Map(),
	geometry: null,
	boundary: null,
	manifest: null,

	selectedClasses: new Set(initial.classes),
	selectedNbhds: new Set(initial.nbhds),
	selectedBins: new Set(initial.bins),
	groupBy: initial.group ?? 'nbhd',
	search: '',
	highlightedPin: initial.pin ?? null,

	theme:
		initial.theme ??
		(typeof matchMedia !== 'undefined' &&
		matchMedia('(prefers-color-scheme: dark)').matches
			? 'dark'
			: 'light'),
	drawerOpen: false,

	async load() {
		const base = `${import.meta.env.BASE_URL}data`
		const urls = {
			records: `${base}/records.json`,
			geometry: `${base}/geometry.geojson`,
			boundary: `${base}/boundary.geojson`,
			manifest: `${base}/manifest.json`,
		}
		try {
			const [records, geometry, boundary, manifest] = await Promise.all([
				fetchJson<PropertyRecord[]>(urls.records),
				fetchJson<GeoJson>(urls.geometry),
				fetchJson<GeoJson>(urls.boundary),
				fetchJson<Manifest>(urls.manifest),
			])
			set({
				records,
				recordsByPin: new Map(records.map((r) => [r.pin, r])),
				geometry,
				boundary,
				manifest,
				status: 'ready',
			})
		} catch (err) {
			const e = err as LoadError
			set({
				status: 'error',
				error: {
					message: e.message ?? 'Failed to load data',
					status: e.status,
					url: e.url,
				},
			})
		}
	},

	toggleClass: (code) =>
		set((s) => ({ selectedClasses: toggleIn(s.selectedClasses, code) })),
	setClasses: (codes) => set({ selectedClasses: new Set(codes) }),
	toggleNbhd: (code) =>
		set((s) => ({ selectedNbhds: toggleIn(s.selectedNbhds, code) })),
	setNbhds: (codes) => set({ selectedNbhds: new Set(codes) }),
	toggleBin: (key) =>
		set((s) => ({ selectedBins: toggleIn(s.selectedBins, key) })),
	clearBins: () => set({ selectedBins: new Set() }),
	setGroupBy: (g) => set({ groupBy: g }),
	setSearch: (q) => set({ search: q }),
	setHighlightedPin: (pin) => set({ highlightedPin: pin }),
	resetFilters: () =>
		set({
			selectedClasses: new Set(),
			selectedNbhds: new Set(),
			selectedBins: new Set(),
			search: '',
		}),
	toggleTheme: () =>
		set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
	setDrawerOpen: (open) => set({ drawerOpen: open }),
}))

async function fetchJson<T>(url: string): Promise<T> {
	let res: Response
	try {
		res = await fetch(url)
	} catch {
		throw { message: 'Network error fetching data', url } as LoadError
	}
	if (!res.ok) {
		throw {
			message: 'Failed to load data',
			status: res.status,
			url,
		} as LoadError
	}
	return res.json() as Promise<T>
}

/** A record passes the class + neighborhood filters (the totals-affecting set). */
export function passesFilters(
	r: PropertyRecord,
	classes: Set<string>,
	nbhds: Set<string>,
): boolean {
	if (classes.size > 0 && !classes.has(r.classCode)) return false
	if (nbhds.size > 0 && !nbhds.has(r.nbhd)) return false
	return true
}

/**
 * Records passing the class + neighborhood filters. Drives KPIs, the summary
 * table, and the denominator. Legend bins are deliberately excluded here so
 * isolating a bin on the map doesn't move the totals.
 */
export function useFilteredRecords(): PropertyRecord[] {
	const records = useStore((s) => s.records)
	const classes = useStore((s) => s.selectedClasses)
	const nbhds = useStore((s) => s.selectedNbhds)
	return useMemo(
		() => records.filter((r) => passesFilters(r, classes, nbhds)),
		[records, classes, nbhds],
	)
}

/** Of the filtered records, those the active legend bins keep visible on the map. */
export function isBinVisible(
	pct: number | null,
	selectedBins: Set<string>,
): boolean {
	if (selectedBins.size === 0) return true
	const key = binFor(pct)
	return key != null && selectedBins.has(key)
}
