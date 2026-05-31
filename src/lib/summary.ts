import { baseWeightedPct, mean, median } from './stats'
import type { GroupBy } from './store'
import type { PropertyRecord } from './types'

export interface Kpis {
	count: number
	meanVal: number | null
	medianVal: number | null
	/** Base-weighted aggregate change across the whole filtered set. */
	aggPct: number | null
	medianPct: number | null
}

export function computeKpis(records: PropertyRecord[]): Kpis {
	const vals = records.map((r) => r.val)
	const pcts = records.map((r) => r.pct)
	return {
		count: records.length,
		meanVal: mean(vals),
		medianVal: median(vals),
		aggPct: baseWeightedPct(records),
		medianPct: median(pcts),
	}
}

export interface SummaryRow {
	key: string
	label: string
	count: number
	medianVal: number | null
	aggPct: number | null
}

/**
 * Break the filtered population down by neighborhood or class. Each row's
 * percent is base-weighted (sum of new / sum of prior), the honest way to
 * summarize a group's reassessment change.
 */
export function summarize(
	records: PropertyRecord[],
	groupBy: GroupBy,
	labelFor: (r: PropertyRecord) => string,
): SummaryRow[] {
	const groups = new Map<string, PropertyRecord[]>()
	for (const r of records) {
		const key = groupBy === 'nbhd' ? r.nbhd || '—' : r.classCode || '—'
		const arr = groups.get(key)
		if (arr) arr.push(r)
		else groups.set(key, [r])
	}
	const rows: SummaryRow[] = []
	for (const [key, rs] of groups) {
		rows.push({
			key,
			label: labelFor(rs[0]),
			count: rs.length,
			medianVal: median(rs.map((r) => r.val)),
			aggPct: baseWeightedPct(rs),
		})
	}
	// Most properties first — that's the order people scan.
	rows.sort((a, b) => b.count - a.count)
	return rows
}
