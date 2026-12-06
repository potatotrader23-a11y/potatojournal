import { indexByDate, simulateFilter } from './research.ts';

export const timestampLabels = {
  official_confirmed: 'Officially confirmed',
  snapshot_unverified: 'Snapshot only',
  unknown_or_tentative: 'Unknown or tentative',
} as const;

export type TimestampStatus = keyof typeof timestampLabels;
export type NewsEvent = {
  event_id: string;
  event_name: string;
  currency: 'GBP' | 'USD';
  impact_level: 'high';
  event_category: string;
  release_date: string;
  release_timestamp_utc: string | null;
  release_timestamp_asia_manila: string | null;
  release_timestamp_europe_london: string | null;
  actual_value: string | null;
  forecast_value: string | null;
  previous_value: string | null;
  within_trading_session: boolean | null;
  minutes_relative_to_trading_session_start: number | null;
  data_source: string;
  market_release_date: string;
  timestamp_status: TimestampStatus;
  snapshot_timestamp: string | null;
  snapshot_date: string | null;
  source_url: string;
  timestamp_source_url: string | null;
  impact_basis: string;
};

export type NewsCoverage = {
  snapshotFrom: string;
  snapshotThrough: string;
  supplementalThrough: string;
  verifiedDays: readonly { date: string; evidence: string }[];
};

export const acquiredCoverage: NewsCoverage = {
  snapshotFrom: '2023-01-01',
  snapshotThrough: '2025-04-07',
  supplementalThrough: '2026-12-06',
  verifiedDays: [],
};

export type CoverageStatus = 'verified' | 'partial' | 'unknown';
export const coverageLabels: Record<CoverageStatus, string> = {
  verified: 'Verified coverage',
  partial: 'Partial coverage',
  unknown: 'Unknown coverage',
};

export const sessionLabels = {
  before: 'Before 15:00',
  during: '15:00–19:00',
  after: 'At or after 19:00',
  unknown: 'Time uncertain',
} as const;
export type SessionBucket = keyof typeof sessionLabels;

export function sessionBucket(
  event: NewsEvent,
  officialOnly = true,
): SessionBucket {
  const minutes = event.minutes_relative_to_trading_session_start;
  if (
    !event.release_timestamp_utc ||
    minutes === null ||
    (officialOnly && event.timestamp_status !== 'official_confirmed')
  )
    return 'unknown';
  return minutes < 0 ? 'before' : minutes < 240 ? 'during' : 'after';
}

export function newsCalendar(
  events: readonly NewsEvent[],
  coverage = acquiredCoverage,
) {
  const byDate = indexByDate(events, (event) => event.release_date);
  const verified = new Set(
    coverage.verifiedDays
      .filter(({ evidence }) => evidence.trim())
      .map(({ date }) => date),
  );
  return (date: string) => {
    const events = byDate.get(date) ?? [];
    const coveredPeriod =
      date >= coverage.snapshotFrom && date <= coverage.supplementalThrough;
    const coverageStatus: CoverageStatus = verified.has(date)
      ? 'verified'
      : events.length || coveredPeriod
        ? 'partial'
        : 'unknown';
    return { events, coverageStatus };
  };
}

export type NewsDay = ReturnType<ReturnType<typeof newsCalendar>>;

export const newsFamilies = {
  nfp: 'NFP',
  cpi: 'CPI',
  fomc: 'FOMC decision',
  boe: 'Bank of England decision',
} as const;
export type NewsFamily = keyof typeof newsFamilies;
const cpi = /^(?:core )?cpi\b/i;
const fomc = new Set([
  'FOMC Statement',
  'Federal Funds Rate',
  'FOMC Press Conference',
  'FOMC Economic Projections',
]);
const boe = new Set([
  'Official Bank Rate',
  'Monetary Policy Summary',
  'MPC Official Bank Rate Votes',
]);

export function eventFamily(event: NewsEvent): NewsFamily | null {
  if (
    event.currency === 'USD' &&
    event.event_name === 'Non-Farm Employment Change'
  )
    return 'nfp';
  if (cpi.test(event.event_name)) return 'cpi';
  if (event.currency === 'USD' && fomc.has(event.event_name)) return 'fomc';
  if (event.currency === 'GBP' && boe.has(event.event_name)) return 'boe';
  return null;
}

export function announcementKey(event: NewsEvent) {
  return event.currency + ' · ' + event.event_name;
}

export type NewsExclusions = {
  announcement: string;
  eventId: string;
  currencies: NewsEvent['currency'][];
  families: NewsFamily[];
  timing: Exclude<SessionBucket, 'unknown'>[];
  officialOnly: boolean;
};

export function simulateNewsExclusion<T extends { context: NewsDay }>(
  rows: readonly T[],
  rules: NewsExclusions,
) {
  return simulateFilter(rows, ({ context }) =>
    context.events.some((event) => {
      const family = eventFamily(event);
      const bucket = sessionBucket(event, rules.officialOnly);
      return (
        rules.eventId === event.event_id ||
        rules.announcement === announcementKey(event) ||
        rules.currencies.includes(event.currency) ||
        (family !== null && rules.families.includes(family)) ||
        (bucket !== 'unknown' && rules.timing.includes(bucket))
      );
    }),
  );
}
