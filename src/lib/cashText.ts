/**
 * A casino machine's words with Abscars Madness cash instead of burgers (2026-12-03, the user, about Abscar's Fortune
 * in Skeddbar: "det ska inte vara burgers från camogrind sidan som dras här utan de e spelets currency").
 * Every string (and every string a function returns) has "1,200 🍔" turned into "$1,200" and any other 🍔 into "$";
 * a label that is just "Burgers" (the credits readout) says "Cash".
 * Pure (tests: scripts/cash-text.test.js).
 */
export const cashLine = (s: string) => (s === 'Burgers' ? 'Cash' : s).replace(/(\+|−|-)?([\d,.]+[kM]?) 🍔/g, (_, sign: string | undefined, n: string) => `${sign ?? ''}$${n}`).replace(/🍔/g, '$');

/** the same text tree, in cash (cached per tree) */
const done = new WeakMap<object, unknown>();
export function asCash<T>(text: T): T {
	if (typeof text === 'string') return cashLine(text) as T;
	if (typeof text === 'function') return ((...a: unknown[]) => asCash((text as (...b: unknown[]) => unknown)(...a))) as T;
	if (!text || typeof text !== 'object') return text;
	const hit = done.get(text);
	if (hit) return hit as T;
	const out = (Array.isArray(text) ? [] : {}) as Record<string, unknown>;
	done.set(text, out);
	for (const [k, v] of Object.entries(text)) out[k] = asCash(v);
	return out as T;
}

/** an amount as cash: $1,200 */
export const cash = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
