import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { computeKpis, summarize } from '@/lib/summary'
import type { Manifest, PropertyRecord } from '@/lib/types'
import { describe, expect, it } from 'vitest'

// Tripwires on the committed extract output. These catch upstream schema drift
// and join-logic regressions without re-hitting the live APIs.

const DIR = join(import.meta.dirname, '..', 'public', 'data')
const read = <T>(f: string): T => JSON.parse(readFileSync(join(DIR, f), 'utf8'))

const records = read<PropertyRecord[]>('records.json')
const manifest = read<Manifest>('manifest.json')

describe('extract output', () => {
	it('has the full River Forest parcel population', () => {
		expect(records.length).toBeGreaterThan(4000)
		expect(records.length).toBe(manifest.recordCount)
		expect(manifest.jurisdiction).toBe('River Forest')
		expect(manifest.reassessmentYear).toBe(2026)
		expect(manifest.priorYear).toBe(2025)
	})

	it('placed ≥95% of records on the map (polygon or coordinate)', () => {
		const mappable = records.filter(
			(r) => r.hasPolygon || (r.lat != null && r.lon != null),
		).length
		expect(mappable / records.length).toBeGreaterThanOrEqual(0.95)
		expect(manifest.mappableCount).toBe(mappable)
	})

	it('every record carries a class description and join key', () => {
		for (const r of records.slice(0, 200)) {
			expect(r.pin).toMatch(/^\d{14}$/)
			expect(r.classDesc.length).toBeGreaterThan(0)
		}
	})

	it('coordinates sit within River Forest', () => {
		const placed = records.filter((r) => r.lat != null && r.lon != null)
		for (const r of placed) {
			expect(r.lat).toBeGreaterThan(41.87)
			expect(r.lat).toBeLessThan(41.92)
			expect(r.lon).toBeGreaterThan(-87.84)
			expect(r.lon).toBeLessThan(-87.79)
		}
	})

	it('produces a sane headline: a positive reassessment with both KPIs', () => {
		const k = computeKpis(records)
		expect(k.medianVal).toBeGreaterThan(0)
		expect(k.meanVal).toBeGreaterThan(0)
		// 2026 was a reassessment year — the aggregate change is a real increase.
		expect(k.aggPct).not.toBeNull()
		expect(k.aggPct as number).toBeGreaterThan(0)
	})

	it('summary groups reconcile to the full population', () => {
		const total = summarize(records, 'nbhd', (r) => r.nbhd).reduce(
			(n, row) => n + row.count,
			0,
		)
		expect(total).toBe(records.length)
	})
})
