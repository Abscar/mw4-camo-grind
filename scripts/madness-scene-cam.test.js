// The Studio's speed per block, freeze frames, the camera row and the phone call (scenes.ts, sceneEdit.ts, sceneCam.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { actorAt, actorMs, cleanScene, clipMs, innerMs, outerMs, sceneAt, sceneMs, spOf, TAIL_MS } from '#lib/mayhem/scenes.ts';
import { addEfx, addShot, blocksOut, dropActor, dropShot, phoneCall, setShot, splitAllAt, splitClip, withSpeed } from '#lib/mayhem/sceneEdit.ts';
import { camAt, FRAMES, lookAt, shotAt } from '#lib/mayhem/sceneCam.ts';
import { ROW } from '#lib/mayhem/takes.ts';
import { STARTER_MOVES } from '#lib/mayhem/moves.ts';

const row = (x, facing = 1) => ROW.map((k) => (k === 'x' ? x : k === 'facing' ? facing : k === 'ground' || k === 'scale' ? 1 : 0));
// 2 s walking right 0 → 300
const rows = [];
for (let i = 0; i <= 60; i++) rows.push(row(i * 5, 1));
const take = { id: 'tk-a', name: 'A', fps: 30, guns: [], rows };
const moves = new Map(STARTER_MOVES.map((m) => [m.id, m]));
const lib = { move: (id) => moves.get(id) ?? null, take: (id) => (id === 'tk-a' ? take : null) };
const scene = (clips, more = {}) => ({ id: 'sc-a', name: 'A', actors: [{ who: 'you', x: 0, face: 1, clips }], lines: [], when: { k: 'off' }, ...more });

test('a block played twice as fast takes half the time and gets to the same place', () => {
	const slow = scene([{ k: 'take', id: 'tk-a' }]);
	const fast = withSpeed(slow, 0, 0, 2);
	assert.equal(fast.actors[0].clips[0].sp, 2);
	assert.equal(Math.round(actorMs(fast.actors[0], lib)), 1000);
	for (const ms of [0, 250, 500, 999]) assert.ok(Math.abs(actorAt(fast.actors[0], ms, lib).x - actorAt(slow.actors[0], ms * 2, lib).x) < 0.01, `x at ${ms}`);
	assert.ok(Math.abs(actorAt(fast.actors[0], 5000, lib).x - 300) < 0.5);
	// slow motion: four times as long
	const sm = withSpeed(slow, 0, 0, 0.25);
	assert.equal(Math.round(actorMs(sm.actors[0], lib)), 8000);
	assert.ok(Math.abs(actorAt(sm.actors[0], 4000, lib).x - actorAt(slow.actors[0], 1000, lib).x) < 0.01);
	// back to normal = the field goes away
	assert.equal('sp' in withSpeed(fast, 0, 0, 1).actors[0].clips[0], false);
});
test('speed works on a ready move and a walk, not on a pause or a turn', () => {
	const m = { k: 'move', id: 'mv-pickup' };
	assert.ok(Math.abs(clipMs({ ...m, sp: 4 }, lib) * 4 - clipMs(m, lib)) < 1);
	assert.equal(clipMs({ k: 'walk', dx: 240, sp: 2 }, lib), 1000);
	const s = scene([{ k: 'wait', ms: 1000 }, { k: 'turn' }]);
	assert.equal(withSpeed(s, 0, 0, 4), s);
	assert.equal(withSpeed(s, 0, 1, 4), s);
});
test('a saved speed is held to 0.25 … 4 and left out at 1', () => {
	const c = cleanScene(scene([{ k: 'take', id: 'tk-a', sp: 99 }, { k: 'walk', dx: 50, sp: 0.01 }, { k: 'move', id: 'mv-look', sp: 1 }, { k: 'move', id: 'mv-look', sp: 'x' }]));
	assert.equal(c.actors[0].clips[0].sp, 4);
	assert.equal(c.actors[0].clips[1].sp, 0.25);
	assert.equal('sp' in c.actors[0].clips[2], false);
	assert.equal('sp' in c.actors[0].clips[3], false);
	assert.equal(spOf({ k: 'wait', ms: 5 }), 1);
});
test('a fast block cut in two still plays exactly as before', () => {
	const whole = withSpeed(scene([{ k: 'take', id: 'tk-a' }]), 0, 0, 2);
	const two = splitClip(whole, 0, 400, lib);
	assert.equal(two.actors[0].clips.length, 2);
	assert.ok(two.actors[0].clips.every((c) => c.sp === 2));
	for (let ms = 0; ms <= 1200; ms += 25) assert.ok(Math.abs(actorAt(whole.actors[0], ms, lib).x - actorAt(two.actors[0], ms, lib).x) < 0.01, `x at ${ms}`);
});
test('a freeze frame holds everyone still and makes the scene longer', () => {
	const s = addEfx(scene([{ k: 'take', id: 'tk-a' }]), { k: 'freeze', at: 500, ms: 1000, text: 'Abscar, 31' });
	assert.equal(Math.round(sceneMs(s, lib)), 3000 + TAIL_MS);
	const at500 = sceneAt(s, 500, lib).actors[0].x;
	assert.equal(sceneAt(s, 1200, lib).actors[0].x, at500);
	assert.equal(sceneAt(s, 1499, lib).actors[0].x, at500);
	assert.ok(Math.abs(sceneAt(s, 2500, lib).actors[0].x - actorAt(s.actors[0], 1500, lib).x) < 0.01);
	assert.equal(innerMs(s, 2000), 1000);
	assert.equal(outerMs(s, 1000), 2000);
	assert.equal(outerMs(s, 300), 300);
	// the block on the timeline is a second longer, a cut after the freeze lands where you see it
	assert.deepEqual(blocksOut(s, s.actors[0], lib), [{ at: 0, ms: 3000 }]);
	const cut = splitAllAt(s, 2000, lib);
	assert.equal(cut.actors[0].clips[0].to, 1000);
	// and it is kept when saved
	assert.deepEqual(cleanScene(JSON.parse(JSON.stringify(s))).efx, s.efx);
});
test('the camera: shots in time order, the one on now, cut / glide / slow', () => {
	let s = scene([{ k: 'wait', ms: 6000 }]);
	s = addShot(s, { at: 3000, ms: 1000, a: 0, f: 'face', ease: 'slow' });
	s = addShot(s, { at: 1000, ms: 1500, a: 0, f: 'close', ease: 'cut' });
	assert.deepEqual(s.cam.map((c) => c.at), [1000, 3000]);
	assert.equal(shotAt(s, 500), null);
	assert.equal(shotAt(s, 1200).f, 'close');
	assert.equal(shotAt(s, 2600), null);
	assert.equal(camAt(s, 1000).k, 1);
	assert.ok(Math.abs(camAt(s, 3500).k - 0.5) < 1e-9);
	const g = setShot(s, 0, { ease: 'glide' });
	assert.equal(g.i, 0);
	assert.ok(camAt(g.s, 1300).k > 0 && camAt(g.s, 1300).k < 1);
	assert.equal(camAt(g.s, 1700).k, 1);
	// moving a shot later keeps the row in order
	const moved = setShot(s, 0, { at: 5000 });
	assert.equal(moved.i, 1);
	assert.equal(dropShot(dropShot(s, 0), 0).cam, undefined);
	// the scene lasts at least as long as its camera row
	assert.ok(sceneMs(addShot(s, { at: 9000, ms: 1000, a: 0, f: 'body', ease: 'cut' }), lib) >= 10000);
});
test('a close-up shows him from the neck up, inside the wide view, and zooms in', () => {
	const s = addShot(scene([{ k: 'wait', ms: 3000 }]), { at: 0, ms: 3000, a: 0, f: 'close', ease: 'cut' });
	const wide = { x: -200, y: -160, w: 400, h: 200 };
	const at = [{ x: 30, y: 0 }];
	const v = lookAt(s, 100, at, wide).view;
	assert.equal(v.h, FRAMES.close.h);
	assert.ok(Math.abs(v.w / v.h - 2) < 1e-9, 'same shape as the screen');
	assert.ok(Math.abs(v.x + v.w / 2 - 30) < 1e-9, 'his middle');
	// his head (about 75 … 96 above the feet) is in, his knees (about 30) are not
	assert.ok(v.y < -90 && v.y + v.h > -60 && v.y + v.h < -30);
	// an actor at the edge: the view stays inside the wide picture
	const e = lookAt(s, 100, [{ x: 199, y: 0 }], wide).view;
	assert.ok(e.x + e.w <= wide.x + wide.w + 1e-9);
	// no camera row: the wide view as it is
	assert.deepEqual(lookAt(scene([]), 0, at, wide).view, wide);
});
test('shake and flash are on only in their time, a shake never leaves the picture', () => {
	let s = addEfx(scene([{ k: 'wait', ms: 3000 }]), { k: 'shake', at: 1000, ms: 500 });
	s = addEfx(s, { k: 'flash', at: 2000, ms: 300 });
	const wide = { x: -200, y: -160, w: 400, h: 200 };
	assert.deepEqual(lookAt(s, 900, [], wide).view, wide);
	const sh = lookAt(s, 1100, [], wide).view;
	assert.notDeepEqual(sh, wide);
	assert.ok(sh.x >= wide.x && sh.y >= wide.y && sh.x + sh.w <= wide.x + wide.w + 1e-9 && sh.y + sh.h <= wide.y + wide.h + 1e-9);
	assert.equal(lookAt(s, 1900, [], wide).flash, 0);
	assert.ok(lookAt(s, 2040, [], wide).flash > 0.5);
});
test('the phone call: he answers, holds it at his ear while he talks, the camera goes close on him', () => {
	const s = phoneCall(scene([{ k: 'wait', ms: 1000 }]), 0, 0, 'Hallå? Vem är det?', lib);
	const a = s.actors[0];
	assert.equal(a.clips.length, 2);
	assert.equal(a.clips[1].id, 'mv-phone');
	assert.ok(a.clips[1].hold >= 500);
	assert.equal(s.lines.length, 1);
	assert.equal(s.lines[0].text, 'Hallå? Vem är det?');
	assert.equal(s.cam.length, 1);
	assert.equal(s.cam[0].f, 'close');
	assert.equal(s.cam[0].at, 1000);
	// the phone stays at the ear through the hold (the last frame's hand, not back down)
	const end = clipMs({ k: 'move', id: 'mv-phone' }, lib);
	const p1 = actorAt(a, 1000 + end + 100, lib).pose, p2 = actorAt(a, 1000 + end + 1500, lib).pose;
	assert.deepEqual(p1.strike, p2.strike);
	// it survives saving, and taking him out takes his shot away
	assert.deepEqual(cleanScene(JSON.parse(JSON.stringify(s))).actors[0].clips, a.clips);
	const two = { ...s, actors: [...s.actors, { who: 'lars', x: 100, face: -1, clips: [] }], cam: [...s.cam, { at: 0, ms: 500, a: 1, f: 'body', ease: 'cut' }] };
	const one = dropActor(two, 1);
	assert.equal(one.actors.length, 1);
	assert.equal(one.cam.length, 1);
	assert.equal(one.cam[0].a, 0);
});
test('a saved camera row drops shots of someone who is not there, keeps the rest', () => {
	const s = cleanScene({ ...scene([]), cam: [{ at: 0, ms: 500, a: 0, f: 'zoom!', ease: 'nope' }, { at: 0, ms: 500, a: 5, f: 'face', ease: 'cut' }], efx: [{ k: 'boom', at: 1 }, { k: 'freeze', at: 10, ms: 1, text: 'x' }] });
	assert.equal(s.cam.length, 1);
	assert.equal(s.cam[0].f, 'body');
	assert.equal(s.cam[0].ease, 'cut');
	assert.deepEqual(s.efx, [{ k: 'freeze', at: 10, ms: 200, text: 'x' }]);
	assert.equal(s.more, undefined);
});
test('a freeze frame pushes the camera shots and effects after it along, and back when it goes', async () => {
	const { dropEfx, setEfx } = await import('#lib/mayhem/sceneEdit.ts');
	let s = addShot(scene([{ k: 'wait', ms: 4000 }]), { at: 2000, ms: 1000, a: 0, f: 'close', ease: 'cut' });
	s = addShot(s, { at: 200, ms: 300, a: 0, f: 'body', ease: 'cut' });
	s = addEfx(s, { k: 'flash', at: 2500, ms: 300 });
	s = addEfx(s, { k: 'freeze', at: 1000, ms: 1500, text: '' });
	assert.deepEqual(s.cam.map((c) => c.at), [200, 3500]);
	assert.deepEqual(s.efx.map((e) => `${e.k}@${e.at}`), ['freeze@1000', 'flash@4000']);
	const longer = setEfx(s, 0, { ms: 2000 }).s;
	assert.deepEqual(longer.cam.map((c) => c.at), [200, 4000]);
	assert.equal(longer.efx[1].at, 4500);
	const gone = dropEfx(longer, 0);
	assert.deepEqual(gone.cam.map((c) => c.at), [200, 2000]);
	assert.deepEqual(gone.efx, [{ k: 'flash', at: 2500, ms: 300 }]);
});
test('a close-up on a painting narrower than the screen never shows past its edge', () => {
	const s = addShot(scene([{ k: 'wait', ms: 3000 }]), { at: 0, ms: 3000, a: 0, f: 'close', ease: 'cut' });
	const wide = { x: -400, y: -200, w: 1000, h: 200 };
	const paint = { x: -100, y: -200, w: 400, h: 200 };
	const v = lookAt(s, 10, [{ x: -95, y: 0 }], wide, paint).view;
	assert.ok(v.x >= paint.x - 1e-9 && v.x + v.w <= paint.x + paint.w + 1e-9);
	// the wide view stays exactly as it was
	assert.deepEqual(lookAt(scene([]), 10, [], wide, paint).view, wide);
});
