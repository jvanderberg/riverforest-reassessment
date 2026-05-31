import {
	type ResolveSources,
	latestStageValue,
	levelOfAssessment,
	marketValue,
	normalizeAddress,
	parentPin,
	resolveCoord,
} from '@/lib/resolve'
import { describe, expect, it } from 'vitest'

describe('parentPin', () => {
	it('strips the unit suffix to the parent parcel', () => {
		expect(parentPin('15122120090001')).toBe('15122120090000')
	})
	it('leaves short/odd ids untouched', () => {
		expect(parentPin('123')).toBe('123')
	})
})

describe('normalizeAddress', () => {
	it('uppercases, collapses whitespace, and drops the street suffix', () => {
		expect(normalizeAddress('519 Lathrop Ave.')).toBe('519 LATHROP')
		expect(normalizeAddress('  7213  Le Moyne   Street ')).toBe('7213 LE MOYNE')
	})
	it('makes Ave and Avenue collide', () => {
		expect(normalizeAddress('519 Lathrop Avenue')).toBe(
			normalizeAddress('519 Lathrop Ave'),
		)
	})
	it('returns empty for nullish', () => {
		expect(normalizeAddress(null)).toBe('')
		expect(normalizeAddress(undefined)).toBe('')
	})
})

describe('resolveCoord fallback chain', () => {
	const sources: ResolveSources = {
		byPin: new Map([
			['15122120090000', { lat: 1, lon: 2 }],
			['15010000000000', { lat: 5, lon: 6 }],
		]),
		byAddress: new Map([['100 PARK', { lat: 9, lon: 10 }]]),
	}

	it('1) exact PIN match wins → direct', () => {
		const r = resolveCoord('15122120090000', '100 Park Ave', sources)
		expect(r).toEqual({ lat: 1, lon: 2, placedBy: 'direct' })
	})
	it('2) parent PIN match for a condo unit → parent', () => {
		const r = resolveCoord('15010000000005', 'somewhere', sources)
		expect(r).toEqual({ lat: 5, lon: 6, placedBy: 'parent' })
	})
	it('3) normalized address match → address', () => {
		const r = resolveCoord('99999999999999', '100 Park Avenue', sources)
		expect(r).toEqual({ lat: 9, lon: 10, placedBy: 'address' })
	})
	it('4) nothing matches → none with null coords', () => {
		const r = resolveCoord('99999999999999', '404 Nowhere Rd', sources)
		expect(r).toEqual({ lat: null, lon: null, placedBy: 'none' })
	})
})

describe('levelOfAssessment', () => {
	it('assesses residential, vacant, and apartments at 10%', () => {
		expect(levelOfAssessment('202')).toBe(0.1)
		expect(levelOfAssessment('299')).toBe(0.1)
		expect(levelOfAssessment('100')).toBe(0.1)
		expect(levelOfAssessment('318')).toBe(0.1)
	})
	it('assesses commercial / industrial / not-for-profit at 25%', () => {
		expect(levelOfAssessment('517')).toBe(0.25)
		expect(levelOfAssessment('490')).toBe(0.25)
	})
	it('defaults unknown / alpha classes to 10%', () => {
		expect(levelOfAssessment('EX')).toBe(0.1)
		expect(levelOfAssessment('RR')).toBe(0.1)
	})
})

describe('marketValue', () => {
	it('recovers market value from a residential assessed value (×10)', () => {
		expect(marketValue(71000, '206')).toBe(710000)
	})
	it('uses the 25% level for commercial (×4)', () => {
		expect(marketValue(100000, '517')).toBe(400000)
	})
	it('passes null through', () => {
		expect(marketValue(null, '206')).toBeNull()
	})
})

describe('latestStageValue', () => {
	it('prefers board, then certified, then mailed', () => {
		expect(
			latestStageValue({
				board_tot: '83000',
				certified_tot: '80000',
				mailed_tot: '80000',
			}),
		).toEqual({ value: 83000, stage: 'board' })
		expect(
			latestStageValue({ certified_tot: '80000', mailed_tot: '79000' }),
		).toEqual({
			value: 80000,
			stage: 'certified',
		})
		expect(latestStageValue({ mailed_tot: '119000' })).toEqual({
			value: 119000,
			stage: 'mailed',
		})
	})
	it('skips zero/blank/null stages', () => {
		expect(
			latestStageValue({
				board_tot: '0',
				certified_tot: '',
				mailed_tot: '5000',
			}),
		).toEqual({ value: 5000, stage: 'mailed' })
	})
	it('returns null when no stage has a value', () => {
		expect(latestStageValue({ board_tot: null })).toEqual({
			value: null,
			stage: null,
		})
	})
})
