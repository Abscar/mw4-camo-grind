/**
 * Plays the title menu's hardtekk (titleTrack.ts) with Web Audio: the intro once, then a seamless loop (the last
 * moments before the loop's end are cross-faded with what leads into its start, so the seam doesn't click), and tells
 * the car where in the song it is so the bass dips land on the kicks. Browsers only allow sound after a click or key
 * press: `start()` can be called any time, it resumes on the next gesture. On / off is remembered per device.
 * Browser only.
 */
import trackUrl from '#lib/assets/mayhem/menu/motorway-rumble.mp3?url';
import { TRACK, songPos } from './titleTrack.ts';

const KEY = 'mw4-camo-grind:madness-title-music';
const VOL = 0.28; // halved 2026-12-01 (the user: "sänk musiken i main menyn med hälften typ")

let ctx: AudioContext | null = null;
let buffer: AudioBuffer | null = null;
let loading: Promise<AudioBuffer | null> | null = null;
let src: AudioBufferSourceNode | null = null;
let gain: GainNode | null = null;
/** a lowpass after the song (the car run's slow motion muffles it) */
let lp: BiquadFilterNode | null = null;
let muffled = 0;
/** ctx time the song's position 0 played at */
let zero = 0;
/** where to start next time (the intro only the first time) */
let nextFrom = 0;
let wanted = false;

export function musicOn(): boolean {
	try {
		return localStorage.getItem(KEY) !== 'off';
	} catch {
		return true;
	}
}
export function setMusicOn(on: boolean): void {
	try {
		localStorage.setItem(KEY, on ? 'on' : 'off');
	} catch {
		// private window: just this time
	}
}

/** the cross-fade at the seam: the end of the loop slides into what comes just before its start */
function seam(b: AudioBuffer) {
	const sr = b.sampleRate;
	const n = Math.round(TRACK.xfade * sr);
	const end = Math.round(TRACK.loopEnd * sr);
	const start = Math.round(TRACK.loopStart * sr);
	for (let ch = 0; ch < b.numberOfChannels; ch++) {
		const d = b.getChannelData(ch);
		for (let i = 0; i < n; i++) {
			const k = i / n;
			// equal-power: the end fades out, the lead-in to the start fades in
			d[end - n + i] = d[end - n + i] * Math.cos((k * Math.PI) / 2) + d[start - n + i] * Math.sin((k * Math.PI) / 2);
		}
	}
}

function load(): Promise<AudioBuffer | null> {
	loading ??= fetch(trackUrl)
		.then((r) => r.arrayBuffer())
		.then((a) => ctx!.decodeAudioData(a))
		.then((b) => {
			seam(b);
			buffer = b;
			return b;
		})
		.catch(() => {
			loading = null;
			return null;
		});
	return loading;
}

/** start (or keep) the song; fades in. Safe to call again and again, and before any click (it then waits).
 * `fromLoop`: skip the intro and start right on the loop's beat (the car run, 2026-12-01). */
export async function startMusic(fromLoop = false): Promise<void> {
	wanted = true;
	if (fromLoop && !src) nextFrom = TRACK.loopStart;
	if (typeof AudioContext === 'undefined') return;
	ctx ??= new AudioContext();
	if (ctx.state === 'suspended') ctx.resume().catch(() => {});
	if (src) return;
	const b = buffer ?? (await load());
	if (!b || !wanted || src || !ctx) return;
	gain = ctx.createGain();
	gain.gain.setValueAtTime(0, ctx.currentTime);
	gain.gain.linearRampToValueAtTime(VOL, ctx.currentTime + 0.6);
	gain.connect(ctx.destination);
	const s = ctx.createBufferSource();
	s.buffer = b;
	s.loop = true;
	s.loopStart = TRACK.loopStart;
	s.loopEnd = TRACK.loopEnd;
	lp = ctx.createBiquadFilter();
	lp.type = 'lowpass';
	lp.frequency.value = 20000;
	lp.connect(gain);
	s.connect(lp);
	const from = nextFrom;
	s.start(ctx.currentTime + 0.02, from);
	zero = ctx.currentTime + 0.02 - from;
	src = s;
}

/** muffle the song (0 = clear … 1 = as if under water): the car run's slow motion */
export function musicMuffle(k: number): void {
	if (!ctx || !lp || Math.abs(k - muffled) < 0.02) return;
	muffled = k;
	lp.frequency.setTargetAtTime(20000 * Math.pow(400 / 20000, Math.max(0, Math.min(1, k))), ctx.currentTime, 0.05);
}

/** fade out and stop; the next start picks up at the loop (no intro again) */
export function stopMusic(): void {
	wanted = false;
	if (!ctx || !src || !gain) return;
	const s = src;
	const g = gain;
	const t = ctx.currentTime;
	g.gain.cancelScheduledValues(t);
	g.gain.setValueAtTime(g.gain.value, t);
	g.gain.linearRampToValueAtTime(0, t + 0.35);
	s.stop(t + 0.4);
	s.onended = () => g.disconnect();
	src = null;
	gain = null;
	lp = null;
	muffled = 0;
	nextFrom = TRACK.loopStart;
}

/** the window was hidden / shown: hold the sound clock (and the position with it) */
export function pauseMusic(hidden: boolean): void {
	if (!ctx || !src) return;
	if (hidden) ctx.suspend().catch(() => {});
	else ctx.resume().catch(() => {});
}

/** where in the song the speakers are right now, or null when nothing is playing */
export function musicPos(): number | null {
	if (!ctx || !src || ctx.state !== 'running') return null;
	const lag = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
	return songPos(ctx.currentTime - zero - lag);
}
