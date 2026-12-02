/**
 * The tracker's public web address, used by the offline copy to build progress links
 * (a file:// address can't be opened on another device).
 * Leave empty until the site is online; the online site always uses its own address.
 * Example: 'https://example.github.io/mw4-camo-grind/'
 */
export const SITE_URL = 'https://abscar.github.io/mw4-camo-grind/';

/**
 * The automatic-sync service (sync-worker/, a Cloudflare Worker on the user's own account).
 * Empty = sync isn't online yet, and the app hides everything about it.
 * For local testing, VITE_SYNC_URL overrides it (see scripts/sync-dev-server.js).
 */
/**
 * Is Abscars Madness on the website? (2026-12-02, the user: only he test-plays it and it changes several times a
 * day, so it's off the site until there's a "finished" version; he plays the desktop game file meanwhile.)
 * false = the website (and its offline file) shows no game button, no download strip, no "What to show" row and
 * no "What's new" entries about the game. Nothing is deleted: set it to true to bring it all back (and put the
 * game build back in .github/workflows/deploy.yml). The desktop game (`--mode game`) doesn't read this.
 */
export const MADNESS_ON_SITE: boolean = false;

export const SYNC_URL ='https://mw4-camo-sync.abscar.workers.dev';
