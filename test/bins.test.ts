import { BINS, NO_DATA_COLOR, binFor, colorFor } from '@/lib/bins'
import { describe, expect, it } from 'vitest'

describe('binFor', () => {
	it('classifies a decrease into the decrease bin', () => {
		expect(binFor(-0.1)).toBe('dec')
	})
	it('uses half-open ranges [min, max)', () => {
		expect(binFor(0)).toBe('0-15')
		expect(binFor(0.15)).toBe('15-30')
		expect(binFor(0.299999)).toBe('15-30')
		expect(binFor(0.3)).toBe('30-45')
	})
	it('puts very large increases in the top bin', () => {
		expect(binFor(5)).toBe('80+')
	})
	it('returns null for unknown values', () => {
		expect(binFor(null)).toBeNull()
		expect(binFor(Number.NaN)).toBeNull()
	})
})

describe('colorFor', () => {
	it('maps a value to its bin color', () => {
		expect(colorFor(0.5)).toBe(BINS.find((b) => b.key === '45-60')?.color)
	})
	it('falls back to the no-data color when unknown', () => {
		expect(colorFor(null)).toBe(NO_DATA_COLOR)
	})
})

describe('BINS', () => {
	it('tiles the number line with no gaps', () => {
		for (let i = 1; i < BINS.length; i++) {
			expect(BINS[i].min).toBe(BINS[i - 1].max)
		}
		expect(BINS[0].min).toBe(Number.NEGATIVE_INFINITY)
		expect(BINS[BINS.length - 1].max).toBe(Number.POSITIVE_INFINITY)
	})
	it('has a unique color per bin (color is paired with a label, never alone)', () => {
		const colors = new Set(BINS.map((b) => b.color))
		expect(colors.size).toBe(BINS.length)
	})
})
