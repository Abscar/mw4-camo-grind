/**
 * The DMZ side app is secret (2026-12-04, the user: "make the whole DMZ side app secret, behind a separate link").
 * The link carries a key in its address (`…/dmz#k=<key>`). Opened once, the page saves the key on that device
 * (DMZ_KEY_STORE) and takes it out of the address bar; without it the page shows "not found".
 *
 * Only the key's SHA-256 is in this (public) code, so reading the code does not give the key. The page and its
 * data are still public files: the link keeps the app out of sight, and the real lock is the Worker, which checks
 * the key itself (Worker secret DMZ_KEY) before the AI answers. A new key = new link: change KEY_SHA256 here,
 * `wrangler secret put DMZ_KEY` in sync-worker/, publish, and hand out the new link.
 */
export const DMZ_KEY_STORE = 'mw4-camo-grind:dmz-key';
export const KEY_SHA256 = 'bf5fe96c66910a8967f062306a62c82810ca1d07f7663bf6acdd70a239221de2';

/** the key in an address hash like "#k=…" (or "…&k=…") */
export function keyFromHash(hash: string): string | null {
	const m = /(?:^#|&)k=([A-Za-z0-9_-]{16,128})(?:&|$)/.exec(hash);
	return m ? m[1] : null;
}

/** the hash without the key part ("" when nothing else is left) */
export function hashWithoutKey(hash: string): string {
	const rest = hash
		.replace(/^#/, '')
		.split('&')
		.filter((p) => p && !p.startsWith('k='));
	return rest.length ? '#' + rest.join('&') : '';
}

export async function sha256Hex(text: string): Promise<string> {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** is this the DMZ app's key? */
export async function isDmzKey(key: unknown, want = KEY_SHA256): Promise<boolean> {
	if (typeof key !== 'string' || key.length < 16 || key.length > 128) return false;
	try {
		return (await sha256Hex(key)) === want;
	} catch {
		return false;
	}
}
