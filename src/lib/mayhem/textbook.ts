/**
 * The Textbook (2026-12-09, the user approved "Textboken": write the game's words yourself instead of asking for each
 * line). The game's texts live in objects of strings (i18n/mayhem.ts); this lists every plain string in them by its path
 * ("game.hq.rooms.war"), keeps the player's own wording per device, and writes it INTO those objects when the game
 * loads, so every screen reads the new words without knowing. Lines built by code (functions) are left alone. A path
 * that no longer exists is kept in the save but does nothing (text ids are STORED: renaming a key drops its rewrite).
 * Pure; scripts/madness-textbook.test.js.
 */
export const TEXTBOOK_KEY = 'mw4-camo-grind:madness-textbook';
export const TEXT_MAX = 400;
export type Books = Record<string, unknown>;
export interface TextRow {
	path: string;
	/** the game's own wording */
	base: string;
}
export interface TextbookSave {
	v: 1;
	/** path → the player's wording */
	own: Record<string, string>;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/** every plain string in the books, in reading order */
export function textRows(books: Books): TextRow[] {
	const out: TextRow[] = [];
	const walk = (v: unknown, path: string, depth: number) => {
		if (typeof v === 'string') out.push({ path, base: v });
		else if (isObj(v) && depth < 12) for (const k of Object.keys(v)) walk((v as Record<string, unknown>)[k], path ? `${path}.${k}` : k, depth + 1);
	};
	walk(books, '', 0);
	return out;
}

export function cleanText(v: unknown): string | null {
	if (typeof v !== 'string') return null;
	const s = v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').slice(0, TEXT_MAX);
	return s.trim() ? s : null;
}
export function parseTextbook(raw: unknown): TextbookSave {
	const own: Record<string, string> = {};
	const o = isObj(raw) && isObj(raw.own) ? raw.own : {};
	for (const k of Object.keys(o).slice(0, 5000)) {
		const s = cleanText(o[k]);
		if (s !== null && k.length <= 200) own[k] = s;
	}
	return { v: 1, own };
}

/** write the player's wording into the books (only over existing plain strings); returns how many took */
export function applyTextbook(books: Books, save: TextbookSave): number {
	let n = 0;
	for (const path of Object.keys(save.own)) {
		const keys = path.split('.');
		let at: unknown = books;
		for (let i = 0; i < keys.length - 1 && isObj(at); i++) at = Object.hasOwn(at, keys[i]) ? at[keys[i]] : undefined;
		const last = keys[keys.length - 1];
		if (isObj(at) && Object.hasOwn(at, last) && typeof at[last] === 'string') {
			try {
				at[last] = save.own[path];
				n++;
			} catch {
				// a frozen book: its words stay
			}
		}
	}
	return n;
}

/** set (or with the game's own wording / nothing: clear) one line */
export function setText(save: TextbookSave, path: string, text: string, base: string): TextbookSave {
	const own = { ...save.own };
	const s = cleanText(text);
	if (s === null || s === base) delete own[path];
	else own[path] = s;
	return { v: 1, own };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
export function readTextbook(store: Store | null): TextbookSave {
	try {
		const raw = store?.getItem(TEXTBOOK_KEY);
		return parseTextbook(raw ? JSON.parse(raw) : null);
	} catch {
		return { v: 1, own: {} };
	}
}
export function writeTextbook(store: Store | null, save: TextbookSave): boolean {
	try {
		store?.setItem(TEXTBOOK_KEY, JSON.stringify(save));
		return !!store;
	} catch {
		return false;
	}
}

/** rows matching a search (in the path, the game's wording or the player's), at most `cap` */
export function findRows(rows: readonly TextRow[], save: TextbookSave, q: string, onlyOwn: boolean, cap = 60): { rows: TextRow[]; total: number } {
	const words = q.toLowerCase().split(/\s+/).filter(Boolean);
	const hit = rows.filter((r) => {
		if (onlyOwn && !(r.path in save.own)) return false;
		if (!words.length) return true;
		const hay = `${r.path} ${r.base} ${save.own[r.path] ?? ''}`.toLowerCase();
		return words.every((w) => hay.includes(w));
	});
	return { rows: hit.slice(0, cap), total: hit.length };
}
