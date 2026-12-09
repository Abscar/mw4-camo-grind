/**
 * The HQ's own sounds (Idébank "Ljud som livar upp HQ", ElevenLabs clips from 2026-12-05, wired in 2026-12-09):
 * a quiet bed per room (the user, 2026-12-09: much quieter, under the HQ music to come) (lab, War room radio, gym, Helipad wind), the money printer clacking (and rustling when it's full),
 * boots that sound different on metal grating and on concrete, the squad chatting by their bunks, the lift's motor.
 * Pure: MadnessHQ hands in what it sees each frame and plays the loops it gets back (sound.ts ambience).
 */
import type { ClipName, LoopWant } from './soundMap.ts';
import type { RoomId } from './hq.ts';

/** what MadnessHQ sees this frame */
export interface HqSoundState {
	room: RoomId;
	onRoof: boolean;
	/** the walker, in the room's art space */
	x: number;
	vx: number;
	onGround: boolean;
	climbing: boolean;
	/** on a lift / pole / slide right now */
	ride: 'lift' | 'pole' | 'slide' | null;
	/** false while a panel or menu covers the HQ: everything goes softer */
	active: boolean;
	/** the War room's TV static, 0–1 (MadnessHQ tvHiss) */
	tv: number;
	/** the money printer: its level (0 = not bought) and whether it's full */
	pressLv: number;
	pressFull: boolean;
	/** squad mates hanging out by the Workshop's bunks */
	mates: number;
}

/** a room's own bed, and how loud */
export const ROOM_BED: Partial<Record<RoomId, { clip: ClipName; vol: number }>> = {
	lab: { clip: 'hq-labb', vol: 0.14 },
	war: { clip: 'hq-krigsrum-radio', vol: 0.12 },
	gym: { clip: 'hq-gym', vol: 0.14 },
	heli: { clip: 'hq-helipad-vind', vol: 0.16 }
};

/** floors you hear as metal grating (the rest is concrete) */
export const METAL_ROOMS: ReadonlySet<RoomId> = new Set<RoomId>(['heli', 'workshop', 'armory', 'garage', 'pgarage']);

/** where the printer stands in the Workshop (art space x), heard within this far */
export const PRESS_X = 1535;
export const PRESS_HEAR = 700;
/** the walk speed the footstep loop was recorded at (4 steps in 2 s) */
export const STEP_V = 150;

const near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);

export function hqBeds(s: HqSoundState): Partial<Record<ClipName, LoopWant>> {
	const out: Partial<Record<ClipName, LoopWant>> = {};
	const soft = s.active ? 1 : 0.35;
	if (s.onRoof) {
		out['hq-helipad-vind'] = { vol: 0.18 * soft, rate: 1 };
		return out;
	}
	if (s.tv > 0) out['hq-tv-brus'] = { vol: s.tv, rate: 1 };
	const bed = ROOM_BED[s.room];
	if (bed) out[bed.clip] = { vol: bed.vol * soft, rate: 1 };
	if (s.room === 'workshop') {
		if (s.pressLv > 0 && !s.pressFull) {
			const k = near(s.x - PRESS_X, PRESS_HEAR);
			if (k > 0) out['hq-pengamaskin'] = { vol: (0.06 + 0.18 * k) * soft, rate: 1 };
		}
		if (s.mates > 0) out['squad-smaprat'] = { vol: Math.min(0.16, 0.07 + 0.03 * s.mates) * soft, rate: 1 };
	}
	if (s.ride === 'lift') out['hiss-motor'] = { vol: 0.35 * soft, rate: 1 };
	// boots: only walking on a floor, the loop's pace follows your speed
	const v = Math.abs(s.vx);
	if (s.active && s.onGround && !s.climbing && !s.ride && v > 40) {
		out[METAL_ROOMS.has(s.room) ? 'steg-metall' : 'steg-betong'] = { vol: 0.15, rate: Math.min(1.6, Math.max(0.7, v / STEP_V)) };
	}
	return out;
}
