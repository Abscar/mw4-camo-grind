// Test helper for the swing throw (engine.ts SWING): holds a key, drags the mouse from behind you over your head to the
// front like a real overhand throw, and lets go when the hand reaches `release` (radians past straight up, + = forward).
// Not a test file itself (no .test.js), shared by mayhem.test.js, madness-ragdoll.test.js, madness-melee.test.js, madness-swing.test.js.
const DT = 1 / 60;

/** angle measured forward from straight up, for a fighter facing `face` (0 = up, π/2 = straight ahead, -π/2 = behind) */
const fromUp = (a, face) => {
	// screen angles: up = -π/2; forward for face 1 = 0, for face -1 = π
	const x = Math.cos(a) * face, y = Math.sin(a);
	return Math.atan2(x, -y);
};

/**
 * @param g Mayhem
 * @param base an Input to copy (anything but aim / the key)
 * @param key 'pick' (E) | 'fire'
 * @param release where to let go, radians forward of straight up (0 = top = flat throw)
 * @param sweep how fast the mouse sweeps (rad/s)
 */
export function swingThrow(g, base, key = 'pick', release = 0.15, sweep = 16) {
	const p = g.player;
	const face = p.facing;
	const at = (t) => {
		// a point 200 px from the shoulder at angle t forward of straight up
		const sx = p.x, sy = p.y - 62 * p.scale;
		return { aimX: sx + Math.sin(t) * face * 200, aimY: sy - Math.cos(t) * 200 };
	};
	// press with the mouse ahead (so you keep facing that way), then pull it back behind you, low
	g.step(DT, { ...base, ...at(1.4), [key]: true });
	for (let t = 0; t < 0.45; t += DT) g.step(DT, { ...base, ...at(-2.3), [key]: true });
	// whip it over the top to the front, let go at `release`
	let cur = -2.3;
	for (let i = 0; i < 120 && g.windup >= 0; i++) {
		cur = Math.min(Math.PI / 2, cur + sweep * DT);
		const inp = { ...base, ...at(cur), [key]: true };
		if (fromUp(g.swingA, face) >= release && g.swingW !== 0) {
			g.step(DT, { ...base, ...at(cur) });
			return;
		}
		g.step(DT, inp);
	}
	g.step(DT, { ...base, ...at(cur) });
}

/** hold the key without moving the mouse at all, then let go */
export function stillThrow(g, base, key = 'pick', secs = 0.6) {
	for (let t = 0; t < secs; t += DT) g.step(DT, { ...base, [key]: true });
	g.step(DT, base);
}
