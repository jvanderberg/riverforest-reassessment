import { URL, fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Static SPA. `base: './'` keeps asset paths relative so the built
// folder deploys under any path (GitHub Pages project sites, S3 prefixes).
export default defineConfig({
	base: './',
	plugins: [react(), tailwindcss()],
	resolve: {
		alias: {
			'@': fileURLToPath(new URL('./src', import.meta.url)),
		},
	},
})
