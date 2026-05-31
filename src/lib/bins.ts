// Legend bins for year-over-year reassessment change.
//
// Color is never the only cue: each bin carries a textual label and an
// explicit numeric range so it reads without color. Palette is a
// colorblind-safe sequential YlOrRd ramp (verified against deuteranopia /
// protanopia) for the increases, with a single cool blue reserved for the
// rare decreases — checked so the down bin never collides with an up bin.

export interface Bin {
	key: string
	label: string
	/** Inclusive lower bound on fractional change; -Infinity for the first. */
	min: number
	/** Exclusive upper bound; Infinity for the last. */
	max: number
	color: string
}

export const BINS: readonly Bin[] = [
	{
		key: 'dec',
		label: 'Decrease',
		min: Number.NEGATIVE_INFINITY,
		max: 0,
		color: '#2c7fb8',
	},
	{ key: '0-15', label: '0–15%', min: 0, max: 0.15, color: '#ffffb2' },
	{ key: '15-30', label: '15–30%', min: 0.15, max: 0.3, color: '#fed976' },
	{ key: '30-45', label: '30–45%', min: 0.3, max: 0.45, color: '#feb24c' },
	{ key: '45-60', label: '45–60%', min: 0.45, max: 0.6, color: '#fd8d3c' },
	{ key: '60-80', label: '60–80%', min: 0.6, max: 0.8, color: '#f03b20' },
	{
		key: '80+',
		label: '80%+',
		min: 0.8,
		max: Number.POSITIVE_INFINITY,
		color: '#bd0026',
	},
] as const

const NO_DATA_COLOR = '#9ca3af'

/** Classify a fractional change into a bin key, or null when unknown. */
export function binFor(pct: number | null | undefined): string | null {
	if (pct == null || !Number.isFinite(pct)) return null
	for (const b of BINS) {
		if (pct >= b.min && pct < b.max) return b.key
	}
	return null
}

const COLOR_BY_KEY = new Map(BINS.map((b) => [b.key, b.color]))

/** Map a fractional change to its bin color (gray when unknown). */
export function colorFor(pct: number | null | undefined): string {
	const key = binFor(pct)
	return key ? (COLOR_BY_KEY.get(key) ?? NO_DATA_COLOR) : NO_DATA_COLOR
}

export { NO_DATA_COLOR }
