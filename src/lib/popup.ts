import { fmtCurrency, fmtPct } from './format'
import type { PropertyRecord } from './types'

const esc = (s: string) =>
	s.replace(
		/[&<>"]/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c,
	)

/** Popup body for a single parcel. Self-contained so the map needs no second
 *  lookup. Includes a "Share this record" affordance that copies a ?pin link. */
export function parcelPopupHtml(r: PropertyRecord): string {
	const up = r.pct != null && r.pct > 0
	const changeColor = up ? 'var(--destructive)' : 'var(--primary)'
	return `
<div style="min-width:200px">
	<div style="font-weight:600">${esc(r.address || '(no address)')}</div>
	<div style="color:var(--muted-foreground);font-size:0.7rem;margin-bottom:6px">
		PIN ${esc(r.pin)} · Class ${esc(r.classCode)}
	</div>
	<div style="font-size:0.7rem;color:var(--muted-foreground)">${esc(r.classDesc)}</div>
	<div style="margin-top:6px;font-size:0.62rem;color:var(--muted-foreground);text-transform:uppercase;letter-spacing:0.03em">
		Estimated market value
	</div>
	<table style="width:100%;font-size:0.72rem">
		<tr><td style="color:var(--muted-foreground)">${r.priorStage ?? 'Prior'} (2025)</td>
			<td style="text-align:right;font-variant-numeric:tabular-nums">${fmtCurrency(r.prior)}</td></tr>
		<tr><td style="color:var(--muted-foreground)">${r.stage ?? 'New'} (2026)</td>
			<td style="text-align:right;font-weight:600;font-variant-numeric:tabular-nums">${fmtCurrency(r.val)}</td></tr>
		<tr><td style="color:var(--muted-foreground)">Change</td>
			<td style="text-align:right;font-weight:600;font-variant-numeric:tabular-nums;color:${changeColor}">
				${fmtPct(r.pct)} (${fmtCurrency(r.change)})</td></tr>
	</table>
	<div style="margin-top:4px;font-size:0.65rem;color:var(--muted-foreground)">
		Assessed value: ${fmtCurrency(r.assessed)} (2026) · ${fmtCurrency(r.assessedPrior)} (2025)
	</div>
	<button data-share-pin="${esc(r.pin)}"
		style="margin-top:8px;width:100%;cursor:pointer;border:1px solid var(--border);
		background:var(--secondary);color:var(--secondary-foreground);border-radius:6px;
		padding:4px 8px;font-size:0.7rem;font-family:inherit">
		Copy link to this property
	</button>
</div>`
}

/** Compact hover tooltip for a single parcel. */
export function parcelTooltipHtml(r: PropertyRecord): string {
	return `<strong>${esc(r.address || r.pin)}</strong><br/>${fmtCurrency(r.val)} · ${fmtPct(r.pct)}`
}

/** Tooltip for a cluster of units sharing one building (condos). */
export function clusterTooltipHtml(
	count: number,
	aggPct: number | null,
): string {
	return `<strong>${count} units</strong> · ${fmtPct(aggPct)} overall.<br/>Click to expand.`
}
