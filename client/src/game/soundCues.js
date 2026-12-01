/**
 * AUDIO-1 cues from two attempt states (D99, D110). Pure. A snapshot (join, start,
 * reconnect) never plays anything, so a refresh or a reconnect cannot replay old cues.
 */
const WARNINGS = [300000, 60000, 10000]; // TIME-2
const CLOCK_FROM_MS = 10000;

const myName = (state) => state.players?.find((p) => p.id === state.me?.id)?.name;

/** Lobby: the partner comes online, or anyone turns ready. */
function lobbyCues(prev, next) {
  if (next.status !== 'lobby' && next.status !== 'countdown') return [];
  const cues = [];
  const before = new Map((prev.players || []).map((p) => [p.id, p]));
  const others = (next.players || []).filter((p) => p.id !== next.me?.id);
  if (others.some((p) => p.connected && !before.get(p.id)?.connected)) cues.push('join');
  if ((next.players || []).some((p) => p.ready && before.has(p.id) && !before.get(p.id).ready)) cues.push('ready');
  return cues;
}

export function cuesFor(prev, next) {
  if (!prev || !next || prev.snapshotSeq !== next.snapshotSeq) return [];
  const cues = lobbyCues(prev, next);

  const prevSeq = prev.lastResult ? prev.lastResult.seq : 0;
  if (next.lastResult && next.lastResult.seq > prevSeq) cues.push(next.lastResult.correct ? 'correct' : 'wrong');

  if (next.clue && next.clue.order > 1 && (!prev.clue || next.clue.order > prev.clue.order)) cues.push('unlock');

  if (next.clue && prev.clue && next.clue.order === prev.clue.order && next.clue.hint?.ready && !prev.clue.hint?.ready) cues.push('hint');

  const before = prev.remainingMs;
  const now = next.remainingMs;
  if (next.status === 'in_progress' && before != null && now != null) {
    if (WARNINGS.some((t) => before > t && now <= t)) cues.push('warning');
    else if (now > 0 && now <= CLOCK_FROM_MS && Math.ceil(now / 1000) < Math.ceil(before / 1000)) cues.push('clock');
  }

  // A teammate's chat message (never my own, never a system line).
  const me = myName(next);
  const fresh = (next.chat || []).slice((prev.chat || []).length);
  if (fresh.some((m) => m.kind === 'user' && m.senderName !== me)) cues.push('message');

  if (prev.status !== next.status) {
    if (next.status === 'finished') cues.push('finish');
    if (next.status === 'timed_out') cues.push('timeout');
  }
  return cues;
}

/** The music mood for an attempt state (D110), or null for silence. */
export function musicMoodFor(state) {
  if (!state || state.removed) return null;
  if (state.status === 'lobby' || state.status === 'countdown') return 'lobby';
  if (state.status === 'paused') return 'paused';
  if (state.status === 'in_progress') return state.remainingMs != null && state.remainingMs <= 60000 ? 'tense' : 'play';
  return null;
}
