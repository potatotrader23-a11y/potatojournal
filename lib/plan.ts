// "Did I follow my plan?" is kept as the last line of a trade's notes, so the
// answer stays with the trade and is readable anywhere. The app splits it off
// before showing the notes.

const answer = /\s*Followed my plan: (Yes|No)\s*$/;
export const longestNotes = 5000;

export function splitPlan(saved: string | null | undefined) {
  const text = saved ?? '';
  const match = answer.exec(text);
  return {
    notes: match ? text.slice(0, match.index) : text,
    followedPlan: match ? match[1] === 'Yes' : null,
  };
}

/** Notes ready to save, or null when they no longer fit. */
export function joinPlan(notes: string, followedPlan: boolean | null) {
  const own = splitPlan(notes).notes.trim();
  if (followedPlan === null) return own.length > longestNotes ? null : own;
  const joined =
    own +
    (own ? '\n\n' : '') +
    'Followed my plan: ' +
    (followedPlan ? 'Yes' : 'No');
  return joined.length > longestNotes ? null : joined;
}

export const readPlanAnswer = (value: unknown) =>
  value === 'yes' ? true : value === 'no' ? false : null;
