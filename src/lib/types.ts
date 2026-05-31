// Shapes shared by the extract pipeline and the browser app.

/** How a record's coordinates were resolved (for the provenance popover). */
export type PlacedBy = 'direct' | 'parent' | 'address' | 'none'

/** Which assessment stage a value came from. */
export type Stage = 'board' | 'certified' | 'mailed'

/** One property — the spine of the app. Written to records.json. */
export interface PropertyRecord {
	pin: string
	address: string
	city: string
	zip: string
	/** 3-digit Cook County class code. */
	classCode: string
	/** Human description joined from the class lookup. */
	classDesc: string
	/** Neighborhood code (e.g. "33020"). */
	nbhd: string
	/** Estimated 2026 market value (assessed ÷ level of assessment), or null. */
	val: number | null
	/** Estimated prior-year (2025) market value, or null. */
	prior: number | null
	/** Published 2026 total ASSESSED value (≈10% of market for homes). */
	assessed: number | null
	/** Published prior-year (2025) total assessed value. */
	assessedPrior: number | null
	stage: Stage | null
	priorStage: Stage | null
	/** Dollar change in estimated market value (val - prior), or null. */
	change: number | null
	/** Fractional change (0.43 = +43%), or null. */
	pct: number | null
	lat: number | null
	lon: number | null
	placedBy: PlacedBy
	/** True when a parcel polygon was found for this PIN. */
	hasPolygon: boolean
}

/** Per-source provenance, surfaced in the info popover. */
export interface SourceMeta {
	name: string
	url: string
	dataset: string
	rowCount: number
	license: string
}

export interface Manifest {
	jurisdiction: string
	reassessmentYear: number
	priorYear: number
	generatedAt: string
	recordCount: number
	/** Records with a parcel polygon or a fallback coordinate (shown on map). */
	mappableCount: number
	/** Tally of how each record was placed on the map. */
	placement: Record<PlacedBy, number>
	polygonCount: number
	sources: Record<string, SourceMeta>
}

/** Properties baked into each GeoJSON feature so popups need no lookup. */
export interface FeatureProps {
	pin: string
	address: string
	classCode: string
	val: number | null
	prior: number | null
	pct: number | null
}
