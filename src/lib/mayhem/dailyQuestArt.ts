/**
 * Daily squad quests (dailyQuests.ts): the mates who have a job for you today, drawn in the HQ. Nothing new is drawn
 * here: the squad's own painted figures (painter.ts, like the bunk mates), the bunk mates' name tag and the side
 * quest's bouncing gold arrow (holkQuestArt.ts) over the ones whose job is still open or waiting to be paid.
 * Drawn in art space with the HQ camera set (hqRender.ts `under`, once per room; the room's clip keeps each mate in his).
 */
import { LOOKS, paintFigure } from './painter.ts';
import { WF, WF_FONT, groundShadow } from './warfilm.ts';
import { arrow } from './holkQuestArt.ts';
import type { DailyQuest } from './dailyQuests.ts';

type Ctx = CanvasRenderingContext2D;

export function drawQuestMates(c: Ctx, list: readonly DailyQuest[], t: number, me: { x: number; y: number }) {
	list.forEach((m, i) => {
		const y = m.y;
		const sameFloor = Math.abs(me.y - y) < 40;
		const facing: 1 | -1 = sameFloor ? (me.x >= m.x ? 1 : -1) : Math.sin(t * 0.4 + i * 2) > 0 ? 1 : -1;
		groundShadow(c, m.x, y, 20, 0.5);
		paintFigure(c, LOOKS[m.who] ?? LOOKS.abscar, m.x, y, 0.92, { facing, aim: facing > 0 ? 0.9 + Math.sin(t + i) * 0.05 : Math.PI - 0.9, walk: 0, onGround: true, vx: 0, recoil: 0, gun: null, punch: 0, t: t + i * 2.3 }, 41 + i, null);
		// the name over the head (as the bunk mates have it)
		c.font = `700 8px ${WF_FONT}`;
		c.textAlign = 'center';
		c.fillStyle = 'rgba(6,8,8,0.6)';
		c.fillText(m.name.toUpperCase(), m.x + 0.5, y - 98.4);
		c.fillStyle = m.done && !m.got ? WF.scoreTop : WF.hudText;
		c.fillText(m.name.toUpperCase(), m.x, y - 99);
		c.textAlign = 'left';
		// the marker: open or ready to pay out (the paid ones just hang around)
		if (!m.got) arrow(c, m.x, y - 112, t + i);
	});
}
