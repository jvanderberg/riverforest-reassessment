// The URL is the source of truth for view state, so a shared link reproduces
// the exact same map. Short keys, comma-separated values.

import type { GroupBy, Theme } from './store'

export interface UrlState {
	classes: string[]
	nbhds: string[]
	bins: string[]
	group?: GroupBy
	pin?: string
	theme?: Theme
}

function splitList(v: string | null): string[] {
	if (!v) return []
	return v.split(',').filter(Boolean)
}

export function readUrl(): UrlState {
	if (typeof location === 'undefined')
		return { classes: [], nbhds: [], bins: [] }
	const p = new URLSearchParams(location.search)
	const group = p.get('group')
	const theme = p.get('theme')
	return {
		classes: splitList(p.get('class')),
		nbhds: splitList(p.get('nbhd')),
		bins: splitList(p.get('bins')),
		group: group === 'class' || group === 'nbhd' ? group : undefined,
		pin: p.get('pin') ?? undefined,
		theme: theme === 'light' || theme === 'dark' ? theme : undefined,
	}
}

/**
 * Write view state into the address bar via replaceState (keeps the back
 * button useful). Only non-default values are serialized so clean links stay
 * short.
 */
export function writeUrl(state: {
	classes: Set<string>
	nbhds: Set<string>
	bins: Set<string>
	group: GroupBy
	pin: string | null
	theme: Theme
	systemTheme: Theme
}): void {
	const p = new URLSearchParams()
	if (state.classes.size) p.set('class', [...state.classes].sort().join(','))
	if (state.nbhds.size) p.set('nbhd', [...state.nbhds].sort().join(','))
	if (state.bins.size) p.set('bins', [...state.bins].join(','))
	if (state.group !== 'nbhd') p.set('group', state.group)
	if (state.pin) p.set('pin', state.pin)
	// Only pin the theme when the visitor overrode their system preference, so a
	// link looks the same on the recipient's screen regardless of their OS.
	if (state.theme !== state.systemTheme) p.set('theme', state.theme)

	const qs = p.toString()
	const next = qs ? `${location.pathname}?${qs}` : location.pathname
	history.replaceState(null, '', next)
}
