import { baseWeightedPct, mean, median, sum } from '@/lib/stats'
import { describe, expect, it } from 'vitest'

describe('median', () => {
	it('returns the middle value for odd counts', () => {
		expect(median([3, 1, 2])).toBe(2)
	})
	it('interpolates between the two middle values for even counts', () => {
		expect(median([1, 2, 3, 4])).toBe(2.5)
	})
	it('ignores null and non-finite values', () => {
		expect(median([1, null, 3, Number.NaN])).toBe(2)
	})
	it('returns null when there are no valid values', () => {
		expect(median([null, null])).toBeNull()
		expect(median([])).toBeNull()
	})
	it('is unmoved by an extreme outlier (the reason we show it)', () => {
		expect(median([100, 110, 120, 130, 10_000_000])).toBe(120)
	})
})

describe('mean', () => {
	it('averages finite values only', () => {
		expect(mean([2, 4, null, 6])).toBe(4)
	})
	it('returns null with no data', () => {
		expect(mean([null])).toBeNull()
	})
})

describe('baseWeightedPct', () => {
	it('is sum(current)/sum(base) - 1, not an average of ratios', () => {
		// A cheap parcel doubling (+100%) and a pricey one flat should weight by
		// dollars: (100+1000) / (50+1000) - 1 ≈ 0.0476, far from the +50% mean.
		const rows = [
			{ val: 100, prior: 50 },
			{ val: 1000, prior: 1000 },
		]
		expect(baseWeightedPct(rows)).toBeCloseTo(1100 / 1050 - 1, 10)
	})
	it('skips rows missing either side', () => {
		const rows = [
			{ val: 120, prior: 100 },
			{ val: null, prior: 100 },
			{ val: 100, prior: null },
		]
		expect(baseWeightedPct(rows)).toBeCloseTo(0.2, 10)
	})
	it('returns null when the base sums to zero or no rows pair', () => {
		expect(baseWeightedPct([{ val: 10, prior: 0 }])).toBeNull()
		expect(baseWeightedPct([])).toBeNull()
	})
})

describe('sum', () => {
	it('adds finite values and ignores nulls', () => {
		expect(sum([1, 2, null, 3])).toBe(6)
	})
})
