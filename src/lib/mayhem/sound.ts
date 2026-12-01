/**
 * Abscars Madness' sounds (2026-11-22; new gun sounds + movement sounds 2026-11-23, the user: "new sounds,
 * different gunshots for different kinds of weapons"). All made with Web Audio on the fly (no files), like the
 * site's other sounds. Every gun kind has its own recipe built from a few layers: a sharp crack (filtered noise),
 * a body thump (a falling tone), a tail (a longer low noise), sometimes an echo, and after some guns a mechanical
 * part (the shotgun's pump, the sniper's bolt). Enemy shots sound further away (quieter, duller).
 * Moves: jump whoosh, a higher airy one for the double jump, wall kick, landing thud, footsteps, dash, slam.
 * Starts on the Play tap (browsers only allow audio after one). Its own mute, remembered per device.
 *
 * Real recorded gunshots since 2026-11-23 (the user picked free CC0 sounds): the first shot of one file per gun
 * kind from "The Free Firearm Sound Library" (Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney; CC0, no
 * credit needed; opengameart.org/content/the-free-firearm-sound-library), cut to mono 24 kHz WAVs in
 * src/lib/assets/mayhem/ (≈ 195 KB in all): pistol = Colt 1911, smg = Carl Gustav M45, ar = AR-15, lmg = AK-47
 * (played a little lower), shotgun = Benelli Nova, marksman = SKS, sniper = Tikka T3 .30-06. They load on the
 * Play tap; until one has loaded (or if it can't) that gun uses its synth recipe below. The shotgun's pump and
 * the sniper's bolt are still synth layers on top. Launcher + melee stay synth (the library has neither).
 */
import type { GameEvent } from './engine.ts';
import type { GunKind } from './guns.ts';
import type { GadgetSound } from './gadgets.ts';
import pistolWav from '#lib/assets/mayhem/pistol.wav';
import smgWav from '#lib/assets/mayhem/smg.wav';
import arWav from '#lib/assets/mayhem/ar.wav';
import lmgWav from '#lib/assets/mayhem/lmg.wav';
import shotgunWav from '#lib/assets/mayhem/shotgun.wav';
import marksmanWav from '#lib/assets/mayhem/marksman.wav';
import sniperWav from '#lib/assets/mayhem/sniper.wav';
/** the hitmarker sound the user picked (2026-11-24: "använd detta ljudet", a QuickSounds.com file they downloaded;
 *  told it is most likely the game's own sound, they chose it anyway). Synth tick until it has loaded. */
import hitmarkerMp3 from '#lib/assets/mayhem/hitmarker.mp3';
/** death sounds the user sent (2026-11-24): the classic "oof" when an enemy dies, the "wasted" sting when the
 *  player dies. Synth sounds until they have loaded. */
import oofMp3 from '#lib/assets/mayhem/oof.mp3';
import wastedMp3 from '#lib/assets/mayhem/wasted.mp3';
import { CLIPS, LOOP_NAMES, SPECIAL_GROUPS, clipsFor, clipsIn, type Clip, type ClipName, type LoopWant } from './soundMap.ts';

/**
 * The recorded sounds (2026-12-01, soundMap.ts): 93 .mp3 files the user had made, one per thing that happens. Only
 * their addresses are known up front; a file is fetched and decoded the first time its part of the game comes up
 * (a special's title card, the Cave, Run Home, an HQ room), never all at the start. Until one has loaded (or if it
 * can't) the old synth sound plays instead, where there was one.
 */
const CLIP_URL = import.meta.glob('../assets/mayhem/ljud/*.mp3', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const urlOf = (n: ClipName): string | undefined => CLIP_URL[`../assets/mayhem/ljud/${n}.mp3`];

/** where a one-shot really starts: the generated files often open with a little silence */
function lead(buf: AudioBuffer) {
	const d = buf.getChannelData(0);
	let i = 0;
	while (i < d.length && Math.abs(d[i]) < 0.02) i++;
	return Math.max(0, Math.min(buf.duration - 0.05, i / buf.sampleRate - 0.005));
}

/**
 * A loop without a seam: mp3 files carry a little silence at both ends and "seamless" generated loops rarely are, so
 * the silence is cut off and the last 0.4 s is faded into the first 0.4 s (equal power). Mono, to keep memory down.
 */
function seamless(ctx: AudioContext, buf: AudioBuffer) {
	const n = buf.length;
	const mono = new Float32Array(n);
	for (let c = 0; c < buf.numberOfChannels; c++) {
		const d = buf.getChannelData(c);
		for (let i = 0; i < n; i++) mono[i] += d[i] / buf.numberOfChannels;
	}
	let a = 0, b = n - 1;
	while (a < b && Math.abs(mono[a]) < 0.004) a++;
	while (b > a && Math.abs(mono[b]) < 0.004) b--;
	const len = b - a + 1;
	const x = Math.floor(Math.min(0.4 * buf.sampleRate, len / 4));
	if (len < buf.sampleRate * 0.5 || x < 16) return buf;
	const out = ctx.createBuffer(1, len - x, buf.sampleRate);
	const o = out.getChannelData(0);
	for (let i = 0; i < len - x; i++) o[i] = mono[a + i];
	for (let i = 0; i < x; i++) {
		const th = (i / x) * Math.PI * 0.5;
		o[i] = mono[a + i] * Math.sin(th) + mono[a + len - x + i] * Math.cos(th);
	}
	return out;
}

/** recorded shots: file, loudness, base playback rate, and which synth layers (by index) still play on top */
const REC: Partial<Record<GunKind, { url: string; vol: number; rate: number; keep: number[] }>> = {
	pistol: { url: pistolWav, vol: 0.62, rate: 1, keep: [] },
	smg: { url: smgWav, vol: 0.5, rate: 1.04, keep: [] },
	ar: { url: arWav, vol: 0.6, rate: 1, keep: [] },
	lmg: { url: lmgWav, vol: 0.62, rate: 0.9, keep: [] },
	shotgun: { url: shotgunWav, vol: 0.8, rate: 1, keep: [3, 4, 5, 6] },
	marksman: { url: marksmanWav, vol: 0.7, rate: 1, keep: [] },
	sniper: { url: sniperWav, vol: 0.85, rate: 1, keep: [4, 5, 6] }
};

type Layer =
	| { n: 'noise'; type: BiquadFilterType; f: number; to?: number; q: number; len: number; vol: number; at?: number }
	| { n: 'tone'; wave: OscillatorType; f: number; to: number; len: number; vol: number; at?: number };

/** a recipe per gun kind (volumes are for your own shots) */
const GUN: Record<GunKind, Layer[]> = {
	pistol: [
		{ n: 'noise', type: 'highpass', f: 2600, q: 0.7, len: 0.05, vol: 0.34 },
		{ n: 'tone', wave: 'triangle', f: 320, to: 120, len: 0.07, vol: 0.32 },
		{ n: 'noise', type: 'lowpass', f: 900, q: 0.5, len: 0.18, vol: 0.12, at: 0.01 }
	],
	smg: [
		{ n: 'noise', type: 'bandpass', f: 3200, q: 1.1, len: 0.035, vol: 0.26 },
		{ n: 'tone', wave: 'square', f: 260, to: 140, len: 0.04, vol: 0.12 },
		{ n: 'noise', type: 'lowpass', f: 1400, q: 0.6, len: 0.07, vol: 0.1 }
	],
	ar: [
		{ n: 'noise', type: 'bandpass', f: 1900, q: 0.8, len: 0.05, vol: 0.32 },
		{ n: 'tone', wave: 'triangle', f: 210, to: 70, len: 0.09, vol: 0.4 },
		{ n: 'noise', type: 'lowpass', f: 700, q: 0.5, len: 0.22, vol: 0.14, at: 0.01 }
	],
	shotgun: [
		{ n: 'noise', type: 'lowpass', f: 1600, q: 0.4, len: 0.08, vol: 0.55 },
		{ n: 'tone', wave: 'sine', f: 120, to: 38, len: 0.32, vol: 0.6 },
		{ n: 'noise', type: 'lowpass', f: 500, q: 0.4, len: 0.45, vol: 0.26, at: 0.02 },
		// the pump: chk … chk
		{ n: 'noise', type: 'highpass', f: 3500, q: 1, len: 0.03, vol: 0.18, at: 0.36 },
		{ n: 'tone', wave: 'square', f: 900, to: 500, len: 0.03, vol: 0.06, at: 0.36 },
		{ n: 'noise', type: 'highpass', f: 2800, q: 1, len: 0.035, vol: 0.2, at: 0.5 },
		{ n: 'tone', wave: 'square', f: 700, to: 400, len: 0.03, vol: 0.06, at: 0.5 }
	],
	lmg: [
		{ n: 'noise', type: 'bandpass', f: 1300, q: 0.8, len: 0.06, vol: 0.32 },
		{ n: 'tone', wave: 'sawtooth', f: 150, to: 55, len: 0.1, vol: 0.3 },
		{ n: 'noise', type: 'lowpass', f: 500, q: 0.5, len: 0.2, vol: 0.16 }
	],
	marksman: [
		{ n: 'noise', type: 'highpass', f: 2200, q: 0.8, len: 0.06, vol: 0.42 },
		{ n: 'tone', wave: 'triangle', f: 260, to: 60, len: 0.14, vol: 0.42 },
		{ n: 'noise', type: 'lowpass', f: 600, q: 0.5, len: 0.35, vol: 0.18, at: 0.01 },
		// echo off the walls
		{ n: 'noise', type: 'bandpass', f: 1100, q: 0.7, len: 0.12, vol: 0.1, at: 0.13 }
	],
	sniper: [
		{ n: 'noise', type: 'highpass', f: 1800, q: 0.7, len: 0.09, vol: 0.55 },
		{ n: 'tone', wave: 'sine', f: 180, to: 32, len: 0.45, vol: 0.6 },
		{ n: 'noise', type: 'lowpass', f: 420, q: 0.4, len: 0.8, vol: 0.28, at: 0.02 },
		{ n: 'noise', type: 'bandpass', f: 900, q: 0.6, len: 0.2, vol: 0.12, at: 0.22 },
		// the bolt: click … clack
		{ n: 'noise', type: 'highpass', f: 3000, q: 1.2, len: 0.03, vol: 0.16, at: 0.55 },
		{ n: 'tone', wave: 'square', f: 1200, to: 800, len: 0.025, vol: 0.05, at: 0.55 },
		{ n: 'noise', type: 'highpass', f: 2400, q: 1.2, len: 0.04, vol: 0.18, at: 0.72 }
	],
	launcher: [
		{ n: 'tone', wave: 'sine', f: 90, to: 40, len: 0.25, vol: 0.5 },
		// the rocket's whoosh, rising
		{ n: 'noise', type: 'bandpass', f: 400, to: 2600, q: 1.4, len: 0.5, vol: 0.3 },
		{ n: 'noise', type: 'lowpass', f: 800, q: 0.5, len: 0.15, vol: 0.25 }
	],
	melee: [{ n: 'noise', type: 'bandpass', f: 900, to: 4200, q: 2.2, len: 0.14, vol: 0.22 }]
};

/** how often the same gun may start a new sound (an SMG fires 13 times a second) */
const GAP: Record<GunKind, number> = { pistol: 0.03, smg: 0.05, ar: 0.05, shotgun: 0.1, lmg: 0.05, marksman: 0.05, sniper: 0.1, launcher: 0.1, melee: 0.05 };

export class MayhemSound {
	#muted = false;
	get muted() {
		return this.#muted;
	}
	/** muting also cuts what is playing (a long recorded sound would otherwise ring on) */
	set muted(v: boolean) {
		this.#muted = v;
		if (v) this.hush();
	}
	#vol = 0.8;
	/** 0 … 1, from the game's settings */
	set volume(v: number) {
		this.#vol = Math.min(1, Math.max(0, v));
		if (this.#out) this.#out.gain.value = 0.75 * this.#vol;
	}
	#ctx: AudioContext | null = null;
	#noise: AudioBuffer | null = null;
	#out: GainNode | null = null;
	#last = new Map<string, number>();
	#rec = new Map<GunKind, AudioBuffer>();
	#hitBuf: AudioBuffer | null = null;
	#oofBuf: AudioBuffer | null = null;
	#wastedBuf: AudioBuffer | null = null;

	// ---------- the recorded clips (soundMap.ts) ----------
	#clips = new Map<ClipName, { buf: AudioBuffer; off: number }>();
	#loading = new Set<ClipName>();
	#failed = new Set<ClipName>();
	/** asked for while still loading: played when it arrives, if that is soon enough */
	#late = new Map<ClipName, number>();
	#live = new Set<{ n: ClipName; src: AudioBufferSourceNode; g: GainNode }>();
	#loops = new Map<ClipName, { src: AudioBufferSourceNode; g: GainNode }>();
	/** every clip goes through here: turned down while the game is paused */
	#bus: GainNode | null = null;
	#held = false;

	/** fetch + decode these clips now (each once); a failure leaves that sound on its synth reserve */
	preload(names: readonly ClipName[]) {
		const ctx = this.#ctx;
		if (!ctx) return;
		for (const n of names) {
			if (this.#clips.has(n) || this.#loading.has(n) || this.#failed.has(n)) continue;
			const url = urlOf(n);
			if (!url) continue;
			this.#loading.add(n);
			fetch(url)
				.then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
				.then((data) => new Promise<AudioBuffer>((ok, bad) => ctx.decodeAudioData(data, ok, bad)))
				.then((buf) => {
					this.#loading.delete(n);
					if (this.#ctx !== ctx) return;
					this.#clips.set(n, (CLIPS[n] as Clip).loop ? { buf: seamless(ctx, buf), off: 0 } : { buf, off: lead(buf) });
					const asked = this.#late.get(n);
					this.#late.delete(n);
					if (asked !== undefined && ctx.currentTime - asked < 0.8 && !this.#muted && ctx.state === 'running') this.#start(n);
				})
				.catch(() => {
					this.#loading.delete(n);
					this.#failed.add(n);
				});
		}
	}
	/** fetch whole groups ('grotta', 'hem', …) */
	preloadGroups(...groups: string[]) {
		this.preload(clipsIn(...groups));
	}
	/** is this clip ready to play? (for the check scripts too) */
	has(n: ClipName) {
		return this.#clips.has(n);
	}
	/** what is sounding right now, and how often each clip has started (for the check scripts) */
	get playing() {
		return { clips: [...this.#live].map((l) => l.n), loops: [...this.#loops.keys()], count: Object.fromEntries(this.#count), loaded: this.#clips.size, failed: [...this.#failed] };
	}
	#count = new Map<ClipName, number>();

	/**
	 * Play a recorded clip by name. false = it isn't loaded yet (it is being fetched now): the caller plays its synth
	 * reserve; with `late` the clip itself still plays if it arrives within a moment (for sounds with no reserve).
	 */
	clip(n: ClipName, late = true): boolean {
		const ctx = this.#ctx;
		if (this.#muted || !ctx || ctx.state !== 'running') return false;
		if (!this.#clips.has(n)) {
			if (late) this.#late.set(n, ctx.currentTime);
			this.preload([n]);
			return false;
		}
		this.#start(n);
		return true;
	}

	#start(n: ClipName) {
		const ctx = this.#ctx, bus = this.#bus, got = this.#clips.get(n);
		if (!ctx || !bus || !got) return;
		const c: Clip = CLIPS[n];
		if (c.gap && !this.#ok('clip-' + n, c.gap)) return;
		for (const o of c.stop ?? []) this.#cut(o as ClipName);
		if (c.solo) this.#cut(n);
		const src = ctx.createBufferSource();
		src.buffer = got.buf;
		if (c.vary) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * c.vary;
		const g = ctx.createGain();
		const t = ctx.currentTime + (c.at ?? 0);
		g.gain.setValueAtTime(c.vol, t);
		src.connect(g).connect(bus);
		if (c.max && c.max < got.buf.duration - got.off) {
			// a long tail: fade it out
			g.gain.setValueAtTime(c.vol, t + c.max - 0.25);
			g.gain.linearRampToValueAtTime(0, t + c.max);
			src.start(t, got.off, c.max + 0.05);
		} else src.start(t, got.off);
		this.#count.set(n, (this.#count.get(n) ?? 0) + 1);
		const live = { n, src, g };
		this.#live.add(live);
		src.onended = () => this.#live.delete(live);
	}

	/** stop a clip that is playing (a quick fade, no click); null = all of them */
	#cut(n: ClipName | null) {
		const ctx = this.#ctx;
		if (!ctx) return;
		const now = ctx.currentTime;
		for (const l of this.#live) {
			if (n && l.n !== n) continue;
			l.g.gain.cancelScheduledValues(now);
			l.g.gain.setValueAtTime(l.g.gain.value, now);
			l.g.gain.linearRampToValueAtTime(0, now + 0.07);
			try {
				l.src.stop(now + 0.1);
			} catch {
				/* already stopped */
			}
			this.#live.delete(l);
		}
	}

	/** one looping bed: null = fade out and stop; a level of 0 keeps it running silently (it comes back at once) */
	#loop(n: ClipName, want: LoopWant | null) {
		const ctx = this.#ctx, bus = this.#bus;
		if (!ctx || !bus) return;
		const now = ctx.currentTime;
		let l = this.#loops.get(n);
		if (!want) {
			if (l) {
				l.g.gain.setTargetAtTime(0, now, 0.08);
				l.src.stop(now + 0.6);
				this.#loops.delete(n);
			}
			return;
		}
		const got = this.#clips.get(n);
		if (!got) {
			this.preload([n]);
			return;
		}
		if (!l) {
			const src = ctx.createBufferSource();
			src.buffer = got.buf;
			src.loop = true;
			const g = ctx.createGain();
			g.gain.value = 0;
			src.connect(g).connect(bus);
			src.start(now, Math.random() * got.buf.duration * 0.5);
			l = { src, g };
			this.#loops.set(n, l);
			this.#count.set(n, (this.#count.get(n) ?? 0) + 1);
		}
		l.g.gain.setTargetAtTime((CLIPS[n] as Clip).vol * Math.max(0, Math.min(1, want.vol)), now, 0.12);
		l.src.playbackRate.setTargetAtTime(Math.max(0.4, Math.min(2.5, want.rate)), now, 0.08);
	}

	/** the looping beds that should run this frame (soundMap.ts wantedLoops); null = none (paused, menu, muted) */
	ambience(want: Partial<Record<ClipName, LoopWant>> | null) {
		const ctx = this.#ctx;
		if (!ctx) return;
		const on = !!want && !this.#muted && ctx.state === 'running';
		for (const n of LOOP_NAMES) {
			if (n === 'drift-motor' || n === 'drift-sladd') continue; // drift() runs those
			this.#loop(n, on ? (want![n] ?? null) : null);
		}
	}

	/** the game is paused: the recorded sounds go quiet until it goes on */
	hold(paused: boolean) {
		if (paused === this.#held) return;
		this.#held = paused;
		const ctx = this.#ctx;
		if (ctx && this.#bus) this.#bus.gain.setTargetAtTime(paused ? 0 : 1, ctx.currentTime, 0.04);
	}

	/** cut every recorded sound now (leaving a level, muting) */
	hush() {
		this.#cut(null);
		for (const n of [...this.#loops.keys()]) this.#loop(n, null);
		this.#late.clear();
	}

	/** fetch + decode the recorded shots (once); a failure just leaves that gun on its synth sound */
	#loadRecordings(ctx: AudioContext) {
		fetch(hitmarkerMp3)
			.then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
			.then((data) => new Promise<AudioBuffer>((ok, bad) => ctx.decodeAudioData(data, ok, bad)))
			.then((buf) => (this.#hitBuf = buf))
			.catch(() => {});
		const one = (url: string, set: (b: AudioBuffer) => void) =>
			fetch(url)
				.then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
				.then((data) => new Promise<AudioBuffer>((ok, bad) => ctx.decodeAudioData(data, ok, bad)))
				.then(set)
				.catch(() => {});
		one(oofMp3, (b) => (this.#oofBuf = b));
		one(wastedMp3, (b) => (this.#wastedBuf = b));
		for (const [kind, r] of Object.entries(REC) as [GunKind, NonNullable<(typeof REC)[GunKind]>][]) {
			fetch(r.url)
				.then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
				.then((data) => new Promise<AudioBuffer>((ok, bad) => ctx.decodeAudioData(data, ok, bad)))
				.then((buf) => this.#rec.set(kind, buf))
				.catch(() => {});
		}
	}

	/** play a recorded shot; enemies' are quieter and duller (further away) */
	#sample(buf: AudioBuffer, vol: number, rate: number, dull: boolean) {
		const ctx = this.#ctx!;
		const src = ctx.createBufferSource();
		src.buffer = buf;
		src.playbackRate.value = rate;
		const g = ctx.createGain();
		g.gain.value = vol;
		let node: AudioNode = src.connect(g);
		if (dull) {
			const lp = ctx.createBiquadFilter();
			lp.type = 'lowpass';
			lp.frequency.value = 1800;
			node = node.connect(lp);
		}
		node.connect(this.#out!);
		src.start();
	}

	/** the game was closed: shut its sound down completely, so nothing of it keeps running on the site (2026-11-29) */
	close() {
		const ctx = this.#ctx;
		this.#ctx = null;
		this.#out = null;
		this.#noise = null;
		this.#crowd = null;
		this.#car = null;
		this.#bus = null;
		this.#held = false;
		this.#clips.clear();
		this.#live.clear();
		this.#loops.clear();
		this.#late.clear();
		if (ctx) ctx.close().catch(() => {});
	}

	unlock() {
		if (this.#ctx) {
			this.#ctx.resume().catch(() => {});
			return;
		}
		try {
			const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
			if (!C) return;
			const ctx = new C();
			const len = ctx.sampleRate * 1;
			const buf = ctx.createBuffer(1, len, ctx.sampleRate);
			const d = buf.getChannelData(0);
			for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
			// a soft limiter so a firefight doesn't clip
			const comp = ctx.createDynamicsCompressor();
			comp.threshold.value = -14;
			comp.ratio.value = 6;
			const out = ctx.createGain();
			out.gain.value = 0.75 * this.#vol;
			out.connect(comp).connect(ctx.destination);
			const bus = ctx.createGain();
			bus.connect(out);
			this.#bus = bus;
			this.#ctx = ctx;
			this.#noise = buf;
			this.#out = out;
			this.#loadRecordings(ctx);
		} catch {
			/* no audio: silent game */
		}
	}

	/** don't stack the same sound more than every `gap` seconds */
	#ok(key: string, gap: number) {
		const now = this.#ctx!.currentTime;
		if ((this.#last.get(key) ?? -1) > now - gap) return false;
		this.#last.set(key, now);
		return true;
	}

	#layer(l: Layer, gain = 1, dull = false) {
		const ctx = this.#ctx!;
		const t = ctx.currentTime + (l.at ?? 0);
		const g = ctx.createGain();
		g.gain.setValueAtTime(Math.max(0.0001, l.vol * gain), t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + l.len);
		let tail: AudioNode = g;
		if (dull) {
			const lp = ctx.createBiquadFilter();
			lp.type = 'lowpass';
			lp.frequency.value = 1500;
			g.connect(lp);
			tail = lp;
		}
		tail.connect(this.#out!);
		if (l.n === 'noise') {
			const src = ctx.createBufferSource();
			src.buffer = this.#noise;
			const fl = ctx.createBiquadFilter();
			fl.type = l.type;
			fl.frequency.setValueAtTime(l.f, t);
			if (l.to) fl.frequency.exponentialRampToValueAtTime(l.to, t + l.len);
			fl.Q.value = l.q;
			src.connect(fl).connect(g);
			src.start(t, Math.random() * 0.4, l.len + 0.03);
		} else {
			const o = ctx.createOscillator();
			o.type = l.wave;
			o.frequency.setValueAtTime(l.f, t);
			o.frequency.exponentialRampToValueAtTime(Math.max(20, l.to), t + l.len);
			o.connect(g);
			o.start(t);
			o.stop(t + l.len + 0.03);
		}
	}

	/** a crisp tick: a very short bright noise snap + a quick metallic ping that dies at once */
	#hitmark(pitch = 1, loud = 1) {
		if (this.#hitBuf) {
			this.#sample(this.#hitBuf, 0.7 * loud, pitch, false);
			return;
		}
		this.#layer({ n: 'noise', type: 'highpass', f: 4200 * pitch, q: 0.9, len: 0.012, vol: 0.32 * loud });
		this.#layer({ n: 'noise', type: 'bandpass', f: 3100 * pitch, q: 6, len: 0.035, vol: 0.34 * loud });
		this.#layer({ n: 'tone', wave: 'square', f: 2350 * pitch, to: 2150 * pitch, len: 0.028, vol: 0.09 * loud });
		this.#layer({ n: 'tone', wave: 'triangle', f: 4700 * pitch, to: 4500 * pitch, len: 0.02, vol: 0.07 * loud });
	}

	#burst(f: number, q: number, len: number, vol: number, type: BiquadFilterType = 'bandpass', to?: number) {
		this.#layer({ n: 'noise', type, f, q, len, vol, to });
	}

	#tone(from: number, to: number, len: number, vol: number, wave: OscillatorType = 'sine', at = 0) {
		this.#layer({ n: 'tone', wave, f: from, to, len, vol, at });
	}

	/** the gadgets' sounds (gadgets.ts), all synthesised */
	#gadget(k: GadgetSound) {
		switch (k) {
			case 'get':
				// a bright little power-up arpeggio
				[523, 659, 784, 1047].forEach((f, i) => this.#tone(f, f, 0.09, 0.12, 'square', i * 0.06));
				break;
			case 'use':
				this.#burst(900, 1.5, 0.16, 0.16, 'bandpass', 2600);
				this.#tone(300, 600, 0.12, 0.1, 'triangle');
				break;
			case 'whoosh':
				this.#burst(500, 1.2, 0.3, 0.22, 'bandpass', 3800);
				break;
			case 'catch':
				this.#tone(1400, 1800, 0.08, 0.14, 'triangle');
				this.#burst(3000, 3, 0.05, 0.12, 'highpass');
				break;
			case 'zap':
				// crackling electricity: buzzing saw + bright noise
				this.#tone(140, 90, 0.28, 0.2, 'sawtooth');
				this.#tone(1900, 600, 0.2, 0.08, 'square');
				this.#burst(4500, 0.7, 0.25, 0.3, 'highpass');
				break;
			case 'beat':
				// four-on-the-floor: a kick, a hi-hat, and a little bass note that walks
				if (!this.#ok('beat', 0.3)) return;
				this.#tone(150, 45, 0.18, 0.5);
				this.#burst(8000, 1, 0.04, 0.12, 'highpass');
				this.#tone([110, 110, 165, 147][Math.floor(Math.random() * 4)], 100, 0.2, 0.1, 'square', 0.21);
				break;
			case 'squawk':
				if (!this.#ok('squawk', 0.25)) return;
				this.#tone(900, 1500, 0.08, 0.16, 'sawtooth');
				this.#tone(1500, 700, 0.14, 0.14, 'sawtooth', 0.08);
				break;
			case 'bawk':
				this.#tone(1200, 400, 0.4, 0.2, 'sawtooth');
				break;
			case 'boing':
				if (!this.#ok('boing', 0.08)) return;
				this.#tone(180, 520, 0.16, 0.2, 'sine');
				break;
			case 'suck':
				if (!this.#ok('suck', 0.3)) return;
				this.#tone(60, 220, 0.5, 0.3, 'sawtooth');
				this.#burst(300, 1, 0.5, 0.2, 'lowpass', 1400);
				break;
			case 'puff':
				this.#burst(900, 0.6, 0.6, 0.3, 'lowpass', 300);
				break;
			case 'thrust':
				this.#burst(260, 0.7, 0.14, 0.16, 'lowpass');
				this.#burst(1800, 0.8, 0.08, 0.05, 'bandpass');
				break;
		}
	}

	/** Madness Brawl (fight.ts): punches, blocks, whiffs, the bell and the K.O. — all synth */
	fight(k: 'hit' | 'heavy' | 'counter' | 'block' | 'whiff' | 'throw' | 'land' | 'bell' | 'endbell' | 'fight' | 'ko' | 'rage' | 'start') {
		if (this.muted || !this.#ctx || this.#ctx.state !== 'running') return;
		switch (k) {
			case 'hit':
				this.#burst(500 + Math.random() * 200, 1, 0.07, 0.42);
				this.#tone(170, 70, 0.09, 0.4);
				break;
			case 'heavy':
			case 'counter':
				this.#burst(320, 0.8, 0.14, 0.6, 'lowpass');
				this.#tone(120, 40, 0.2, 0.55);
				this.#burst(2600, 0.8, 0.05, 0.3, 'highpass');
				if (k === 'counter') this.#tone(1300, 1700, 0.12, 0.12, 'square', 0.02);
				break;
			case 'block':
				this.#burst(1800, 3, 0.06, 0.28);
				this.#tone(700, 500, 0.06, 0.12, 'square');
				break;
			case 'whiff':
				if (this.#ok('fwhiff', 0.08)) this.#burst(900, 1.4, 0.12, 0.12, 'bandpass', 2400);
				break;
			case 'throw':
				this.#burst(1100, 0.8, 0.15, 0.16, 'bandpass', 1600);
				break;
			case 'land':
				this.#tone(95, 35, 0.35, 0.55);
				this.#burst(260, 0.6, 0.25, 0.4, 'lowpass');
				break;
			case 'bell':
				// the round starts: one ring
				this.#bell(0);
				break;
			case 'endbell':
				// it's over: ding-ding-ding
				[0, 0.28, 0.56].forEach((at) => this.#bell(at, 0.9));
				break;
			case 'fight':
				this.#tone(220, 440, 0.25, 0.25, 'sawtooth');
				this.#tone(330, 660, 0.3, 0.18, 'square', 0.05);
				this.#burst(3000, 0.7, 0.3, 0.2, 'highpass');
				break;
			case 'ko':
				this.#tone(300, 60, 1.2, 0.35, 'sawtooth');
				this.#tone(150, 30, 1.4, 0.4);
				this.#burst(200, 0.5, 1, 0.5, 'lowpass');
				break;
			case 'rage':
				this.#tone(120, 520, 0.6, 0.3, 'sawtooth');
				this.#tone(180, 780, 0.6, 0.2, 'square', 0.05);
				break;
			case 'start':
				this.#tone(200, 900, 0.35, 0.2, 'sawtooth');
				this.#burst(2400, 0.7, 0.3, 0.25, 'highpass');
				break;
		}
	}

	/** Madness Brawl's crowd (2026-11-30, the user: "något dovt bakgrundsljud av människor och publik", "ringa klockan när
	 *  rundan börjar / tar slut och folk kan applådera"). A low murmur that runs under the fight: four seconds of noise
	 *  through three speech-like bands, each wobbling at its own talking pace, so it sounds like a hall of people rather
	 *  than hiss. `hype` 0 … 1 lifts it for a moment after a big hit; `null` (paused, muted, fight closed) fades it out. */
	#crowd: { src: AudioBufferSourceNode; gain: GainNode; lfos: OscillatorNode[] } | null = null;
	#crowdBuf: AudioBuffer | null = null;
	#clapBuf: AudioBuffer | null = null;
	crowd(hype: number | null) {
		const ctx = this.#ctx;
		if (!ctx) return;
		const now = ctx.currentTime;
		const on = hype !== null && !this.muted && ctx.state === 'running';
		if (!on) {
			const cr = this.#crowd;
			if (cr) {
				cr.gain.gain.setTargetAtTime(0, now, 0.15);
				cr.src.stop(now + 1);
				for (const o of cr.lfos) o.stop(now + 1);
				this.#crowd = null;
			}
			return;
		}
		let cr = this.#crowd;
		if (!cr) {
			if (!this.#crowdBuf) {
				const len = ctx.sampleRate * 4;
				const b = ctx.createBuffer(1, len, ctx.sampleRate);
				const d = b.getChannelData(0);
				// darker noise (a running average tilts it down), so the murmur is dull, not hissy
				let p = 0;
				for (let i = 0; i < len; i++) {
					p = p * 0.86 + (Math.random() * 2 - 1) * 0.5;
					d[i] = p;
				}
				this.#crowdBuf = b;
			}
			const src = ctx.createBufferSource();
			src.buffer = this.#crowdBuf;
			src.loop = true;
			const gain = ctx.createGain();
			gain.gain.value = 0;
			// toned down 2026-11-30 (the user: "lite för mycket … det går nästan i rundgång"): wide, soft bands (narrow
			// ones rang like feedback), no high band, a lowpass on top, a shallower wobble and a lower level
			const lp = ctx.createBiquadFilter();
			lp.type = 'lowpass';
			lp.frequency.value = 1100;
			lp.Q.value = 0.5;
			lp.connect(gain).connect(this.#out!);
			const lfos: OscillatorNode[] = [];
			// two "voice" bands; each one's level wobbles at a talking pace
			for (const [f, q, rate, v] of [
				[380, 0.7, 3.1, 0.6],
				[820, 0.9, 4.3, 0.3]
			] as const) {
				const bp = ctx.createBiquadFilter();
				bp.type = 'bandpass';
				bp.frequency.value = f;
				bp.Q.value = q;
				const g = ctx.createGain();
				g.gain.value = v;
				const lfo = ctx.createOscillator();
				lfo.frequency.value = rate * (0.85 + Math.random() * 0.3);
				const depth = ctx.createGain();
				depth.gain.value = v * 0.25;
				lfo.connect(depth).connect(g.gain);
				lfo.start();
				lfos.push(lfo);
				src.connect(bp).connect(g).connect(lp);
			}
			src.start();
			cr = this.#crowd = { src, gain, lfos };
		}
		// dull and low; a big moment lifts it
		cr.gain.gain.setTargetAtTime(0.045 + Math.min(1, Math.max(0, hype)) * 0.07, now, 0.4);
	}

	/** a boxing bell: a struck metal bell (partials that aren't a chord, so it rings like metal) with a sharp strike */
	#bell(at: number, vol = 1) {
		for (const [r, v, len] of [
			[1, 0.2, 1.6],
			[2.76, 0.09, 1.1],
			[5.4, 0.05, 0.7],
			[8.93, 0.025, 0.4]
		] as const)
			this.#tone(820 * r, 818 * r, len, v * vol, 'sine', at);
		this.#layer({ n: 'noise', type: 'highpass', f: 3500, q: 0.7, len: 0.04, vol: 0.25 * vol, at });
	}

	/** a crowd voice: many people in one swell. `ooh` = a falling "oooh" after a big hit; `cheer` = a roar */
	#roar(kind: 'ooh' | 'cheer', vol: number, len: number) {
		const ctx = this.#ctx!;
		const t = ctx.currentTime;
		const g = ctx.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(vol, t + (kind === 'ooh' ? 0.12 : 0.2));
		g.gain.exponentialRampToValueAtTime(0.0001, t + len);
		g.connect(this.#out!);
		// voices: detuned saws through vowel bands ("oh": low bands; a cheer: an open "ah" + noise)
		const bands = kind === 'ooh' ? [380, 780] : [700, 1150, 2400];
		const mix = ctx.createGain();
		for (const f of bands) {
			const bp = ctx.createBiquadFilter();
			bp.type = 'bandpass';
			bp.frequency.value = f;
			bp.Q.value = kind === 'ooh' ? 5 : 3;
			mix.connect(bp).connect(g);
		}
		const n = kind === 'ooh' ? 9 : 7;
		for (let i = 0; i < n; i++) {
			const o = ctx.createOscillator();
			o.type = 'sawtooth';
			const f0 = (kind === 'ooh' ? 150 : 210) * (0.8 + Math.random() * 0.55);
			o.frequency.setValueAtTime(f0 * (kind === 'ooh' ? 1.12 : 1), t);
			o.frequency.exponentialRampToValueAtTime(f0 * (kind === 'ooh' ? 0.82 : 1.06), t + len);
			const og = ctx.createGain();
			og.gain.value = 0.6 / n;
			o.connect(og).connect(mix);
			o.start(t + Math.random() * 0.06);
			o.stop(t + len + 0.1);
		}
		if (kind === 'cheer' && this.#noise) {
			const src = ctx.createBufferSource();
			src.buffer = this.#noise;
			src.loop = true;
			const bp = ctx.createBiquadFilter();
			bp.type = 'bandpass';
			bp.frequency.value = 1300;
			bp.Q.value = 0.8;
			const ng = ctx.createGain();
			ng.gain.value = 0.5;
			src.connect(bp).connect(ng).connect(g);
			src.start(t);
			src.stop(t + len + 0.1);
		}
	}

	/** applause: a few hundred separate claps, made once, played louder or softer */
	#applause(vol: number) {
		const ctx = this.#ctx!;
		if (!this.#clapBuf) {
			const sr = ctx.sampleRate;
			const len = Math.floor(sr * 3.6);
			const b = ctx.createBuffer(1, len, sr);
			const d = b.getChannelData(0);
			for (let c = 0; c < 420; c++) {
				// the claps thin out towards the end
				const at = Math.floor(Math.pow(Math.random(), 1.7) * (len - sr * 0.05));
				const cl = Math.floor(sr * (0.004 + Math.random() * 0.01));
				const amp = 0.25 + Math.random() * 0.35;
				let lp = 0;
				for (let i = 0; i < cl; i++) {
					lp = lp * 0.5 + (Math.random() * 2 - 1) * 0.5;
					d[at + i] += lp * amp * Math.exp((-6 * i) / cl);
				}
			}
			this.#clapBuf = b;
		}
		const src = ctx.createBufferSource();
		src.buffer = this.#clapBuf;
		const bp = ctx.createBiquadFilter();
		bp.type = 'bandpass';
		bp.frequency.value = 1600;
		bp.Q.value = 0.6;
		const g = ctx.createGain();
		g.gain.value = vol;
		src.connect(bp).connect(g).connect(this.#out!);
		src.start();
	}

	/** what the crowd does when something happens in a brawl */
	brawlCrowd(k: 'start' | 'ooh' | 'cheer' | 'ko' | 'time') {
		if (this.muted || !this.#ctx || this.#ctx.state !== 'running') return;
		switch (k) {
			case 'start':
				this.#roar('cheer', 0.16, 1.4);
				break;
			case 'ooh':
				if (this.#ok('crowd-ooh', 1.2)) this.#roar('ooh', 0.13, 0.9);
				break;
			case 'cheer':
				if (this.#ok('crowd-cheer', 1.8)) this.#roar('cheer', 0.12, 1.3);
				break;
			case 'ko':
				this.#roar('cheer', 0.28, 2.6);
				this.#applause(0.9);
				break;
			case 'time':
				this.#roar('cheer', 0.14, 1.6);
				this.#applause(0.7);
				break;
		}
	}

	/** the drift run's running sounds (2026-11-29, the user: "lägg till lite billjud också och lite sladdljud"): an
	 *  engine (two detuned saws + a rumble through a lowpass, revving through gears with the speed, higher while the
	 *  wheels spin in a slide) and a tyre squeal (looped noise through a narrow band, wobbling a little), both following
	 *  the car every frame. `null` (no drift run, paused, muted) fades them out and then stops them. */
	#car: { eng: OscillatorNode[]; lp: BiquadFilterNode; engGain: GainNode; skidBp: BiquadFilterNode; skidBp2: BiquadFilterNode; skidGain: GainNode; noise: AudioBufferSourceNode } | null = null;
	drift(d: { speed: number; skid: number; drifting: boolean; finished: boolean; skidOnly?: boolean } | null) {
		const ctx = this.#ctx;
		if (!ctx) return;
		const now = ctx.currentTime;
		const on = !!d && !this.muted && ctx.state === 'running';
		// the recorded engine + tyre loops (2026-12-01) once both have loaded; the synth car below until then
		const rec = on && this.#clips.has('drift-motor') && this.#clips.has('drift-sladd');
		if (on && !rec) this.preload(['drift-motor', 'drift-sladd']);
		// the car run's handbrake: only the recorded squeal (no engine, no synth stand-in)
		if (on && d!.skidOnly) {
			if (rec) {
				this.#loop('drift-motor', null);
				this.#loop('drift-sladd', { vol: 0.2 + 0.7 * d!.skid, rate: 0.95 + 0.15 * d!.skid });
			}
			return;
		}
		if (!rec) {
			this.#loop('drift-motor', null);
			this.#loop('drift-sladd', null);
		}
		if (!on || rec) {
			const car = this.#car;
			if (car) {
				car.engGain.gain.setTargetAtTime(0, now, 0.08);
				car.skidGain.gain.setTargetAtTime(0, now, 0.05);
				for (const o of car.eng) o.stop(now + 0.5);
				car.noise.stop(now + 0.5);
				this.#car = null;
			}
			if (!on) return;
		}
		if (rec) {
			// the speed runs the pitch (through four gears, higher while the wheels spin); the slide runs the squeal's level
			const dd = d!;
			const sp = Math.min(1, dd.speed / 300);
			const inGear = sp >= 0.98 ? 1 : (sp * 4) % 1;
			let rpm = 0.25 + 0.55 * inGear + Math.min(3, Math.floor(sp * 4)) * 0.05;
			if (dd.skid > 0.2) rpm = Math.min(1.1, rpm + 0.25 * dd.skid);
			if (dd.finished) rpm = 0.2 + sp * 0.3;
			this.#loop('drift-motor', { vol: dd.finished ? 0.55 : 0.7 + rpm * 0.3, rate: 0.7 + rpm * 0.8 });
			this.#loop('drift-sladd', { vol: dd.skid > 0.05 ? 0.2 + 0.8 * dd.skid : 0, rate: 0.92 + 0.16 * dd.skid });
			return;
		}
		let car = this.#car;
		if (!car) {
			const engGain = ctx.createGain();
			engGain.gain.value = 0;
			const lp = ctx.createBiquadFilter();
			lp.type = 'lowpass';
			lp.Q.value = 4;
			lp.frequency.value = 600;
			lp.connect(engGain).connect(this.#out!);
			const eng = [
				['sawtooth', 1, 0.5],
				['sawtooth', 1.007, 0.35],
				['square', 0.5, 0.4]
			].map(([w, mul, v]) => {
				const o = ctx.createOscillator();
				o.type = w as OscillatorType;
				o.frequency.value = 60 * (mul as number);
				const g = ctx.createGain();
				g.gain.value = v as number;
				o.connect(g).connect(lp);
				o.start();
				return o;
			});
			const skidGain = ctx.createGain();
			skidGain.gain.value = 0;
			const noise = ctx.createBufferSource();
			noise.buffer = this.#noise;
			noise.loop = true;
			const skidBp = ctx.createBiquadFilter();
			skidBp.type = 'bandpass';
			skidBp.Q.value = 9;
			skidBp.frequency.value = 1800;
			const skidBp2 = ctx.createBiquadFilter();
			skidBp2.type = 'bandpass';
			skidBp2.Q.value = 2;
			skidBp2.frequency.value = 900;
			noise.connect(skidBp).connect(skidGain);
			noise.connect(skidBp2).connect(skidGain);
			skidGain.connect(this.#out!);
			noise.start();
			car = this.#car = { eng, lp, engGain, skidBp, skidBp2, skidGain, noise };
		}
		const d2 = d!;
		// the engine: revs climb through a gear and drop at the change; a slide spins the wheels (higher revs)
		const sp = Math.min(1, d2.speed / 300);
		const gears = 4;
		const inGear = sp >= 0.98 ? 1 : (sp * gears) % 1;
		const gear = Math.min(gears - 1, Math.floor(sp * gears));
		let rpm = 0.25 + 0.55 * inGear + gear * 0.05;
		if (d2.skid > 0.2) rpm = Math.min(1.1, rpm + 0.25 * d2.skid);
		if (d2.finished) rpm = 0.2 + sp * 0.3;
		const base = 45 + rpm * 120;
		car.eng[0].frequency.setTargetAtTime(base, now, 0.06);
		car.eng[1].frequency.setTargetAtTime(base * 1.007, now, 0.06);
		car.eng[2].frequency.setTargetAtTime(base * 0.5, now, 0.06);
		car.lp.frequency.setTargetAtTime(300 + rpm * 1500, now, 0.08);
		car.engGain.gain.setTargetAtTime(d2.finished ? 0.07 : 0.1 + rpm * 0.06, now, 0.1);
		// the squeal: louder and a little higher the harder it slides, wobbling so it doesn't sound like a whistle
		const wob = Math.sin(now * 23) * 60 + Math.sin(now * 7.3) * 90;
		car.skidBp.frequency.setTargetAtTime(1500 + d2.skid * 700 + wob, now, 0.03);
		car.skidGain.gain.setTargetAtTime(d2.skid > 0.05 ? 0.12 + 0.5 * d2.skid : 0, now, d2.skid > 0.05 ? 0.04 : 0.09);
	}

	play(e: GameEvent) {
		if (this.muted || !this.#ctx || this.#ctx.state !== 'running') return;
		// a named recorded clip straight from the game (its `or` = the synth sound to use while the clip isn't loaded)
		if (e.t === 'sfx') {
			if (!this.clip(e.k, !e.or) && e.or) this.play(e.or);
			return;
		}
		// a special's title card: fetch that game's sounds now, its first one is a second or two away
		if (e.t === 'special') {
			const groups = SPECIAL_GROUPS[e.k];
			if (groups) this.preloadGroups(...groups);
		}
		// the recorded sound for this event, if it has loaded; otherwise the synth sound below (and fetch it for next time)
		const rec = clipsFor(e);
		if (rec) {
			if (rec.every((n) => this.#clips.has(n))) {
				for (const n of rec) this.#start(n);
				return;
			}
			this.preload(rec);
		}
		switch (e.t) {
			case 'shot': {
				if (!this.#ok(`shot${e.kind}${e.mine}`, e.mine ? GAP[e.kind] : GAP[e.kind] * 2)) return;
				const pitch = 0.94 + Math.random() * 0.12; // no two shots exactly alike
				const r = REC[e.kind], buf = this.#rec.get(e.kind);
				if (r && buf) {
					this.#sample(buf, r.vol * (e.mine ? 1 : 0.4), r.rate * pitch, !e.mine);
					for (const i of r.keep) {
						const l = GUN[e.kind][i];
						this.#layer(l.n === 'tone' ? { ...l, f: l.f * pitch, to: l.to * pitch } : { ...l, f: l.f * pitch }, e.mine ? 1 : 0.4, !e.mine);
					}
					break;
				}
				for (const l of GUN[e.kind]) {
					const v: Layer = l.n === 'tone' ? { ...l, f: l.f * pitch, to: l.to * pitch } : { ...l, f: l.f * pitch };
					this.#layer(v, e.mine ? 1 : 0.4, !e.mine);
				}
				break;
			}
			case 'hit':
				// the hitmarker (2026-11-24): the user's hitmarker.mp3 (synth tick until it has loaded)
				if (e.mine && this.#ok('hit', 0.035)) this.#hitmark(e.head ? 1.12 : 1);
				else if (!e.mine && this.#ok('hitE', 0.06)) this.#tone(1200, 1000, 0.04, 0.05, 'square');
				break;
			case 'kill':
				this.#hitmark(1, 1.4);
				// the enemy's "oof" (the user's file); the old low thump until it has loaded
				if (this.#oofBuf) {
					if (this.#ok('oof', 0.12)) this.#sample(this.#oofBuf, 0.75, 0.95 + Math.random() * 0.1, false);
				} else this.#tone(380, 150, 0.12, 0.22, 'triangle', 0.005);
				break;
			case 'hurt':
				if (this.#ok('hurt', 0.12)) this.#tone(220, 90, 0.18, 0.25, 'sawtooth');
				break;
			case 'boom':
				this.#burst(180, 0.4, 0.8, 0.7, 'lowpass');
				this.#tone(90, 28, 0.8, 0.6);
				this.#burst(2000, 0.5, 0.12, 0.3, 'highpass');
				break;
			case 'punch':
				this.#burst(400, 1, 0.08, 0.4);
				this.#tone(140, 60, 0.1, 0.4);
				break;
			case 'wind':
				// pulling back to throw: a soft cloth swish going up
				this.#burst(500, 1, 0.16, 0.06, 'bandpass', 1400);
				break;
			case 'throw':
				this.#burst(700, 2, 0.18, 0.14, 'bandpass', 3000);
				break;
			case 'pickup':
				this.#burst(3000, 1, 0.03, 0.12, 'highpass');
				this.#tone(e.id ? 500 : 700, e.id ? 900 : 1300, 0.09, 0.15, 'triangle', 0.02);
				break;
			case 'cash':
				// a little cha-ching: two bright pings
				this.#tone(1800, 1800, 0.05, 0.1, 'triangle');
				this.#tone(2700, 2700, 0.12, 0.09, 'triangle', 0.05);
				break;
			case 'melee':
				// the melee weapons (melee.ts)
				switch (e.k) {
					case 'swing':
						this.#burst(700, 1.4, 0.14, 0.16, 'bandpass', 2200);
						break;
					case 'heavy':
						this.#burst(300, 1, 0.3, 0.25, 'lowpass', 900);
						this.#tone(110, 60, 0.25, 0.3);
						break;
					case 'slam':
						this.#tone(90, 30, 0.6, 0.6);
						this.#burst(250, 0.8, 0.5, 0.45, 'lowpass', 120);
						break;
					case 'saw':
						this.#tone(95, 105, 0.14, 0.16, 'sawtooth');
						this.#burst(1800, 2, 0.12, 0.08, 'bandpass');
						break;
					case 'sawhit':
						this.#tone(130, 115, 0.14, 0.2, 'sawtooth');
						this.#burst(900, 1.2, 0.13, 0.2, 'bandpass', 600);
						break;
					case 'deflect':
						this.#tone(2600, 2400, 0.25, 0.14, 'triangle');
						this.#tone(3900, 3700, 0.2, 0.07, 'sine', 0.01);
						this.#burst(5000, 3, 0.04, 0.12, 'highpass');
						break;
					case 'clang':
						this.#tone(1300, 1200, 0.3, 0.16, 'triangle');
						this.#tone(1900, 1800, 0.25, 0.08, 'sine');
						break;
					case 'bonk':
						this.#tone(520, 380, 0.35, 0.3, 'triangle');
						this.#tone(780, 560, 0.3, 0.12, 'sine');
						break;
					case 'whip':
						this.#burst(3000, 1, 0.1, 0.12, 'bandpass', 6000);
						this.#burst(4500, 0.6, 0.05, 0.4, 'highpass');
						break;
					case 'yoink':
						this.#tone(400, 1200, 0.15, 0.12, 'triangle');
						break;
					case 'homerun':
						this.#burst(1200, 2, 0.05, 0.5, 'bandpass');
						this.#tone(900, 700, 0.12, 0.2, 'triangle');
						break;
					case 'stab':
						this.#burst(1600, 1.6, 0.12, 0.2, 'bandpass', 900);
						this.#tone(220, 140, 0.1, 0.15, 'triangle');
						break;
					case 'reap':
						this.#burst(800, 1, 0.4, 0.2, 'bandpass', 3000);
						this.#tone(330, 165, 0.5, 0.12, 'sine', 0.05);
						break;
					case 'jab':
						this.#tone(180, 90, 0.08, 0.3);
						this.#burst(700, 1, 0.05, 0.2, 'lowpass');
						break;
					case 'upper':
						this.#tone(140, 60, 0.2, 0.45);
						this.#burst(500, 1, 0.15, 0.3, 'lowpass');
						this.#tone(600, 1400, 0.25, 0.08, 'triangle', 0.05);
						break;
					case 'puff':
						this.#tone(160, 90, 0.12, 0.25);
						this.#burst(600, 0.6, 0.6, 0.18, 'lowpass', 300);
						break;
					case 'plunge':
						this.#tone(300, 120, 0.12, 0.3, 'sine');
						this.#burst(400, 2, 0.1, 0.2, 'bandpass');
						break;
					case 'pop':
						this.#tone(200, 900, 0.08, 0.25, 'sine');
						break;
				}
				break;
			case 'perk':
				// the secret gun effects (perks.ts)
				switch (e.fx) {
					case 'five':
						this.#tone(900, 1400, 0.1, 0.12, 'square');
						break;
					case 'bounce':
						// a ricochet whine
						this.#tone(3200, 1400, 0.16, 0.08, 'triangle');
						this.#burst(5000, 3, 0.05, 0.1, 'highpass');
						break;
					case 'zap':
						this.#burst(3000, 0.6, 0.35, 0.5, 'highpass');
						this.#tone(1200, 90, 0.3, 0.3, 'sawtooth');
						this.#tone(70, 40, 0.5, 0.5, 'sine', 0.04);
						break;
					case 'ignite':
						this.#burst(900, 0.8, 0.4, 0.25, 'lowpass', 2200);
						break;
					case 'gold':
						this.#tone(1500, 1500, 0.08, 0.12, 'triangle');
						this.#tone(2250, 2250, 0.18, 0.1, 'triangle', 0.06);
						this.#tone(3000, 3000, 0.3, 0.08, 'triangle', 0.12);
						break;
					case 'burger':
						// a squishy boing
						this.#tone(180, 520, 0.18, 0.25, 'triangle');
						this.#tone(520, 260, 0.2, 0.15, 'sine', 0.1);
						break;
					case 'cannon':
						this.#tone(120, 50, 0.35, 0.5);
						this.#burst(400, 1, 0.2, 0.3, 'lowpass');
						break;
					case 'firework':
						this.#burst(1500, 0.7, 0.25, 0.35, 'bandpass', 4000);
						for (let i = 0; i < 4; i++) this.#tone(2400 + i * 500, 2400 + i * 500, 0.06, 0.06, 'triangle', 0.08 + i * 0.07);
						break;
					case 'dice':
						for (let i = 0; i < 3; i++) this.#burst(2600, 4, 0.03, 0.15, 'bandpass', 2600 + i * 400);
						this.#tone(700, 1200, 0.12, 0.1, 'triangle', 0.15);
						break;
				}
				break;
			case 'empty':
				this.#tone(1600, 1600, 0.03, 0.12, 'square');
				break;
			case 'jump':
				if (e.n <= 1) this.#burst(500, 1.2, 0.12, 0.08, 'bandpass', 1400);
				else {
					// the double / triple jump: a whoosh and a rising ping
					this.#burst(800, 1.4, 0.2, 0.12, 'bandpass', 3200);
					this.#tone(500 + e.n * 120, 1100 + e.n * 200, 0.12, 0.07, 'triangle');
				}
				break;
			case 'wall':
				this.#burst(2500, 1, 0.04, 0.16, 'highpass');
				this.#burst(700, 1.2, 0.15, 0.1, 'bandpass', 2400);
				break;
			case 'land':
				this.#tone(e.hard ? 110 : 150, 45, e.hard ? 0.18 : 0.1, e.hard ? 0.35 : 0.18);
				this.#burst(500, 0.6, 0.08, e.hard ? 0.2 : 0.1, 'lowpass');
				break;
			case 'step':
				// a small, deep thump (the user: "en liten djupare tumf"): a short falling low tone + a dull muffled scuff
				if (this.#ok('step', 0.12)) {
					const f = 88 + Math.random() * 18;
					this.#tone(f, 48, 0.07, 0.14);
					this.#burst(260, 0.7, 0.045, 0.05, 'lowpass');
				}
				break;
			case 'dash':
				this.#burst(600, 1.6, 0.2, 0.22, 'bandpass', 4000);
				this.#tone(300, 900, 0.1, 0.06, 'sawtooth');
				break;
			case 'slide':
				// a gritty scrape along the floor
				this.#burst(900, 0.5, 0.5, 0.16, 'bandpass', 1800);
				break;
			case 'dive':
				// a slowed-down whoosh
				this.#burst(400, 1.2, 0.5, 0.2, 'bandpass', 1400);
				this.#tone(220, 90, 0.45, 0.08, 'triangle');
				break;
			case 'tackle':
				// a body slam: a deep thud and a crack
				this.#tone(110, 38, 0.4, 0.6);
				this.#burst(300, 0.6, 0.25, 0.5, 'lowpass');
				this.#burst(2200, 0.8, 0.06, 0.25, 'highpass');
				break;
			case 'grab':
				// grabbing a body: a cloth rustle and a soft thump
				this.#burst(1100, 0.8, 0.12, 0.14, 'bandpass', 1600);
				this.#tone(130, 70, 0.12, 0.2);
				break;
			case 'shield':
				// a bullet stopped by the body in your hand: a dull slap
				if (this.#ok('shield', 0.05)) this.#burst(500, 1, 0.07, 0.25, 'lowpass');
				break;
			case 'madness':
				// the Madness bar is full: a rising distorted howl + a crash
				this.#tone(140, 560, 0.7, 0.22, 'sawtooth');
				this.#tone(210, 840, 0.7, 0.16, 'square', 0.05);
				this.#burst(3000, 0.7, 0.4, 0.25, 'highpass');
				break;
			case 'special':
				// the arcade specials: a rising siren
				if (e.k === 'heli' || e.k === 'duel' || e.k === 'trip' || e.k === 'hack') {
					this.#tone(300, 900, 0.5, 0.18, 'sawtooth');
					break;
				}
				// Munchies: a big hungry stomach rumble
				if (e.k === 'munchies') {
					this.#tone(90, 60, 0.6, 0.22, 'sawtooth');
					this.#tone(70, 110, 0.5, 0.16, 'triangle', 0.35);
					break;
				}
				// the Showdown: a church bell and a low twang
				if (e.k === 'showdown') {
					[0, 0.5].forEach((at) => {
						this.#tone(520, 515, 1.4, 0.2, 'sine', at);
						this.#tone(1040, 1030, 0.9, 0.08, 'sine', at);
					});
					this.#tone(110, 90, 0.8, 0.14, 'triangle', 0.1);
					break;
				}
				if (e.k === 'breach') break; // the breach has its own sounds ('breach' charge)
				if (e.k === 'squad' || e.k === 'slot' || e.k === 'roll') {
					// a short fanfare for the title card
					[523, 659, 784].forEach((f, i) => this.#tone(f, f, 0.12, 0.16, 'square', i * 0.09));
					break;
				}
				if (e.k === 'smoke') {
					// a lighter flick and a long exhale
					this.#burst(3000, 0.8, 0.08, 0.2, 'highpass');
					this.#burst(700, 0.5, 1.1, 0.16, 'bandpass', 300);
					break;
				}
				// a car horn: two honks
				this.#tone(392, 392, 0.18, 0.18, 'square');
				this.#tone(392, 392, 0.3, 0.18, 'square', 0.24);
				this.#tone(494, 494, 0.3, 0.12, 'square', 0.24);
				break;
			case 'breach':
				if (e.e === 'charge') {
					// the charge beeps three times, faster
					[0, 0.5, 0.85, 1.1, 1.3].forEach((at) => this.#tone(1400, 1400, 0.07, 0.14, 'square', at));
				} else if (e.e === 'boom') {
					this.#burst(140, 0.4, 1.1, 0.95, 'lowpass');
					this.#burst(2200, 0.5, 0.5, 0.4, 'highpass');
					this.#tone(90, 25, 0.9, 0.5);
				} else if (e.e === 'shot') {
					if (this.#ok('bshot', 0.05)) {
						this.#burst(1800, 0.6, 0.09, 0.32, 'bandpass', 500);
						this.#tone(160, 60, 0.08, 0.25, 'square');
					}
				} else if (e.e === 'kill' || e.e === 'head') {
					this.#tone(e.e === 'head' ? 1300 : 900, e.e === 'head' ? 1300 : 900, 0.06, 0.16, 'square');
					this.#burst(400, 0.6, 0.18, 0.2, 'lowpass');
				} else if (e.e === 'hurt') {
					this.#burst(300, 0.5, 0.2, 0.4, 'lowpass');
					this.#tone(220, 120, 0.15, 0.2, 'sawtooth');
				} else if (e.e === 'clear') {
					[523, 659, 784, 1047].forEach((f, i) => this.#tone(f, f, 0.12, 0.18, 'square', i * 0.1));
				} else if (e.e === 'fail' || e.e === 'hostage') {
					this.#tone(392, 196, 0.6, 0.22, 'sawtooth');
				} else if (e.e === 'back') this.#burst(900, 0.6, 0.35, 0.25, 'bandpass', 200);
				break;
			case 'loot':
				if (e.e === 'start') [660, 880].forEach((f, i) => this.#tone(f, f, 0.1, 0.16, 'square', i * 0.1));
				else if (e.e === 'cash' && this.#ok('lootc', 0.05)) this.#tone(1200, 1600, 0.07, 0.12, 'square');
				else if (e.e === 'gold') [1300, 1700, 2100].forEach((f, i) => this.#tone(f, f, 0.06, 0.13, 'square', i * 0.05));
				else if (e.e === 'alarm') {
					this.#tone(880, 660, 0.2, 0.22, 'sawtooth');
					this.#tone(880, 660, 0.2, 0.22, 'sawtooth', 0.22);
				} else if (e.e === 'win') [523, 659, 784, 1047].forEach((f, i) => this.#tone(f, f, 0.14, 0.2, 'square', i * 0.14));
				else if (e.e === 'bust') {
					for (let i = 0; i < 4; i++) this.#tone(960, 640, 0.25, 0.2, 'sawtooth', i * 0.27);
				}
				break;
			case 'smoke':
				if (e.e === 'start') [392, 494, 587].forEach((f, i) => this.#tone(f, f, 0.18, 0.12, 'triangle', i * 0.16));
				else if (e.e === 'inhale') this.#burst(1400, 0.6, 0.9, 0.08, 'bandpass', 2600);
				else if (e.e === 'puff' || e.e === 'big') {
					this.#burst(600, 0.5, e.e === 'big' ? 1.3 : 0.8, e.e === 'big' ? 0.24 : 0.15, 'bandpass', 200);
					if (e.e === 'big') [523, 659, 784].forEach((f, i) => this.#tone(f, f, 0.1, 0.13, 'square', 0.3 + i * 0.08));
				} else if (e.e === 'cough') {
					for (let i = 0; i < 3; i++) this.#burst(500, 0.7, 0.14, 0.32, 'bandpass', 200 + i * 40);
				} else if (e.e === 'win') [523, 659, 784, 1047].forEach((f, i) => this.#tone(f, f, 0.14, 0.2, 'square', i * 0.14));
				else this.#tone(392, 196, 0.6, 0.2, 'sawtooth');
				break;
			case 'squad':
				if (e.e === 'drop') {
					// a plane passing over, then chutes popping
					this.#burst(300, 0.5, 1.4, 0.2, 'lowpass', 120);
					[0.6, 0.75, 0.9].forEach((at) => this.#tone(900, 300, 0.12, 0.1, 'triangle', at));
				} else if (e.e === 'shot') {
					if (this.#ok('mate', 0.07)) this.#burst(1500, 0.6, 0.07, 0.14, 'bandpass', 500);
				} else this.#tone(660, 990, 0.25, 0.14, 'triangle');
				break;
			case 'arc':
				if (e.e === 'shot') {
					if (this.#ok('arcshot', 0.05)) this.#burst(1800, 0.7, 0.06, e.k === 'duel' ? 0.6 : 0.3, 'bandpass');
				} else if (e.e === 'hit') {
					this.#tone(e.k === 'duel' ? 160 : 900, e.k === 'duel' ? 60 : 1300, 0.12, 0.3, e.k === 'duel' ? 'sawtooth' : 'square');
					if (e.k === 'duel') this.#burst(2400, 0.6, 0.25, 0.5, 'highpass');
				} else if (e.e === 'good') this.#tone(e.k === 'hack' ? 1200 : 700, e.k === 'hack' ? 1200 : 1050, 0.08, 0.18, 'square');
				else if (e.e === 'bad') this.#tone(220, 90, 0.3, 0.3, 'sawtooth');
				else if (e.e === 'flap') this.#tone(300, 520, 0.12, 0.12, 'sine');
				else if (e.e === 'draw') {
					this.#tone(1500, 1500, 0.05, 0.3, 'square');
					this.#tone(1500, 1500, 0.05, 0.3, 'square', 0.08);
				} else if (e.e === 'win') {
					this.#tone(523, 523, 0.12, 0.2, 'square');
					this.#tone(784, 784, 0.12, 0.2, 'square', 0.12);
					this.#tone(1047, 1047, 0.35, 0.22, 'square', 0.24);
				} else if (e.e === 'lose') this.#tone(330, 110, 0.6, 0.25, 'sawtooth');
				break;
			case 'mini': {
				const k = e.e;
				if (k === 'start') [440, 554, 659].forEach((f, i) => this.#tone(f, f, 0.1, 0.14, 'square', i * 0.08));
				else if (k === 'good' || k === 'grind' || k === 'stop' || k === 'stage') {
					if (this.#ok('mini-' + k, 0.04)) this.#tone(k === 'stage' ? 880 : k === 'stop' ? 520 : 1100, k === 'grind' ? 700 : k === 'stage' ? 1320 : 1100, 0.07, 0.13, 'square');
				} else if (k === 'serve') [784, 1047].forEach((f, i) => this.#tone(f, f, 0.08, 0.14, 'square', i * 0.07));
				else if (k === 'wrong' || k === 'bad' || k === 'spill') this.#tone(220, 140, 0.18, 0.18, 'sawtooth');
				else if (k === 'honk') {
					this.#tone(392, 392, 0.14, 0.14, 'square');
					this.#tone(392, 392, 0.14, 0.14, 'square', 0.2);
				} else if (k === 'pull') this.#burst(800, 0.6, 0.3, 0.2, 'bandpass', 200);
				else if (k === 'jackpot') for (let i = 0; i < 8; i++) this.#tone(784 + (i % 4) * 131, 784 + (i % 4) * 131, 0.08, 0.15, 'square', i * 0.08);
				else if (k === 'win') [523, 659, 784, 1047].forEach((f, i) => this.#tone(f, f, 0.14, 0.2, 'square', i * 0.14));
				else if (k === 'lose') this.#tone(392, 196, 0.6, 0.2, 'sawtooth');
				break;
			}
			case 'portal':
				if (e.soft) {
					if (this.#ok('portals', 0.4)) this.#burst(1200, 0.7, 0.3, 0.08, 'bandpass', 500);
				} else {
					this.#tone(300, 1200, 0.35, 0.16, 'sine');
					this.#burst(2400, 0.6, 0.35, 0.15, 'bandpass', 600);
				}
				break;
			case 'car':
				if (e.e === 'start') {
					// the engine revs up
					this.#tone(60, 220, 0.9, 0.22, 'sawtooth');
					this.#tone(90, 330, 0.9, 0.1, 'square', 0.05);
				} else if (e.e === 'crash') {
					this.#burst(180, 0.4, 1, 0.8, 'lowpass');
					this.#burst(2600, 0.6, 0.5, 0.35, 'highpass');
					this.#tone(120, 30, 0.7, 0.4, 'sawtooth');
				} else if (e.e === 'win') {
					this.#tone(523, 523, 0.14, 0.2, 'square');
					this.#tone(659, 659, 0.14, 0.2, 'square', 0.14);
					this.#tone(784, 784, 0.14, 0.2, 'square', 0.28);
					this.#tone(1047, 1047, 0.4, 0.22, 'square', 0.42);
				} else if (this.#ok('carpass', 0.15)) this.#burst(900, 0.7, 0.22, 0.18, 'bandpass', 300);
				break;
			case 'winded':
				// out of breath: a short low puff
				this.#burst(700, 0.8, 0.3, 0.1, 'bandpass', 400);
				break;
			case 'gadget':
				this.#gadget(e.k);
				break;
			case 'slam':
				this.#burst(160, 0.5, e.big ? 0.8 : 0.5, e.big ? 0.75 : 0.55, 'lowpass');
				this.#tone(80, 28, e.big ? 0.8 : 0.5, 0.55);
				if (e.big) this.#burst(1500, 0.6, 0.3, 0.2, 'highpass');
				break;
			case 'wave':
				this.#tone(300, 600, 0.3, 0.2, 'sawtooth');
				break;
			case 'clear':
				this.#tone(500, 1000, 0.25, 0.18, 'triangle');
				this.#tone(750, 1500, 0.3, 0.18, 'triangle', 0.14);
				break;
			case 'dead':
				if (this.#wastedBuf) this.#sample(this.#wastedBuf, 0.9, 1, false);
				else this.#tone(400, 50, 1.1, 0.35, 'sawtooth');
				break;
			case 'door':
				this.#burst(300, 0.6, 0.5, 0.25);
				this.#tone(120, 70, 0.5, 0.25, 'sawtooth');
				break;
			case 'key':
			case 'checkpoint':
				this.#tone(800, 1200, 0.1, 0.15, 'triangle');
				this.#tone(1200, 1800, 0.14, 0.15, 'triangle', 0.09);
				break;
			case 'switch':
				this.#tone(1400, 900, 0.05, 0.15, 'square');
				break;
			case 'respawn':
				this.#tone(300, 900, 0.35, 0.15, 'triangle');
				break;
			case 'complete':
				[523, 659, 784, 1046].forEach((n, i) => this.#tone(n, n, 0.22, 0.18, 'triangle', i * 0.12));
				break;
		}
	}
}

/** the one sound player of the game: the page runs it, the HQ's rooms (Sim lab, Cave camp) play their clips through it */
export const madSound = new MayhemSound();
