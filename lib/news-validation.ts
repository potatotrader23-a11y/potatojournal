import {
  acquiredCoverage,
  timestampLabels,
  type NewsEvent,
} from './news-research.ts';

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const localTimestamp =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?[+-]\d{2}:\d{2}$/;
const formatters = ['Asia/Manila', 'Europe/London'].map(
  (timeZone) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }),
);

function isLocalTime(
  value: string,
  utc: number,
  formatter: Intl.DateTimeFormat,
) {
  if (!localTimestamp.test(value) || Date.parse(value) !== utc) return false;
  const parts = Object.fromEntries(
    formatter.formatToParts(utc).map(({ type, value }) => [type, value]),
  );
  return (
    value.slice(0, 19) ===
    parts.year +
      '-' +
      parts.month +
      '-' +
      parts.day +
      'T' +
      parts.hour +
      ':' +
      parts.minute +
      ':' +
      parts.second
  );
}

export function validateNews(data: unknown): asserts data is NewsEvent[] {
  if (!Array.isArray(data) || !data.length)
    throw new Error('Expected a nonempty news export.');
  const ids = new Set<string>();
  const occurrences = new Set<string>();
  for (const event of data) {
    if (!event || typeof event !== 'object')
      throw new Error('Invalid news row.');
    const occurrence = JSON.stringify([
      event.currency,
      event.event_name,
      event.market_release_date,
      event.release_timestamp_utc,
    ]);
    const strings = [
      'event_id',
      'event_name',
      'event_category',
      'data_source',
      'source_url',
      'impact_basis',
    ];
    const nullableStrings = [
      'actual_value',
      'forecast_value',
      'previous_value',
      'snapshot_timestamp',
      'snapshot_date',
      'timestamp_source_url',
    ];
    if (
      strings.some(
        (key) => typeof event[key] !== 'string' || !event[key].trim(),
      ) ||
      nullableStrings.some(
        (key) => event[key] !== null && typeof event[key] !== 'string',
      ) ||
      !Object.hasOwn(timestampLabels, event.timestamp_status) ||
      (event.currency !== 'GBP' && event.currency !== 'USD') ||
      event.impact_level !== 'high' ||
      typeof event.release_date !== 'string' ||
      !dateOnly.test(event.release_date) ||
      typeof event.market_release_date !== 'string' ||
      !dateOnly.test(event.market_release_date) ||
      event.release_date < acquiredCoverage.snapshotFrom ||
      event.release_date > acquiredCoverage.supplementalThrough ||
      ids.has(event.event_id) ||
      occurrences.has(occurrence)
    ) {
      throw new Error('Invalid or duplicate news record ' + event.event_id);
    }
    ids.add(event.event_id);
    occurrences.add(occurrence);
    if (event.timestamp_status === 'unknown_or_tentative') {
      if (
        event.release_timestamp_utc !== null ||
        event.release_timestamp_asia_manila !== null ||
        event.release_timestamp_europe_london !== null ||
        event.within_trading_session !== null ||
        event.minutes_relative_to_trading_session_start !== null
      ) {
        throw new Error(
          'Uncertain time must remain null for ' + event.event_id,
        );
      }
      continue;
    }
    const utc =
      typeof event.release_timestamp_utc === 'string' &&
      event.release_timestamp_utc.endsWith('Z')
        ? Date.parse(event.release_timestamp_utc)
        : NaN;
    const manila = event.release_timestamp_asia_manila;
    const london = event.release_timestamp_europe_london;
    const sessionStart = Date.parse(event.release_date + 'T15:00:00+08:00');
    const minutes = Math.round((utc - sessionStart) / 6) / 10000;
    if (
      !Number.isFinite(utc) ||
      (event.timestamp_status === 'official_confirmed' &&
        !event.timestamp_source_url) ||
      typeof manila !== 'string' ||
      typeof london !== 'string' ||
      !isLocalTime(manila, utc, formatters[0]) ||
      !isLocalTime(london, utc, formatters[1]) ||
      manila.slice(0, 10) !== event.release_date ||
      minutes !== event.minutes_relative_to_trading_session_start ||
      (minutes >= 0 && minutes < 240) !== event.within_trading_session
    ) {
      throw new Error('Inconsistent release time for ' + event.event_id);
    }
  }
}
