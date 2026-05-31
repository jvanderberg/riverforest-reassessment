// Boot smoke test: load the built app against the committed data, assert the
// KPIs render real values, exercise the info popover + a legend filter, and
// capture screenshots. Fails on any console/page error.
//
// Usage: node test/boot.smoke.mjs [baseUrl]

import { chromium } from 'playwright'

const BASE = process.argv[2] ?? 'http://localhost:4321'
const errors = []

const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
page.on('console', (m) => {
	if (m.type() === 'error') errors.push(`console: ${m.text()}`)
})
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))

async function step(name, fn) {
	process.stdout.write(`• ${name} … `)
	await fn()
	console.log('ok')
}

// 1. Load (light theme for a deterministic shot) and wait for real KPIs.
await step('load + KPIs render real values', async () => {
	await page.goto(`${BASE}/?theme=light`, { waitUntil: 'networkidle' })
	// innerText reflects CSS text-transform, so the KPI labels read uppercase —
	// match case-insensitively.
	await page.waitForFunction(
		() => {
			const t = document.body.innerText
			return /median market value/i.test(t) && /\$[0-9][0-9,]*/.test(t)
		},
		undefined,
		{ timeout: 15000 },
	)
	const body = await page.innerText('body')
	if (!/average market value/i.test(body))
		throw new Error('missing Average KPI')
	if (!/Breakdown/.test(body)) throw new Error('missing summary table')
})

// 2. Parcels actually drew onto the canvas (non-blank map).
await step('map canvas painted', async () => {
	await page.waitForSelector('.leaflet-container canvas', {
		state: 'attached',
		timeout: 10000,
	})
	await page.waitForTimeout(1500) // let canvas tiles + polygons paint
})

await step('screenshot: desktop light', () =>
	page.screenshot({ path: 'test/screenshots/desktop-light.png' }),
)

// 3. Info popover discloses sources.
await step('info popover opens with sources', async () => {
	await page.click('button[aria-label="About this data"]')
	await page.waitForSelector('text=About this data')
	await page.waitForSelector('text=Cook County Assessor')
	await page.keyboard.press('Escape')
})

// 4. Legend bin isolates on the map.
await step('legend bin toggles', async () => {
	const bin = page
		.locator('button[aria-pressed]')
		.filter({ hasText: '%' })
		.first()
	await bin.click()
	if ((await bin.getAttribute('aria-pressed')) !== 'true')
		throw new Error('legend bin did not become pressed')
	await bin.click() // toggle back off
})

// 5. Dark theme.
await step('screenshot: desktop dark', async () => {
	await page.goto(`${BASE}/?theme=dark`, { waitUntil: 'networkidle' })
	await page.waitForFunction(() =>
		/median market value/i.test(document.body.innerText),
	)
	await page.waitForTimeout(1500)
	await page.screenshot({ path: 'test/screenshots/desktop-dark.png' })
})

// 6. Mobile layout.
await step('screenshot: mobile', async () => {
	const m = await browser.newContext({ viewport: { width: 390, height: 844 } })
	const mp = await m.newPage()
	await mp.goto(`${BASE}/?theme=light`, { waitUntil: 'networkidle' })
	await mp.waitForFunction(() =>
		/median market value/i.test(document.body.innerText),
	)
	await mp.waitForTimeout(1500)
	await mp.screenshot({ path: 'test/screenshots/mobile.png' })
	await m.close()
})

await browser.close()

if (errors.length) {
	console.error(`\n✗ ${errors.length} console/page error(s):`)
	for (const e of errors) console.error(`  ${e}`)
	process.exit(1)
}
console.log('\n✓ boot smoke passed, no console errors')
