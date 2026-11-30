/**
 * Operation Holk (holkQuest.ts) while you walk the HQ: which step you're on (saved per device), the cutscene, the
 * rolling taps and the finale's clock. MadnessHQ.svelte ticks it every frame and asks it first when you press use;
 * HolkQuest.svelte draws the cutscene, the list and the prompt; holkQuestArt.ts draws the props in the HQ.
 */
import { INTRO, nearStep, parseStep, QUEST_KEY, STEPS, type Step } from './holkQuest.ts';
import { drawQuestOver, drawQuestUnder } from './holkQuestArt.ts';
import type { Hq } from './hq.ts';
import { startRaid, startSiren } from '#lib/holkRaid.ts';

/** the finale: seconds after lighting when the sirens start, and when the game closes for the raid */
export const SIRENS_AT = 2.6;
export const RAID_AT = 5.2;

function load(): number {
	try {
		return parseStep(localStorage.getItem(QUEST_KEY));
	} catch {
		return 0;
	}
}
function save(n: number) {
	try {
		localStorage.setItem(QUEST_KEY, String(n));
	} catch {
		/* private mode: the quest just isn't remembered */
	}
}

export class HolkRun {
	step = $state(load());
	/** the cutscene line shown (null = no cutscene) */
	scene = $state<number | null>(null);
	/** standing at the step's spot */
	near = $state(false);
	/** presses so far on a step that takes several (rolling) */
	taps = $state(0);
	/** what was just said when a step got done */
	said = $state<{ n: number; who: string; line: string } | null>(null);
	/** seconds since the holk was lit (null = not yet); `phase` follows it for the page */
	lit: number | null = null;
	phase = $state<'none' | 'smoke' | 'sirens'>('none');
	#saidTimer = 0;
	#hq: Hq | null = null;
	#siren: (() => void) | null = null;

	get cur(): Step | null {
		return STEPS[this.step] ?? null;
	}
	/** the player can't move during the cutscene and the finale */
	get frozen() {
		return this.scene !== null || this.lit !== null;
	}

	tick(hq: Hq, dt: number) {
		this.#hq = hq;
		const s = this.cur;
		const n = !!s && this.lit === null && this.scene === null && nearStep(s, hq.p);
		if (n !== this.near) this.near = n;
		if (this.lit !== null) {
			this.lit += dt;
			if (this.lit >= SIRENS_AT && this.phase === 'smoke') {
				this.phase = 'sirens';
				this.#siren = startSiren();
			}
			if (this.lit >= RAID_AT) this.#raid();
		}
	}

	/** the game closes and the police storm the page itself */
	#raid() {
		this.lit = null;
		this.phase = 'none';
		void startRaid(this.#siren);
		this.#siren = null;
		window.dispatchEvent(new CustomEvent('mw4:madness-close'));
	}

	/** use pressed: true when the quest took it (the cutscene, or a step's spot) */
	use(): boolean {
		if (this.lit !== null) return true;
		if (this.scene !== null) {
			this.nextLine();
			return true;
		}
		const s = this.cur;
		// checked again here: the next step's spot is somewhere else, and a tap can come before the next frame
		if (!s || !this.#hq || !nearStep(s, this.#hq.p)) return false;
		if (++this.taps < s.taps) return true;
		this.taps = 0;
		this.near = false;
		if (s.id === 'bag') {
			this.scene = 0;
			return true;
		}
		if (s.id === 'light') {
			// back to the start for next time (the bag lies on the loft again), then the finale
			this.step = 0;
			save(0);
			this.lit = 0;
			this.phase = 'smoke';
			this.say(s);
			return true;
		}
		this.advance();
		this.say(s);
		return true;
	}

	nextLine() {
		if (this.scene === null) return;
		if (this.scene + 1 < INTRO.length) this.scene++;
		else this.endScene();
	}
	endScene() {
		this.scene = null;
		this.advance();
	}

	advance() {
		this.step = Math.min(STEPS.length - 1, this.step + 1);
		save(this.step);
	}

	say(s: Step) {
		this.said = { n: performance.now(), ...s.done };
		clearTimeout(this.#saidTimer);
		this.#saidTimer = window.setTimeout(() => (this.said = null), 3800);
	}

	under = (c: CanvasRenderingContext2D, t: number, hq: Hq) => {
		if (this.lit === null) drawQuestUnder(c, this.step, t, hq.p.x);
	};
	over = (c: CanvasRenderingContext2D, t: number, hq: Hq) => {
		drawQuestOver(c, this.lit === null ? this.step : -1, t, hq.p, this.lit);
	};

	/** the HQ closes: closing the game while the sirens wail doesn't get you away */
	stop() {
		clearTimeout(this.#saidTimer);
		if (this.lit !== null) this.#raid();
	}
}
