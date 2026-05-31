import { colorFor } from '@/lib/bins'
import {
	clusterTooltipHtml,
	parcelPopupHtml,
	parcelTooltipHtml,
} from '@/lib/popup'
import { baseWeightedPct } from '@/lib/stats'
import { isBinVisible, passesFilters, useStore } from '@/lib/store'
import type { PropertyRecord } from '@/lib/types'
import L from 'leaflet'
import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'

const RF_CENTER: [number, number] = [41.8956, -87.8175]
const TILES = {
	light: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
	dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
}
const ATTRIBUTION =
	'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a> · Parcels &amp; assessments: Cook County'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)) // ~137.5°

/** Resolve a CSS custom property to a concrete color. Canvas-rendered vector
 *  layers can't read `var(--…)`, so map chrome must pass real color strings. */
function cssVar(name: string, fallback: string): string {
	if (typeof getComputedStyle === 'undefined') return fallback
	const v = getComputedStyle(document.documentElement).getPropertyValue(name)
	return v.trim() || fallback
}

interface PolyEntry {
	record: PropertyRecord
	layer: L.Polygon
	center: L.LatLng
}
interface Cluster {
	records: PropertyRecord[]
	center: L.LatLng
	marker: L.CircleMarker
	children: L.CircleMarker[]
	expanded: boolean
}

function copyPinLink(pin: string) {
	const url = new URL(location.href)
	url.searchParams.set('pin', pin)
	navigator.clipboard?.writeText(url.toString())
}

/** Imperative layer manager: canvas-rendered parcels + condo clusters +
 *  highlight pane. Built once when data lands, restyled on filter/theme change
 *  without tearing down thousands of layers. */
function Layers() {
	const map = useMap()
	const polyRef = useRef<PolyEntry[]>([])
	const clusterRef = useRef<Cluster[]>([])
	const builtRef = useRef(false)
	const highlightRef = useRef<L.LayerGroup | null>(null)
	const boundaryRef = useRef<L.GeoJSON | null>(null)
	const prefersReduced = useRef(
		typeof matchMedia !== 'undefined' &&
			matchMedia('(prefers-reduced-motion: reduce)').matches,
	)

	const records = useStore((s) => s.records)
	const geometry = useStore((s) => s.geometry)
	const boundary = useStore((s) => s.boundary)

	// --- Build layers once when data is ready -------------------------------
	useEffect(() => {
		if (builtRef.current || records.length === 0 || !geometry) return
		builtRef.current = true

		// Boundary sits below the data; the highlight ring floats above it and is
		// purely decorative (pointer-events off so it never eats clicks).
		map.createPane('boundary').style.zIndex = '395'
		const hl = map.createPane('highlight')
		hl.style.zIndex = '650'
		hl.style.pointerEvents = 'none'

		// ONE shared canvas renderer for parcels + markers. Multiple stacked
		// canvases would each intercept mouse events, so the lower layer (parcels)
		// would never receive hover/click. Draw order = add order, so markers
		// (added after polygons) still render on top.
		const vector = L.canvas({ padding: 0.5 })
		const parcelRenderer = vector
		const markerRenderer = vector
		highlightRef.current = L.layerGroup([], { pane: 'highlight' }).addTo(map)

		const byPin = new Map(records.map((r) => [r.pin, r]))

		// Boundary outline (drawn under everything; restyled on theme change).
		if (boundary) {
			boundaryRef.current = L.geoJSON(
				boundary as unknown as GeoJSON.GeoJsonObject,
				{
					pane: 'boundary',
					interactive: false,
					style: {
						color: cssVar('--color-primary', '#3b6ea5'),
						weight: 2.5,
						fill: false,
						dashArray: '4 3',
					},
				},
			).addTo(map)
			// Frame the village so its parcels fill the viewport on first paint,
			// instead of a generic zoom showing mostly the surrounding suburbs.
			map.fitBounds(boundaryRef.current.getBounds(), { padding: [24, 24] })
		}

		// Parcel polygons — one per matched PIN.
		const polys: PolyEntry[] = []
		const polyPins = new Set<string>()
		for (const f of geometry.features) {
			const rec = byPin.get(f.properties.pin)
			if (!rec) continue
			const geom = f.geometry as { type: string; coordinates: number[][][] }
			const rings =
				geom.type === 'Polygon'
					? (geom.coordinates as number[][][])
					: (geom.coordinates as unknown as number[][][][]).flat()
			const latlngs = rings.map((ring) => ring.map(([x, y]) => L.latLng(y, x)))
			const layer = L.polygon(latlngs, {
				renderer: parcelRenderer,
				weight: 0.6,
				color: '#00000033',
			})
			const center = layer.getBounds().getCenter()
			layer.on('click', () => openParcelPopup(rec, center))
			layer.bindTooltip(parcelTooltipHtml(rec), { sticky: true })
			layer.addTo(map)
			polys.push({ record: rec, layer, center })
			polyPins.add(rec.pin)
		}
		polyRef.current = polys

		// Point-fallback records (condos etc.) grouped by shared coordinate.
		const groups = new Map<string, PropertyRecord[]>()
		for (const r of records) {
			if (polyPins.has(r.pin)) continue
			if (r.lat == null || r.lon == null) continue
			const key = `${r.lat.toFixed(6)},${r.lon.toFixed(6)}`
			const arr = groups.get(key)
			if (arr) arr.push(r)
			else groups.set(key, [r])
		}
		const clusters: Cluster[] = []
		for (const recs of groups.values()) {
			const center = L.latLng(recs[0].lat as number, recs[0].lon as number)
			const marker = L.circleMarker(center, {
				renderer: markerRenderer,
				radius: 5,
				weight: 1,
				color: '#00000044',
			})
			const cluster: Cluster = {
				records: recs,
				center,
				marker,
				children: [],
				expanded: false,
			}
			marker.on('click', () => {
				if (recs.length === 1) openParcelPopup(recs[0], center)
				else toggleCluster(cluster)
			})
			if (recs.length > 1) {
				marker.bindTooltip('', { direction: 'top', opacity: 1 })
			} else {
				marker.bindTooltip(parcelTooltipHtml(recs[0]), { direction: 'top' })
			}
			marker.addTo(map)
			clusters.push(cluster)
		}
		clusterRef.current = clusters

		refresh()
		// A ?pin= permalink may have hydrated before the layers existed — resolve
		// it now that they do.
		applyHighlight(useStore.getState().highlightedPin)
	}, [records, geometry, boundary, map])

	function openParcelPopup(rec: PropertyRecord, at: L.LatLng) {
		const popup = L.popup({ pane: 'popupPane' })
			.setLatLng(at)
			.setContent(parcelPopupHtml(rec))
			.openOn(map)
		// Wire the "copy link" button after the popup DOM exists.
		queueMicrotask(() => {
			const el = popup
				.getElement()
				?.querySelector<HTMLButtonElement>('[data-share-pin]')
			el?.addEventListener('click', () => {
				copyPinLink(rec.pin)
				el.textContent = 'Link copied ✓'
			})
		})
	}

	function childOffsets(center: L.LatLng, n: number): L.LatLng[] {
		const cp = map.latLngToLayerPoint(center)
		const out: L.LatLng[] = []
		for (let i = 0; i < n; i++) {
			const r = 12 * Math.sqrt(i + 0.6)
			const a = i * GOLDEN_ANGLE
			out.push(
				map.layerPointToLatLng(
					L.point(cp.x + r * Math.cos(a), cp.y + r * Math.sin(a)),
				),
			)
		}
		return out
	}

	function toggleCluster(cluster: Cluster) {
		const markerRenderer = (cluster.marker.options as { renderer?: L.Renderer })
			.renderer
		if (cluster.expanded) {
			for (const c of cluster.children) c.remove()
			cluster.children = []
			cluster.expanded = false
			refresh()
			return
		}
		const { selectedClasses, selectedNbhds, selectedBins } = useStore.getState()
		const visible = cluster.records.filter(
			(r) =>
				passesFilters(r, selectedClasses, selectedNbhds) &&
				isBinVisible(r.pct, selectedBins),
		)
		const positions = childOffsets(cluster.center, visible.length)
		cluster.children = visible.map((r, i) => {
			const child = L.circleMarker(positions[i], {
				renderer: markerRenderer,
				radius: 5,
				weight: 1,
				color: '#00000055',
				fillColor: colorFor(r.pct),
				fillOpacity: 0.9,
			})
			child.on('click', () => openParcelPopup(r, positions[i]))
			child.bindTooltip(r.address || r.pin, { direction: 'top' })
			child.addTo(map)
			return child
		})
		cluster.expanded = true
	}

	// --- Restyle on filter / bin / theme change -----------------------------
	function refresh() {
		const { selectedClasses, selectedNbhds, selectedBins } = useStore.getState()
		for (const { record, layer } of polyRef.current) {
			const visible =
				passesFilters(record, selectedClasses, selectedNbhds) &&
				isBinVisible(record.pct, selectedBins)
			layer.setStyle({
				fillColor: colorFor(record.pct),
				fillOpacity: visible ? 0.72 : 0,
				opacity: visible ? 1 : 0,
			})
		}
		for (const cluster of clusterRef.current) {
			const visible = cluster.records.filter(
				(r) =>
					passesFilters(r, selectedClasses, selectedNbhds) &&
					isBinVisible(r.pct, selectedBins),
			)
			if (visible.length === 0) {
				cluster.marker.setStyle({ opacity: 0, fillOpacity: 0 })
				continue
			}
			const agg = baseWeightedPct(visible)
			cluster.marker.setStyle({
				opacity: 1,
				fillOpacity: 0.85,
				fillColor: colorFor(agg),
			})
			cluster.marker.setRadius(
				cluster.records.length > 1
					? Math.min(11, 4 + Math.sqrt(visible.length))
					: 5,
			)
			if (cluster.records.length > 1) {
				cluster.marker.setTooltipContent(
					clusterTooltipHtml(visible.length, agg),
				)
			}
			// Collapse a cluster whose children no longer match the filters.
			if (cluster.expanded) {
				for (const c of cluster.children) c.remove()
				cluster.children = []
				cluster.expanded = false
			}
		}
	}

	// Re-run refresh whenever the relevant store slices change.
	const selectedClasses = useStore((s) => s.selectedClasses)
	const selectedNbhds = useStore((s) => s.selectedNbhds)
	const selectedBins = useStore((s) => s.selectedBins)
	// biome-ignore lint/correctness/useExhaustiveDependencies: imperative Leaflet layer manager intentionally controls its own dependencies
	useEffect(() => {
		if (builtRef.current) refresh()
	}, [selectedClasses, selectedNbhds, selectedBins])

	// --- Highlight the URL/search-selected record ---------------------------
	// Draw a ring + dot in the highlight pane, pan to it, and open its popup.
	// Called both when the pin changes and once layers finish building (so a
	// ?pin= permalink that arrives before the data lands still resolves).
	function applyHighlight(pin: string | null) {
		const group = highlightRef.current
		if (!group) return
		group.clearLayers()
		if (!pin) return
		const entry = polyRef.current.find((p) => p.record.pin === pin)
		const cluster = clusterRef.current.find((c) =>
			c.records.some((r) => r.pin === pin),
		)
		const rec = entry?.record ?? cluster?.records.find((r) => r.pin === pin)
		const at = entry?.center ?? cluster?.center
		if (!rec || !at) return

		const primary = cssVar('--color-primary', '#3b6ea5')
		L.circleMarker(at, {
			pane: 'highlight',
			radius: 13,
			weight: 3,
			color: primary,
			fill: false,
		}).addTo(group)
		L.circleMarker(at, {
			pane: 'highlight',
			radius: 4,
			weight: 0,
			fillColor: primary,
			fillOpacity: 1,
		}).addTo(group)

		map.setView(at, Math.max(map.getZoom(), 17), {
			animate: !prefersReduced.current,
		})
		queueMicrotask(() => openParcelPopup(rec, at))
	}

	const highlightedPin = useStore((s) => s.highlightedPin)
	// biome-ignore lint/correctness/useExhaustiveDependencies: imperative Leaflet layer manager intentionally controls its own dependencies
	useEffect(() => {
		applyHighlight(highlightedPin)
	}, [highlightedPin, map])

	// Keep the boundary outline cohesive with the basemap when the theme flips.
	const theme = useStore((s) => s.theme)
	// biome-ignore lint/correctness/useExhaustiveDependencies: imperative Leaflet layer manager intentionally controls its own dependencies
	useEffect(() => {
		boundaryRef.current?.setStyle({
			color: cssVar('--color-primary', '#3b6ea5'),
		})
	}, [theme])

	return null
}

export function MapView() {
	const theme = useStore((s) => s.theme)
	return (
		<MapContainer
			center={RF_CENTER}
			zoom={14}
			zoomControl={false}
			preferCanvas
			className="h-full w-full"
		>
			<TileLayer
				key={theme}
				url={theme === 'dark' ? TILES.dark : TILES.light}
				attribution={ATTRIBUTION}
				detectRetina
			/>
			<ZoomBottomRight />
			<Layers />
		</MapContainer>
	)
}

/** Move the zoom control to the thumb-reachable bottom-right corner. */
function ZoomBottomRight() {
	const map = useMap()
	useEffect(() => {
		const ctrl = L.control.zoom({ position: 'bottomright' })
		ctrl.addTo(map)
		return () => {
			ctrl.remove()
		}
	}, [map])
	return null
}
