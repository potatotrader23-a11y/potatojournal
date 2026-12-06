import {
  dailySource,
  dailyStorageKey,
  parseDailyDataset,
  parseDailyExport,
  type DailyDataset,
} from '@/lib/gbpusd-daily';

export async function loadDaily(signal?: AbortSignal) {
  try {
    const existing = localStorage.getItem(dailyStorageKey);
    if (existing) return parseDailyDataset(JSON.parse(existing));
  } catch {
    // An inaccessible or incompatible browser copy can be reimported.
  }
  const response = await fetch('/api/research/atr', { signal });
  const json = await response.json();
  if (json.code === 'atr_file_missing') return null;
  if (!response.ok) throw new Error(json.error ?? 'ATR source unavailable.');
  return parseDailyDataset(json);
}

export function saveDaily(dataset: DailyDataset) {
  try {
    localStorage.setItem(dailyStorageKey, JSON.stringify(dataset));
    return true;
  } catch {
    return false;
  }
}

export function importDaily(text: string) {
  if (!text.trimStart().startsWith('{')) {
    const now = Date.now();
    const normalized =
      /^instrument,timeframe,trading_date,opened_at_utc,closed_at_utc,open,high,low,close,volume,source\r?\n/.test(
        text,
      );
    if (normalized) {
      const candles = text
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map((line) => {
          const [
            instrument,
            timeframe,
            date,
            openedAt,
            closedAt,
            open,
            high,
            low,
            close,
            volume,
            source,
          ] = line.split(',');
          if (
            instrument !== 'GBPUSD' ||
            timeframe !== 'D1' ||
            source !== dailySource.provider ||
            ![open, high, low, close].every((value) =>
              /^\d+(?:\.\d+)?$/.test(value),
            )
          ) {
            throw new Error('Invalid GBPUSD OHLC CSV row.');
          }
          return {
            date,
            openedAt,
            closedAt,
            open: Number(open),
            high: Number(high),
            low: Number(low),
            close: Number(close),
            volume: volume ? Number(volume) : null,
          };
        });
      return parseDailyDataset({
        version: 1,
        source: dailySource,
        syncedAt: new Date(now).toISOString(),
        from: candles[0]?.date,
        candles,
      });
    }
    const { candles, weekendRows } = parseDailyExport(
      text.replace(/^\uFEFF/, ''),
      now,
    );
    return parseDailyDataset({
      version: 1,
      source: dailySource,
      syncedAt: new Date(now).toISOString(),
      candles,
      weekendRows,
      from: candles[0]?.date,
    });
  }
  return parseDailyDataset(JSON.parse(text));
}

export function downloadResearch(filename: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
