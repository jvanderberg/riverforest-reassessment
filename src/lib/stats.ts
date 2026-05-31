// Pure numeric helpers that drive the headline numbers. These are the
// functions that, if quietly wrong, would mislead every visitor — so they're
// unit-tested directly (test/stats.test.ts).

/** Arithmetic mean, ignoring null/non-finite. null when no valid values. */
export function mean(values: ReadonlyArray<number | null>): number | null {
	let sum = 0
	let n = 0
	for (const v of values) {
		if (v != null && Number.isFinite(v)) {
			sum += v
			n++
		}
	}
	return n === 0 ? null : sum / n
}

/** Median (linear interpolation between the two middle values). */
export function median(values: ReadonlyArray<number | null>): number | null {
	const xs: number[] = []
	for (const v of values) {
		if (v != null && Number.isFinite(v)) xs.push(v)
	}
	if (xs.length === 0) return null
	xs.sort((a, b) => a - b)
	const mid = (xs.length - 1) / 2
	const lo = Math.floor(mid)
	const hi = Math.ceil(mid)
	return (xs[lo] + xs[hi]) / 2
}

/**
 * Base-weighted aggregate percent change: sum(current) / sum(base) - 1.
 * This is the correct way to summarize a group's change — a plain average of
 * per-parcel percents over-weights cheap parcels with volatile ratios.
 * Returns null when the base sum is zero or no paired rows exist.
 */
export function baseWeightedPct(
	rows: ReadonlyArray<{ val: number | null; prior: number | null }>,
): number | null {
	let cur = 0
	let base = 0
	let n = 0
	for (const r of rows) {
		if (
			r.val != null &&
			r.prior != null &&
			Number.isFinite(r.val) &&
			Number.isFinite(r.prior)
		) {
			cur += r.val
			base += r.prior
			n++
		}
	}
	if (n === 0 || base === 0) return null
	return cur / base - 1
}

export function sum(values: ReadonlyArray<number | null>): number {
	let s = 0
	for (const v of values) {
		if (v != null && Number.isFinite(v)) s += v
	}
	return s
}
