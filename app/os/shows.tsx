'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type SyntheticEvent,
} from 'react';
import { BellPlus, Check, RefreshCw, Tv } from 'lucide-react';
import {
  hiddenEntries,
  noHiddenEntries,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import {
  episodeCode,
  episodeReminder,
  nextEpisodes,
  type Episode,
  type Reminder,
  type Show,
  type ShowInfo,
} from '@/lib/os';
import { currentOs, saveItem, useOs } from '@/lib/os-store';
import { clockText, dayOf, dayText, timeOf, untilText } from '@/lib/os-words';
import {
  episodesUrl,
  readEpisodes,
  readShows,
  seasonNow,
  seasonsOf,
  showSearchUrl,
  withSchedule,
} from '@/lib/tv';
import { coastFeedback, coastOrigin } from '../coast/feedback';
import { coastCue } from '../coast/life';
import {
  osDelete,
  OsHeading,
  osNotReady,
  OsPanel,
  osReport,
  useMinute,
} from './shared';
import { publicJson } from './weather';

const away =
  'TVmaze isn’t answering right now. Your shows are still here. Try again in a moment.';

const keep = async (show: Show, said: () => void) => {
  const failure = await saveItem('show', show);
  if (osReport(failure, () => void keep(show, said))) said();
};

/** Asks for the schedule, and keeps what was watched while it was asking. */
async function withNewest(info: ShowInfo) {
  const episodes = readEpisodes(await publicJson(episodesUrl(info.id)));
  if (!episodes) throw new Error('Not a schedule');
  return withSchedule(
    info,
    episodes,
    currentOs().shows.find(({ id }) => id === info.id),
    Date.now(),
  );
}

const schedule = 6 * 3_600_000;
/** Looks for new episodes now and then, one show at a time. */
export function ShowSchedules() {
  const { shows } = useOs();
  const tried = useRef(new Map<string, number>());
  useEffect(() => {
    if (!shows.length) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function look() {
      const now = Date.now();
      const stale =
        !document.hidden &&
        shows.find(
          ({ id, updated }) =>
            now - updated > schedule &&
            now - (tried.current.get(id) ?? 0) > 30 * 60_000,
        );
      if (stale) {
        tried.current.set(stale.id, now);
        try {
          const next = await withNewest(stale);
          // It may have been deleted while this was on its way.
          if (!stopped && currentOs().shows.some(({ id }) => id === next.id))
            await saveItem('show', next);
        } catch {
          // The last schedule stays. The show itself says when that was.
        }
      }
      if (!stopped)
        timer = setTimeout(() => void look(), stale ? 4000 : 90_000);
    }
    timer = setTimeout(() => void look(), 6000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [shows]);
  return null;
}

const airText = (at: number, today: string) => {
  const date = new Date(at);
  return dayText(dayOf(date), today) + ', ' + clockText(timeOf(date));
};

export default function Shows() {
  const os = useOs();
  const hidden = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const minute = useMinute(true);
  const now = +minute;
  const today = dayOf(minute);
  const [text, setText] = useState('');
  const [found, setFound] = useState<ShowInfo[] | null>(null);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [opened, setOpened] = useState('');

  const shows = useMemo(
    () =>
      os.shows
        .filter(({ id }) => !hidden.has(id))
        .toSorted((a, b) => a.name.localeCompare(b.name)),
    [os.shows, hidden],
  );
  const upcoming = nextEpisodes(shows, now);
  const open = shows.find(({ id }) => id === opened);

  function search(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setBusy('search');
    setNote('');
    publicJson(showSearchUrl(text))
      .then((data) => {
        const list = readShows(data);
        setFound(list);
        if (!list.length) setNote('No show with that name.');
      })
      .catch(() => setNote(away))
      .finally(() => setBusy(''));
  }
  function add(info: ShowInfo, button: HTMLElement) {
    if (busy) return;
    const origin = coastOrigin(button);
    setBusy(info.id);
    setNote('');
    withNewest(info)
      .then((show) => {
        setFound(null);
        setText('');
        setOpened(show.id);
        return keep(show, () =>
          coastFeedback('save', show.name + ' added', { origin }),
        );
      })
      .catch(() => setNote(away))
      .finally(() => setBusy(''));
  }

  const waitingFor = osNotReady(os.status);
  return (
    <div className="os-app">
      <OsHeading
        title="TV shows"
        scene="shows"
        note={
          upcoming[0]
            ? `${upcoming[0].show.name} is next, in ${untilText(upcoming[0].at, now)}`
            : shows.length
              ? 'No new episodes announced'
              : 'Keep your place, and never miss an episode'
        }
      />
      {waitingFor ?? (
        <>
          <div className="os-column" data-wide>
            <form className="os-add" onSubmit={search}>
              <input
                value={text}
                maxLength={110}
                autoComplete="off"
                enterKeyHint="search"
                aria-label="Find a show to add"
                placeholder="Find a show to add"
                onChange={(event) => {
                  setText(event.target.value);
                  setNote('');
                  if (!event.target.value) setFound(null);
                }}
              />
              <button className="finance-button" disabled={busy === 'search'}>
                {busy === 'search' ? 'Searching…' : 'Search'}
              </button>
              {note && <output>{note}</output>}
            </form>

            {found ? (
              <section className="os-group">
                <h2>{found.length ? 'Which one?' : 'Nothing found'}</h2>
                <ul>
                  {found.map((info) => {
                    const mine = shows.some(({ id }) => id === info.id);
                    return (
                      <li key={info.id} className="os-row os-found">
                        <Poster show={info} />
                        <span className="os-row-main">
                          <b>{info.name}</b>
                          <span>
                            {[info.year, info.genre].filter(Boolean).join(', ')}
                          </span>
                        </span>
                        <button
                          type="button"
                          className="finance-button"
                          disabled={Boolean(busy)}
                          aria-label={(mine ? 'Open ' : 'Add ') + info.name}
                          onClick={(event) =>
                            mine
                              ? setOpened(info.id)
                              : add(info, event.currentTarget)
                          }
                        >
                          {mine ? 'Open' : busy === info.id ? 'Adding…' : 'Add'}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  className="finance-quiet"
                  onClick={() => {
                    setFound(null);
                    setText('');
                    setNote('');
                  }}
                >
                  Back to my shows
                </button>
              </section>
            ) : (
              upcoming.length > 0 && (
                <section className="os-group">
                  <h2>Next up</h2>
                  <ul>
                    {upcoming.slice(0, 5).map(({ show, episode, at }) => (
                      <li key={show.id} className="os-row">
                        <button
                          type="button"
                          className="os-row-main"
                          onClick={() => setOpened(show.id)}
                        >
                          <b>
                            {show.name} {episodeCode(episode)}
                          </b>
                          <span>{airText(at, today)}</span>
                        </button>
                        <RemindMe show={show} episode={episode} at={at} />
                      </li>
                    ))}
                  </ul>
                </section>
              )
            )}
          </div>

          {!found && (
            <ul className="os-posters">
              {shows.map((show) => {
                const left = show.episodes.filter(
                  ({ id, air }) =>
                    air && air <= now && !show.watched.includes(id),
                ).length;
                return (
                  <li key={show.id} data-coast-row={show.id}>
                    <button type="button" onClick={() => setOpened(show.id)}>
                      <Poster show={show} />
                      <b>{show.name}</b>
                      <span>
                        {left
                          ? left + ' to watch'
                          : show.episodes.length
                            ? 'All caught up'
                            : 'No episodes yet'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="os-credit">
            Schedules and pictures from{' '}
            <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer">
              TVmaze
            </a>
            ,{' '}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noreferrer"
            >
              CC BY-SA
            </a>
          </p>
        </>
      )}
      {open && (
        <ShowPanel
          key={open.id}
          show={open}
          now={now}
          today={today}
          close={() => setOpened('')}
        />
      )}
    </div>
  );
}

function Poster({ show }: { show: ShowInfo }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className="os-poster" aria-hidden="true">
      {show.poster && !broken ? (
        // TVmaze already serves it small, so there is nothing to optimise.
        // oxlint-disable-next-line nextjs/no-img-element
        <img
          src={show.poster}
          alt=""
          width={210}
          height={295}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      ) : (
        <Tv />
      )}
    </span>
  );
}

function RemindMe({
  show,
  episode,
  at,
}: {
  show: Show;
  episode: Episode;
  at: number;
}) {
  const { reminders } = useOs();
  const id = episodeReminder(show, episode);
  if (reminders.some((one) => one.id === id))
    return (
      <span className="os-reminded">
        <Check aria-hidden="true" /> In Reminders
      </span>
    );
  const date = new Date(at);
  const item: Reminder = {
    id,
    title: `${show.name} ${episodeCode(episode)}: ${episode.name}`.slice(
      0,
      140,
    ),
    date: dayOf(date),
    time: timeOf(date),
    done: false,
    createdAt: new Date().toISOString(),
  };
  const save = async (): Promise<void> => {
    const failure = await saveItem('reminder', item);
    if (osReport(failure, () => void save()))
      coastFeedback('save', 'In Reminders: ' + show.name);
  };
  return (
    <button
      type="button"
      className="finance-quiet os-remind"
      aria-label={`Remind me about ${show.name} ${episodeCode(episode)}`}
      onClick={() => void save()}
    >
      <BellPlus aria-hidden="true" /> Remind me
    </button>
  );
}

function ShowPanel({
  show,
  now,
  today,
  close,
}: {
  show: Show;
  now: number;
  today: string;
  close: () => void;
}) {
  const seasons = useMemo(() => seasonsOf(show), [show]);
  const [picked, setPicked] = useState(() => seasonNow(show, now));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const list =
    seasons.find(({ season }) => season === picked)?.episodes ??
    seasons[0]?.episodes ??
    [];
  const seen = new Set(show.watched);
  const aired = list.filter(({ air }) => !air || air <= now);
  const all = aired.length > 0 && aired.every(({ id }) => seen.has(id));
  const [next] = nextEpisodes([show], now);

  function mark(ids: number[], watched: boolean) {
    const marked = new Set(show.watched);
    for (const id of ids)
      if (watched) marked.add(id);
      else marked.delete(id);
    coastCue(watched ? 'save' : 'undo');
    void keep({ ...show, watched: [...marked] }, () => {});
  }
  function refresh() {
    setBusy(true);
    withNewest(show)
      .then((fresh) => keep(fresh, () => setNote('Up to date.')))
      .catch(() => setNote(away))
      .finally(() => setBusy(false));
  }

  return (
    <OsPanel
      title={show.name}
      note={[show.year, show.genre, show.status].filter(Boolean).join(', ')}
      wide
      close={close}
    >
      <div className="os-show">
        <Poster show={show} />
        <div>
          <p>
            {show.watched.length} of {show.episodes.length} watched
          </p>
          <progress
            aria-label="Watched"
            value={show.watched.length}
            max={show.episodes.length || 1}
          />
          {next ? (
            <>
              <p>
                <b>{episodeCode(next.episode)}</b> {next.episode.name}
                <br />
                {airText(next.at, today)}
              </p>
              <RemindMe {...next} />
            </>
          ) : (
            <p>No new episode announced.</p>
          )}
        </div>
      </div>
      {list.length > 0 && (
        <>
          <div className="os-season">
            {seasons.length > 1 ? (
              <select
                aria-label="Season"
                value={picked}
                onChange={(event) => setPicked(Number(event.target.value))}
              >
                {seasons.map(({ season }) => (
                  <option key={season} value={season}>
                    Season {season}
                  </option>
                ))}
              </select>
            ) : (
              <b>Season {seasons[0].season}</b>
            )}
            {aired.length > 0 && (
              <button
                type="button"
                className="finance-quiet"
                onClick={() =>
                  mark(
                    aired.map(({ id }) => id),
                    !all,
                  )
                }
              >
                {all ? 'Clear this season' : 'I’ve seen all of it'}
              </button>
            )}
          </div>
          <ul className="os-episodes">
            {list.map((one) => {
              const later = Boolean(one.air && one.air > now);
              return (
                <li key={one.id}>
                  <label data-later={later || undefined}>
                    <input
                      type="checkbox"
                      checked={seen.has(one.id)}
                      disabled={later}
                      onChange={(event) => mark([one.id], event.target.checked)}
                    />
                    <small>{episodeCode(one)}</small>
                    <span>{one.name}</span>
                    <small>
                      {one.air
                        ? new Date(one.air).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : 'No date yet'}
                    </small>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="os-panel-end">
        <button
          type="button"
          className="finance-quiet"
          disabled={busy}
          onClick={refresh}
        >
          <RefreshCw aria-hidden="true" />
          {busy ? 'Checking…' : 'Check for new episodes'}
        </button>
        <button
          type="button"
          className="finance-quiet finance-remove"
          onClick={() => {
            close();
            osDelete('show', show.id, show.name + ' removed');
          }}
        >
          Stop tracking
        </button>
      </div>
      {note && <output>{note}</output>}
    </OsPanel>
  );
}
