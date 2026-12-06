export function cleanBacktestVariables(_value: unknown) {
  return {};
}

export function parseVariables(value: FormDataEntryValue | null) {
  if (typeof value !== 'string') return {};
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

// The existing timeframe column identifies each backtest workspace.
export type BacktestTimeframe = '5m' | '15m' | 'ES1!';

export function backtestReward(timeframe: BacktestTimeframe): 2 | 3 {
  return timeframe === '15m' ? 3 : 2;
}

export function cleanBacktestTimeframe(
  value: FormDataEntryValue | null,
): BacktestTimeframe | null {
  return value === '5m' || value === '15m' || value === 'ES1!' ? value : null;
}

export function cleanResultR(
  timeframe: BacktestTimeframe,
  value: FormDataEntryValue | null,
) {
  const result = Number(value);
  if (result === -1) return result;
  if (result === backtestReward(timeframe)) return result;
  return null;
}

export function cleanBacktestDate(value: FormDataEntryValue | null) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
    ? null
    : value;
}

export const acceptedBacktestImageTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export function validateBacktestImage(value: FormDataEntryValue | null) {
  if (!(value instanceof File) || value.size === 0) return null;
  if (
    value.size > 5 * 1024 * 1024 ||
    !acceptedBacktestImageTypes.has(value.type)
  ) {
    return 'Image must be a PNG, JPEG, or WebP under 5 MB';
  }
  return null;
}

export function backtestImagePath(userId: string, image: File) {
  const extension =
    image.type === 'image/png'
      ? 'png'
      : image.type === 'image/webp'
        ? 'webp'
        : 'jpg';
  return `${userId}/${crypto.randomUUID()}.${extension}`;
}

export function recordedResultR(results: unknown): number | null {
  if (!results || typeof results !== 'object' || !('resultR' in results))
    return null;
  const value = results.resultR;
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim()))
    return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
