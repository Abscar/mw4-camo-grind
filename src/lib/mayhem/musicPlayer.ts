/**
 * Plays the game's background songs (music.ts) with Web Audio: one song at a time, a soft cross-fade when the scene
 * changes, each song looping on its measured bars (the seam is cross-faded like the title song's). A song is fetched
 * the first time it is wanted, never all at start. A song you come back to carries on where it was left (the HQ's
 * lo-fi doesn't start over after every mission). Sound needs a click or key press first: `setMusic` can be called any
 * time, it starts when the browser allows it. Browser only.
 */
import { SEAM, TRACKS, trackPos, type Track, type TrackId } from './music.ts';

const URLS = import.meta.glob('../assets/mayhem/musik/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (t: Track) => URLS[`../assets/mayhem/musik/${t.file}.mp3`];

const FADE_IN = 0.9;
const FADE_OUT = 0.7;

let ctx: AudioContext | null = null;
const buffers = new Map<TrackId, AudioBuffer>();
const loading = new Map<TrackId, Promise<AudioBuffer | null>>();
/** where each song was left (s into the file) */
const leftAt = new Map<TrackId, number>();

interface Voice {
	id: TrackId;
	src: AudioBufferSourceNode;
	gain: GainNode;
	/** ctx time it started, and the song position it started from */
	t0: number;
	from: number;
}
let now: Voice | null = null;
let want: TrackId | null = null;
let level = 1;
/** the player's music slider (settings.music), 0 … 1 */
let master = 1;

function seam(b: AudioBuffer, t: Track) {
	const sr = b.sampleRate;
	const n = Math.round(SEAM * sr);
	const end = Math.round(t.loopEnd * sr);
	const start = Math.round(t.loopStart * sr);
	if (start < n || end > b.length || end - start < n * 2) return;
	for (let ch = 0; ch < b.numberOfChannels; ch++) {
		const d = b.getChannelData(ch);
		for (let i = 0; i < n; i++) {
			const k = i / n;
			d[end - n + i] = d[end - n + i] * Math.cos((k * Math.PI) / 2) + d[start - n + i] * Math.sin((k * Math.PI) / 2);
		}
	}
}

function load(id: TrackId): Promise<AudioBuffer | null> {
	const have = buffers.get(id);
	if (have) return Promise.resolve(have);
	let p = loading.get(id);
	if (!p) {
		const url = urlOf(TRACKS[id]);
		p = url
			? fetch(url)
					.then((r) => r.arrayBuffer())
					.then((a) => ctx!.decodeAudioData(a))
					.then((b) => {
						seam(b, TRACKS[id]);
						buffers.set(id, b);
						return b;
					})
					.catch(() => {
						loading.delete(id);
						return null;
					})
			: Promise.resolve(null);
		loading.set(id, p);
	}
	return p;
}

function fadeOut(v: Voice) {
	if (!ctx) return;
	const t = ctx.currentTime;
	leftAt.set(v.id, trackPos(TRACKS[v.id], t - v.t0, v.from));
	v.gain.gain.cancelScheduledValues(t);
	v.gain.gain.setValueAtTime(v.gain.gain.value, t);
	v.gain.gain.linearRampToValueAtTime(0, t + FADE_OUT);
	v.src.stop(t + FADE_OUT + 0.05);
	v.src.onended = () => v.gain.disconnect();
}

async function begin(id: TrackId) {
	if (!ctx) return;
	const b = await load(id);
	// the scene may have changed while it was fetched
	if (!b || !ctx || want !== id || now?.id === id) return;
	const t = TRACKS[id];
	const gain = ctx.createGain();
	const at = ctx.currentTime + 0.02;
	gain.gain.setValueAtTime(0, at);
	gain.gain.linearRampToValueAtTime(t.vol * level * master, at + FADE_IN);
	gain.connect(ctx.destination);
	const src = ctx.createBufferSource();
	src.buffer = b;
	if (t.loopEnd > t.loopStart && t.loopEnd <= b.duration) {
		src.loop = true;
		src.loopStart = t.loopStart;
		src.loopEnd = t.loopEnd;
	} else src.loop = true;
	const from = Math.min(leftAt.get(id) ?? 0, Math.max(0, b.duration - 0.5));
	src.connect(gain);
	src.start(at, from);
	now = { id, src, gain, t0: at, from };
}

/**
 * The song that should be playing (null = quiet) and how loud (1 = the song's own level; lower while paused).
 * Call it as often as you like: nothing happens when nothing changed.
 */
export function setMusic(id: TrackId | null, lvl = 1): void {
	if (typeof AudioContext === 'undefined') return;
	if (!ctx) {
		if (!id) return;
		ctx = new AudioContext();
	}
	if (id && ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
	if (lvl !== level) {
		level = lvl;
		if (now && now.id === id) {
			const t = ctx.currentTime;
			now.gain.gain.cancelScheduledValues(t);
			now.gain.gain.setValueAtTime(now.gain.gain.value, t);
			now.gain.gain.linearRampToValueAtTime(TRACKS[now.id].vol * level * master, t + 0.35);
		}
	}
	if (id === want) return;
	want = id;
	if (now && now.id !== id) {
		fadeOut(now);
		now = null;
	}
	if (id && !now) void begin(id);
}

/** the player's music slider (0 … 1): the song playing follows at once */
export function setMusicVolume(v: number): void {
	const m = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
	if (m === master) return;
	master = m;
	if (!ctx || !now) return;
	const t = ctx.currentTime;
	now.gain.gain.cancelScheduledValues(t);
	now.gain.gain.setValueAtTime(now.gain.gain.value, t);
	now.gain.gain.linearRampToValueAtTime(TRACKS[now.id].vol * level * master, t + 0.15);
}

/** the window was hidden / shown: hold the songs */
export function holdMusic(hidden: boolean): void {
	if (!ctx) return;
	if (hidden) ctx.suspend().catch(() => {});
	else if (want) ctx.resume().catch(() => {});
}

/** for checks: what is playing and what is wanted */
export function musicState(): { want: TrackId | null; playing: TrackId | null; running: boolean; gain: number } {
	return { want, playing: now?.id ?? null, running: ctx?.state === 'running', gain: now?.gain.gain.value ?? 0 };
}
