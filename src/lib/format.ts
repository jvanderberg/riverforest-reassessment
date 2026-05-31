// Formatters defined once and reused by KPIs, table, and map popups so every
// surface agrees to the dollar. All tolerate null and return a sentinel.

export const SENTINEL = '—'

const usd = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	maximumFractionDigits: 0,
})

const usdCompact = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	notation: 'compact',
	maximumFractionDigits: 1,
})

const num = new Intl.NumberFormat('en-US')

export function fmtCurrency(v: number | null | undefined): string {
	if (v == null || !Number.isFinite(v)) return SENTINEL
	return usd.format(v)
}

/** Compact currency for hero numbers, e.g. "$612.4K". */
export function fmtCurrencyCompact(v: number | null | undefined): string {
	if (v == null || !Number.isFinite(v)) return SENTINEL
	return usdCompact.format(v)
}

export function fmtNumber(v: number | null | undefined): string {
	if (v == null || !Number.isFinite(v)) return SENTINEL
	return num.format(v)
}

/** Fractional input (0.43) → "+43.0%". Signed by default. */
export function fmtPct(
	v: number | null | undefined,
	{ signed = true, digits = 1 } = {},
): string {
	if (v == null || !Number.isFinite(v)) return SENTINEL
	const pct = v * 100
	const sign = signed && pct > 0 ? '+' : ''
	return `${sign}${pct.toFixed(digits)}%`
}
