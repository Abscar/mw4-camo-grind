/**
 * The token backpack (tokens.ts) kept in storage on this device. Abscars Madness drops coins into it
 * (`drop`), BurgiCasino uses them (`use`) and every booked casino round asks `round` for its luck
 * (squad.svelte.ts recordGame).
 */
import { cleanTokens, luckRound, rollLuck, saveTokens, useLuck, EMPTY_TOKENS, type Tokens } from './tokens.ts';
import type { Difficulty } from './mayhem/rewards.ts';

const KEY = 'mw4-camo-grind:tokens';

function read(): Tokens {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return { ...EMPTY_TOKENS };
		return cleanTokens(JSON.parse(raw));
	} catch {
		// unreadable: keep a copy before starting over
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) localStorage.setItem(KEY + ':broken', raw);
		} catch {
			// storage blocked
		}
		return { ...EMPTY_TOKENS };
	}
}

class Backpack {
	state = $state<Tokens>({ ...EMPTY_TOKENS });

	constructor() {
		if (typeof window === 'undefined') return;
		this.state = read();
		window.addEventListener('storage', (e) => {
			if (e.key === KEY) this.state = read();
		});
	}

	#save(t: Tokens): void {
		this.state = t;
		try {
			localStorage.setItem(KEY, JSON.stringify(saveTokens(t)));
		} catch {
			// storage full or blocked: works for this visit
		}
	}

	get luck(): number {
		return this.state.luck;
	}

	get luckLeft(): number {
		return this.state.luckLeft;
	}

	/** A Madness level was cleared: maybe a Lucky Coin drops. True when one did. */
	drop(difficulty: Difficulty, all: boolean): boolean {
		const r = rollLuck(read(), difficulty, all, Math.random());
		if (r.dropped) this.#save(r.tokens);
		return r.dropped;
	}

	/** Use one Lucky Coin. False when there was none. */
	use(): boolean {
		const next = useLuck(read());
		if (!next) return false;
		this.#save(next);
		return true;
	}

	/** A casino round was booked: the extra burgers the luck adds (0 when no coin is on). */
	round(net: number): number {
		const now = read();
		if (now.luckLeft <= 0) return 0;
		const r = luckRound(now, net);
		this.#save(r.tokens);
		return r.extra;
	}
}

export const backpack = new Backpack();
