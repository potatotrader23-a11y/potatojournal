export const milestoneStep = 50;

/** The highest 50R step a total has reached. Nothing below 50R counts. */
export function milestoneReached(total: number) {
  return Math.max(
    0,
    Math.floor((total + 1e-9) / milestoneStep) * milestoneStep,
  );
}

/** Where a running total first passes each step. `totals[0]` is the start. */
export function milestonePoints(totals: number[]) {
  const points: { index: number; value: number }[] = [];
  let highest = milestoneReached(totals[0] ?? 0);
  totals.forEach((total, index) => {
    const reached = milestoneReached(total);
    if (reached <= highest) return;
    highest = reached;
    points.push({ index, value: reached });
  });
  return points;
}
