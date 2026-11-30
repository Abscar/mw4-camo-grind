import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, type Plugin } from 'vite';

/**
 * Hash routing doesn't allow page options, so the offline file build drops the
 * `export const prerender = true` from the root layout (the website still prerenders).
 */
const dropPageOptions: Plugin = {
	name: 'offline-file:drop-page-options',
	enforce: 'pre',
	transform(_code, id) {
		if (/[\\/]src[\\/]routes[\\/]\+layout\.ts$/.test(id)) return { code: 'export {};', map: null };
	}
};

/**
 * The offline file is one classic script, so the bundler writes import.meta.url as an empty object's url
 * (`` + {}.url = "undefined") and every new URL('…picture…', import.meta.url) throws "Invalid base URL"
 * (2026-11-29: the Madness pictures broke the game once it loaded on the first tap). The file's own address
 * is the right base (the pictures are data: URLs there anyway).
 */
const fixMetaUrl: Plugin = {
	name: 'offline-file:import-meta-url',
	enforce: 'post',
	generateBundle(_options, bundle) {
		for (const c of Object.values(bundle)) if (c.type === 'chunk') c.code = c.code.replace(/([`'"])\1\+\{\}\.url/g, 'location.href');
	}
};

export default defineConfig(({ mode }) => {
	// `vite build --mode file` makes the single, self-contained offline copy
	// (everything inlined, hash routing so it works when opened via file://).
	// `vite build --mode game` makes the same kind of file with only Abscars Madness in it (the game on its own, a
	// desktop game for the user, 2026-11-30). Every other mode is the normal static website.
	const gameOnly = mode === 'game';
	const offlineFile = mode === 'file' || gameOnly;
	const outDir = gameOnly ? 'build-game' : 'build-file';

	return {
		// The offline file must be a single file, so pictures are baked into it as data URLs.
		// (That makes the inlined bundle bigger than Vite's default 500 kB warning, on purpose.)
		...(offlineFile ? { build: { assetsInlineLimit: 50 * 1024 * 1024, chunkSizeWarningLimit: 2048 } } : {}),
		plugins: [
			...(offlineFile ? [dropPageOptions, fixMetaUrl] : []),
			tailwindcss(),
			sveltekit({
				compilerOptions: {
					// Runes everywhere except third-party libraries. Can be removed in Svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: offlineFile
					? // Hash routing renders nothing ahead of time; the "fallback" page is the whole app.
						// (Not called index.html, so it can't collide with the website's prerendered page.)
						adapter({ pages: outDir, assets: outDir, fallback: 'offline.html' })
					: adapter({ pages: 'build', assets: 'build' }),
				paths: {
					// GitHub Pages project sites live under /<repo>/; the deploy workflow sets BASE_PATH.
					base: offlineFile ? '' : ((globalThis as any).process?.env?.BASE_PATH ?? '')
				},
				router: { type: offlineFile ? 'hash' : 'pathname' },
				output: { bundleStrategy: offlineFile ? 'inline' : 'split' },
				// Service workers don't exist on file://, so only register one on the website.
				serviceWorker: { register: !offlineFile },
				// One static page, no server: nothing to poll for.
				version: { pollInterval: 0 }
			})
		]
	};
});
