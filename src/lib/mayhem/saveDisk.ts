/**
 * The save file as a REAL file on the computer (2026-12-02, the user: "fixa sparfilen så att den sparas i en riktig fil
 * på min dator istället för på webbläsaren"). Desktop game only. The game still keeps everything in the browser's
 * storage as before (saveGame.ts); on top of that every checkpoint is written to a folder the player picked once:
 *   <folder>\Abscars Madness sparfil.json          the latest checkpoint (the same bundle as SAVE_KEY)
 *   <folder>\Abscars Madness sparfil (förra).json   the one before it
 * So if Edge's data is ever cleared, "Load a save file" brings the game back.
 *
 * How: the File System Access API (works for the file:// game in Edge's app window, checked in headless Edge). The
 * folder's handle is remembered in IndexedDB. A new start of the game may need the permission again: `diskAllow()`
 * has to run from a click / key press (Edge then asks once; "allow on every visit" makes it silent).
 * Everything here fails soft: no folder, no permission, a full disk = the game simply keeps saving in the browser.
 */
import { parseSave, type SaveFile } from '#lib/mayhem/saveGame.ts';

export const FILE_NAME = 'Abscars Madness sparfil.json';
export const PREV_NAME = 'Abscars Madness sparfil (förra).json';

/** none = no folder picked · ask = a folder is remembered but Edge wants a yes again · on = writing */
export type DiskState = 'off' | 'none' | 'ask' | 'on';
export interface DiskInfo {
	st: DiskState;
	/** the folder's name (for the little status line) */
	name: string;
}

type Perm = 'granted' | 'denied' | 'prompt';
interface FileHandle {
	getFile(): Promise<{ text(): Promise<string> }>;
	createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}
interface DirHandle {
	name: string;
	queryPermission(o: { mode: 'readwrite' }): Promise<Perm>;
	requestPermission(o: { mode: 'readwrite' }): Promise<Perm>;
	getFileHandle(name: string, o?: { create?: boolean }): Promise<FileHandle>;
}
type Picker = { showDirectoryPicker?: (o: object) => Promise<DirHandle>; showOpenFilePicker?: (o: object) => Promise<FileHandle[]> };

const DB = 'mw4-madness-disk';
const STORE = 'h';
const DIR = 'dir';

export const diskSupported = () => typeof window !== 'undefined' && typeof (window as Picker).showDirectoryPicker === 'function' && typeof indexedDB !== 'undefined';

function db(): Promise<IDBDatabase> {
	return new Promise((res, rej) => {
		const r = indexedDB.open(DB, 1);
		r.onupgradeneeded = () => r.result.createObjectStore(STORE);
		r.onsuccess = () => res(r.result);
		r.onerror = () => rej(r.error);
	});
}
async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const d = await db();
	try {
		return await new Promise<T>((res, rej) => {
			const tx = d.transaction(STORE, mode);
			const q = run(tx.objectStore(STORE));
			tx.oncomplete = () => res(q.result);
			tx.onerror = tx.onabort = () => rej(tx.error);
		});
	} finally {
		d.close();
	}
}

let dir: DirHandle | null = null;
const OFF: DiskInfo = { st: 'off', name: '' };
const info = (st: DiskState): DiskInfo => ({ st, name: dir?.name ?? '' });

/** look up the remembered folder (call once when the game opens) */
export async function diskOpen(): Promise<DiskInfo> {
	if (!diskSupported()) return OFF;
	try {
		dir = ((await idb('readonly', (s) => s.get(DIR))) as DirHandle | undefined) ?? null;
		if (!dir) return info('none');
		return info((await dir.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'on' : 'ask');
	} catch {
		dir = null;
		return info('none');
	}
}

/** ask Edge for the remembered folder again (only from a click / key press) */
export async function diskAllow(): Promise<DiskInfo> {
	if (!dir) return info(diskSupported() ? 'none' : 'off');
	try {
		return info((await dir.requestPermission({ mode: 'readwrite' })) === 'granted' ? 'on' : 'ask');
	} catch {
		return info('ask');
	}
}

/** let the player pick the folder (only from a click); null = they closed the dialog */
export async function diskPick(): Promise<DiskInfo | null> {
	if (!diskSupported()) return null;
	try {
		const h = await (window as Picker).showDirectoryPicker!({ id: 'abscars-madness-save', mode: 'readwrite', startIn: 'documents' });
		if ((await h.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') return null;
		dir = h;
		await idb('readwrite', (s) => s.put(h, DIR));
		return info('on');
	} catch {
		return null;
	}
}

async function readText(name: string): Promise<string | null> {
	if (!dir) return null;
	try {
		return await (await (await dir.getFileHandle(name)).getFile()).text();
	} catch {
		return null;
	}
}
async function writeText(name: string, text: string) {
	const w = await (await dir!.getFileHandle(name, { create: true })).createWritable();
	await w.write(text);
	await w.close();
}

let queue: Promise<unknown> = Promise.resolve();
/**
 * Write a checkpoint to the folder (the file that was there moves to PREV_NAME if it was a good, different one).
 * Writes run one after another. False = it could not be written (the browser copy is still there).
 */
export function diskWrite(text: string | null): Promise<boolean> {
	const job = queue.then(async () => {
		if (!dir || !text || !parseSave(text)) return false;
		try {
			if ((await dir.queryPermission({ mode: 'readwrite' })) !== 'granted') return false;
			const old = await readText(FILE_NAME);
			if (old === text) return true;
			if (old && parseSave(old)) await writeText(PREV_NAME, old);
			await writeText(FILE_NAME, text);
			return true;
		} catch {
			return false;
		}
	});
	queue = job;
	return job;
}

/** the checkpoint in the picked folder (the one before it when the latest cannot be read) */
export async function diskRead(): Promise<SaveFile | null> {
	return parseSave(await readText(FILE_NAME)) ?? parseSave(await readText(PREV_NAME));
}

/** let the player point at a save file anywhere (only from a click); null = closed, 'bad' = not one of ours */
export async function diskChooseFile(): Promise<SaveFile | 'bad' | null> {
	const open = (window as Picker).showOpenFilePicker;
	if (typeof open !== 'function') return null;
	try {
		const [h] = await open({ id: 'abscars-madness-save', startIn: 'documents', types: [{ description: 'Abscars Madness', accept: { 'application/json': ['.json'] } }] });
		return parseSave(await (await h.getFile()).text()) ?? 'bad';
	} catch {
		return null;
	}
}
