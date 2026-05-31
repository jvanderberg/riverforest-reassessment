// Build-time extract pipeline for the River Forest reassessment explorer.
//
//   upstream public APIs  ->  Node extract  ->  static JSON + GeoJSON
//
// No database ships to the client. This script fetches the Cook County
// Assessor + GIS sources, joins them by PIN through a deterministic fallback
// chain, and writes the four files the browser loads on first paint:
//   public/data/records.json     flat array, one per property
//   public/data/geometry.geojson parcel polygons enriched with joined fields
//   public/data/boundary.geojson the River Forest municipal outline
//   public/data/manifest.json    provenance, freshness, placement tallies
//
// River Forest sits in Cook County and was reassessed in the 2026 west-suburbs
// triennial, so the worked example in RECIPE.md applies directly.
//
// Run: npm run extract

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
	latestStageValue,
	marketValue,
	normalizeAddress,
	resolveCoord,
} from '../src/lib/resolve.ts'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT_DIR = join(__dirname, '..', 'public', 'data')

// ---- Jurisdiction config (the only place River-Forest-specific values live) --
const JURISDICTION = 'River Forest'
const TOWNSHIP_CODE = '33' // River Forest Township
const MUNI = 'RIVER FOREST' // inc_muni in the address-point dataset
const REASSESSMENT_YEAR = 2026
const PRIOR_YEAR = 2025

// ---- Source endpoints --------------------------------------------------------
const SOCRATA = 'https://datacatalog.cookcountyil.gov/resource'
const DS_ASSESSED = 'uzyt-m557'
const DS_ADDRESSES = '3723-97qp'
const DS_POINTS = '78yw-iddh'
const PARCEL_QUERY =
	'https://gis.cookcountyil.gov/hosting/rest/services/Hosted/Parcel_2022/FeatureServer/0/query'
const BOUNDARY_QUERY =
	'https://gis.cookcountyil.gov/hosting/rest/services/cookviewer_political_boundaries/MapServer/64/query'

const PAGE = 50000
const GEOM_BATCH = 500

// ---- Small helpers -----------------------------------------------------------

/** GET a Socrata dataset, paging through $offset until exhausted. */
async function socrata(dataset, where, select) {
	const rows = []
	for (let offset = 0; ; offset += PAGE) {
		const url = new URL(`${SOCRATA}/${dataset}.json`)
		url.searchParams.set('$where', where)
		if (select) url.searchParams.set('$select', select)
		url.searchParams.set('$limit', String(PAGE))
		url.searchParams.set('$offset', String(offset))
		const res = await fetch(url)
		if (!res.ok) {
			throw new Error(`Socrata ${dataset} ${res.status}: ${await res.text()}`)
		}
		const page = await res.json()
		rows.push(...page)
		if (page.length < PAGE) break
	}
	return rows
}

function chunk(arr, size) {
	const out = []
	for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
	return out
}

function assert(cond, msg) {
	if (!cond) throw new Error(`extract assertion failed: ${msg}`)
}

// ---- Pipeline ----------------------------------------------------------------

async function main() {
	console.log(`Extracting ${JURISDICTION} (township ${TOWNSHIP_CODE})…`)

	// 1. Tabular spine: assessed values for the reassessment year + prior year.
	const [assessedNow, assessedPrior] = await Promise.all([
		socrata(
			DS_ASSESSED,
			`year=${REASSESSMENT_YEAR} AND township_code='${TOWNSHIP_CODE}'`,
		),
		socrata(
			DS_ASSESSED,
			`year=${PRIOR_YEAR} AND township_code='${TOWNSHIP_CODE}'`,
		),
	])
	console.log(
		`  assessed ${REASSESSMENT_YEAR}: ${assessedNow.length}, ${PRIOR_YEAR}: ${assessedPrior.length}`,
	)
	assert(
		assessedNow.length > 1000,
		'too few assessed rows — schema/filter drift',
	)
	for (const col of ['pin', 'class', 'nbhd', 'mailed_tot']) {
		assert(col in assessedNow[0], `assessed values missing column "${col}"`)
	}

	const priorByPin = new Map(assessedPrior.map((r) => [r.pin, r]))

	// 2. Situs addresses for the reassessment year.
	const addrRows = await socrata(
		DS_ADDRESSES,
		`upper(prop_address_city_name)='${MUNI}' AND year=${REASSESSMENT_YEAR}`,
	)
	console.log(`  addresses: ${addrRows.length}`)
	const addrByPin = new Map(
		addrRows.map((r) => [
			r.pin,
			{
				address: r.prop_address_full ?? '',
				city: r.prop_address_city_name ?? JURISDICTION,
				zip: r.prop_address_zipcode_1 ?? '',
			},
		]),
	)

	// 3. Coordinate reference: address points → PIN/coord + address/coord maps.
	const pointRows = await socrata(
		DS_POINTS,
		`upper(inc_muni)='${MUNI}'`,
		'pin,cmpaddabrv,lat,long',
	)
	console.log(`  address points: ${pointRows.length}`)
	const byPin = new Map()
	const byAddress = new Map()
	for (const p of pointRows) {
		const lat = Number(p.lat)
		const lon = Number(p.long)
		if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue
		if (p.pin) byPin.set(p.pin, { lat, lon })
		const key = normalizeAddress(p.cmpaddabrv)
		if (key && !byAddress.has(key)) byAddress.set(key, { lat, lon })
	}

	// 4. Class lookup.
	const classData = JSON.parse(
		await readFile(join(__dirname, 'classes.json'), 'utf8'),
	)
	const classDesc = (code) => {
		if (classData.codes[code]) return classData.codes[code]
		const major = classData._major[code?.[0]]
		return major ? `${major} (class ${code})` : `Class ${code}`
	}

	// 5. Build records (the spine drives one record per PIN in the reass. year).
	const placement = { direct: 0, parent: 0, address: 0, none: 0 }
	const records = assessedNow.map((row) => {
		const pin = row.pin
		// The dataset publishes ASSESSED values; the recipe's headline is market
		// value, so recover an estimated market value via the class's level of
		// assessment (10% residential, 25% commercial). We keep the assessed
		// figures too for transparency in the popup.
		const { value: assessed, stage } = latestStageValue(row)
		const priorRow = priorByPin.get(pin)
		const assessedPrior = priorRow ? latestStageValue(priorRow).value : null
		const priorStage = priorRow ? latestStageValue(priorRow).stage : null

		const val = marketValue(assessed, row.class)
		const prior = marketValue(assessedPrior, row.class)
		const change = val != null && prior != null ? val - prior : null
		const pct = change != null && prior ? change / prior : null

		const addr = addrByPin.get(pin) ?? {
			address: '',
			city: JURISDICTION,
			zip: '',
		}
		const { lat, lon, placedBy } = resolveCoord(pin, addr.address, {
			byPin,
			byAddress,
		})
		placement[placedBy]++

		return {
			pin,
			address: addr.address,
			city: addr.city,
			zip: addr.zip,
			classCode: row.class,
			classDesc: classDesc(row.class),
			nbhd: row.nbhd ?? '',
			val,
			prior,
			assessed,
			assessedPrior,
			stage,
			priorStage,
			change,
			pct,
			lat,
			lon,
			placedBy,
			hasPolygon: false,
		}
	})

	// 6. Parcel geometry, batched. Enrich each feature with joined fields.
	const recByPin = new Map(records.map((r) => [r.pin, r]))
	const pins = records.map((r) => r.pin)
	const features = []
	let batchNum = 0
	for (const batch of chunk(pins, GEOM_BATCH)) {
		batchNum++
		const inList = batch.map((p) => `'${p}'`).join(',')
		const body = new URLSearchParams({
			where: `name IN (${inList})`,
			outFields: 'name',
			outSR: '4326',
			f: 'geojson',
		})
		const res = await fetch(PARCEL_QUERY, {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body,
		})
		if (!res.ok) throw new Error(`parcel query ${res.status}`)
		const fc = await res.json()
		for (const f of fc.features ?? []) {
			const pin = f.properties?.name
			const rec = recByPin.get(pin)
			if (!rec || !f.geometry) continue
			rec.hasPolygon = true
			features.push({
				type: 'Feature',
				geometry: f.geometry,
				properties: {
					pin,
					address: rec.address,
					classCode: rec.classCode,
					val: rec.val,
					prior: rec.prior,
					pct: rec.pct,
				},
			})
		}
		process.stdout.write(
			`\r  geometry: batch ${batchNum}/${Math.ceil(pins.length / GEOM_BATCH)}, ${features.length} polygons`,
		)
	}
	process.stdout.write('\n')

	// 7. Boundary polygon.
	const bRes = await fetch(
		`${BOUNDARY_QUERY}?${new URLSearchParams({
			where: `MUNICIPALITY='${JURISDICTION}'`,
			outFields: 'MUNICIPALITY',
			outSR: '4326',
			returnGeometry: 'true',
			f: 'geojson',
		})}`,
	)
	if (!bRes.ok) throw new Error(`boundary query ${bRes.status}`)
	const boundary = await bRes.json()
	assert(boundary.features?.length >= 1, 'no boundary polygon returned')

	// 8. Quality gates — fail loudly on geocoding decay or schema surprise.
	// This app is polygon-primary: a record is "mappable" if it has a parcel
	// polygon OR a fallback coordinate. That coverage is what actually decides
	// whether a property appears on the map, so it's the metric we gate on. The
	// point-placement breakdown (direct/parent/address/none) is reported too —
	// "none" records are still mapped when they carry a polygon.
	const mappable = records.filter(
		(r) => r.hasPolygon || (r.lat != null && r.lon != null),
	).length
	const mappablePct = mappable / records.length
	console.log(
		`  placement: direct ${placement.direct}, parent ${placement.parent}, address ${placement.address}, none ${placement.none}`,
	)
	console.log(
		`  polygons ${features.length}, mappable ${mappable}/${records.length} (${(mappablePct * 100).toFixed(1)}%)`,
	)
	assert(
		mappablePct >= 0.95,
		`only ${(mappablePct * 100).toFixed(1)}% of records are mappable (need ≥95%)`,
	)
	assert(
		features.length > records.length * 0.5,
		'suspiciously few parcel polygons matched',
	)

	// 9. Manifest + write.
	const manifest = {
		jurisdiction: JURISDICTION,
		reassessmentYear: REASSESSMENT_YEAR,
		priorYear: PRIOR_YEAR,
		generatedAt: new Date().toISOString(),
		recordCount: records.length,
		mappableCount: mappable,
		placement,
		polygonCount: features.length,
		sources: {
			assessed: {
				name: 'Cook County Assessor — Assessed Values',
				url: `https://datacatalog.cookcountyil.gov/d/${DS_ASSESSED}`,
				dataset: DS_ASSESSED,
				rowCount: assessedNow.length,
				license: 'Cook County open data — public domain',
			},
			addresses: {
				name: 'Cook County Assessor — Parcel Addresses',
				url: `https://datacatalog.cookcountyil.gov/d/${DS_ADDRESSES}`,
				dataset: DS_ADDRESSES,
				rowCount: addrRows.length,
				license: 'Cook County open data — public domain',
			},
			points: {
				name: 'Cook County — Address Points',
				url: `https://datacatalog.cookcountyil.gov/d/${DS_POINTS}`,
				dataset: DS_POINTS,
				rowCount: pointRows.length,
				license: 'Cook County GIS — attribution required',
			},
			parcels: {
				name: 'Cook County GIS — Parcel 2022 polygons',
				url: 'https://gis.cookcountyil.gov/hosting/rest/services/Hosted/Parcel_2022/FeatureServer/0',
				dataset: 'Parcel_2022/0',
				rowCount: features.length,
				license: 'Cook County GIS — attribution required',
			},
			boundary: {
				name: 'Cook County GIS — Municipality boundary',
				url: 'https://gis.cookcountyil.gov/hosting/rest/services/cookviewer_political_boundaries/MapServer/64',
				dataset: 'cookviewer_political_boundaries/64',
				rowCount: boundary.features.length,
				license: 'Cook County GIS — attribution required',
			},
		},
	}

	await mkdir(OUT_DIR, { recursive: true })
	await Promise.all([
		writeFile(join(OUT_DIR, 'records.json'), JSON.stringify(records)),
		writeFile(
			join(OUT_DIR, 'geometry.geojson'),
			JSON.stringify({ type: 'FeatureCollection', features }),
		),
		writeFile(join(OUT_DIR, 'boundary.geojson'), JSON.stringify(boundary)),
		writeFile(
			join(OUT_DIR, 'manifest.json'),
			JSON.stringify(manifest, null, 2),
		),
	])
	console.log(`Wrote ${records.length} records to ${OUT_DIR}`)
}

main().catch((err) => {
	console.error(err)
	process.exit(1)
})
