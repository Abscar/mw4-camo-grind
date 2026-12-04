/**
 * The DMZ helper chat on /dmz (2026-12-04): what is saved on this device and how answers come back.
 * Saved under DMZ_AI_KEY as { v: 1, msgs: [{ role, content }] } (unknown fields kept). The questions go to the
 * sync Worker (POST /v1/dmz/ask), which only answers with the DMZ app's secret key (dmzGate.ts).
 */

export const DMZ_AI_KEY = 'mw4-camo-grind:dmz-ai';
/** chat lines kept on the device */
export const MSG_MAX = 30;
const MSG_CHARS = 4000;

export type Role = 'user' | 'assistant';
export interface Msg {
	role: Role;
	content: string;
}
export interface AiState {
	v: 1;
	msgs: Msg[];
	more?: Record<string, unknown>;
}

export const emptyAi = (): AiState => ({ v: 1, msgs: [] });

export function parseAi(raw: string | null): AiState {
	let j: unknown;
	try {
		j = JSON.parse(raw ?? 'null');
	} catch {
		return emptyAi();
	}
	if (typeof j !== 'object' || j === null || Array.isArray(j)) return emptyAi();
	const { v: _v, msgs, ...more } = j as Record<string, unknown>;
	const out: AiState = { v: 1, msgs: [] };
	if (Array.isArray(msgs))
		for (const m of msgs.slice(-MSG_MAX)) {
			const role = (m as Msg)?.role;
			const content = (m as Msg)?.content;
			if ((role === 'user' || role === 'assistant') && typeof content === 'string' && content.trim()) out.msgs.push({ role, content: content.slice(0, MSG_CHARS) });
		}
	if (Object.keys(more).length) out.more = more;
	return out;
}

export function serializeAi(s: AiState): string {
	return JSON.stringify({ ...s.more, v: 1, msgs: s.msgs.slice(-MSG_MAX) });
}

export function addMsg(s: AiState, role: Role, content: string): AiState {
	return { ...s, msgs: [...s.msgs, { role, content: content.slice(0, MSG_CHARS) }].slice(-MSG_MAX) };
}

/** the Worker's error codes → what the chat says */
export function errorText(error: string | 'offline'): string {
	switch (error) {
		case 'offline':
			return 'No connection right now. Check the internet and ask again.';
		case 'no-key':
			return 'This DMZ link no longer works. Ask the squad for the new one.';
		case 'quota':
			return 'The squad has used today’s questions. New ones tomorrow.';
		case 'ai-quota':
			return 'The free AI allowance is used up for today. Try again tomorrow.';
		case 'slow-down':
			return 'One moment, then ask again.';
		case 'too-big':
			return 'That question is too long. Try a shorter one.';
		default:
			return 'The helper could not answer that time. Ask again in a moment.';
	}
}

/** answers come as plain text: drop markdown stars and hashes the model sometimes adds */
export function cleanAnswer(text: string): string {
	return text
		.replace(/\*\*(.+?)\*\*/g, '$1')
		.replace(/^#+\s*/gm, '')
		.replace(/^\s*[*•]\s+/gm, '• ')
		.trim();
}
