// The coordinate-resolution fallback chain, factored out so the extract
// pipeline and the unit tests run the exact same logic.
//
// One canonical identifier (the 14-digit PIN). Everything resolves through a
// deterministic chain, and every record is tagged with the method that placed
// it so the UI can report placement honestly.

import type { PlacedBy } from './types'

export interface Coord {
	lat: number
	lon: number
}

export interface ResolveSources {
	/** PIN → coordinate, from the address-point dataset. */
	byPin: Map<string, Coord>
	/** Normalized situs address → coordinate, last-resort fallback. */
	byAddress: Map<string, Coord>
}

/** Strip a PIN's unit suffix to its parent parcel (condo buildings). */
export function parentPin(pin: string): string {
	if (pin.length < 14) return pin
	return `${pin.substring(0, 10)}0000`
}

/**
 * Normalize a situs address for fuzzy matching: uppercase, collapse
 * whitespace, drop the common street-type suffix so "519 LATHROP AVE" and
 * "519 LATHROP AVENUE" collide.
 */
export function normalizeAddress(addr: string | null | undefined): string {
	if (!addr) return ''
	let s = addr.toUpperCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim()
	s = s.replace(
		/\b(AVENUE|AVE|STREET|ST|ROAD|RD|BOULEVARD|BLVD|DRIVE|DR|COURT|CT|PLACE|PL|LANE|LN|TERRACE|TER|PARKWAY|PKWY|CIRCLE|CIR)\b\.?$/,
		'',
	)
	return s.trim()
}

export interface Resolved {
	lat: number | null
	lon: number | null
	placedBy: PlacedBy
}

/**
 * Resolve a record's coordinates through the fallback chain:
 *   1. exact PIN match → 'direct'
 *   2. parent PIN match → 'parent'  (condo unit → building geometry)
 *   3. normalized address match → 'address'
 *   4. nothing → 'none'
 */
export function resolveCoord(
	pin: string,
	address: string | null | undefined,
	sources: ResolveSources,
): Resolved {
	const direct = sources.byPin.get(pin)
	if (direct) return { lat: direct.lat, lon: direct.lon, placedBy: 'direct' }

	const parent = sources.byPin.get(parentPin(pin))
	if (parent) return { lat: parent.lat, lon: parent.lon, placedBy: 'parent' }

	const key = normalizeAddress(address)
	if (key) {
		const byAddr = sources.byAddress.get(key)
		if (byAddr) return { lat: byAddr.lat, lon: byAddr.lon, placedBy: 'address' }
	}

	return { lat: null, lon: null, placedBy: 'none' }
}

/**
 * Cook County level of assessment for a 3-digit class code — the legal ratio
 * of assessed value to the Assessor's estimated market (fair cash) value.
 * Residential, vacant, and apartments assess at 10%; commercial, industrial,
 * and not-for-profit at 25%. Used to recover an estimated market value from the
 * published assessed value. Incentive classes (6/7/8) have special phased
 * levels we approximate at the statutory 25%; they're a tiny share here.
 */
export function levelOfAssessment(classCode: string): number {
	const major = classCode?.[0]
	switch (major) {
		case '1': // vacant land
		case '2': // residential
		case '3': // apartments (7+ units)
		case '9': // multi-family incentive
			return 0.1
		case '4': // not-for-profit
		case '5': // commercial
		case '6': // industrial
		case '7': // industrial incentive
		case '8': // commercial incentive
			return 0.25
		default: // EX, RR, 0xx and anything unexpected: assume the common 10%
			return 0.1
	}
}

/** Recover estimated market value from an assessed value, or null. */
export function marketValue(
	assessed: number | null,
	classCode: string,
): number | null {
	if (assessed == null || !Number.isFinite(assessed)) return null
	return Math.round(assessed / levelOfAssessment(classCode))
}

/** Pick the most up-to-date non-null stage value: board → certified → mailed. */
export function latestStageValue(row: {
	board_tot?: string | number | null
	certified_tot?: string | number | null
	mailed_tot?: string | number | null
}): { value: number | null; stage: 'board' | 'certified' | 'mailed' | null } {
	const order = ['board', 'certified', 'mailed'] as const
	for (const stage of order) {
		const raw = row[`${stage}_tot` as const]
		const n = raw == null || raw === '' ? null : Number(raw)
		if (n != null && Number.isFinite(n) && n > 0) return { value: n, stage }
	}
	return { value: null, stage: null }
}
