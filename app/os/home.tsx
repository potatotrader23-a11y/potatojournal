'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { Bill, Entry } from '@/lib/finance';
import {
  hiddenEntries,
  noHiddenEntries,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import { dayLines, dueNow, pipSays } from '@/lib/os-day';
import { loadOs, savePrefs, useOs } from '@/lib/os-store';
import { clockText, dayOf, timeOf } from '@/lib/os-words';
import { sessionWords } from '@/lib/session';
import { degrees, rainfall, skyWords } from '@/lib/weather';
import { CoastIcon, type CoastIconName } from '../coast/icons';
import { coastCue } from '../coast/life';
import { useLondon } from '../coast/session';
import { followSky } from '../coast/sky';
import { HomeScene } from './home-scene';
import { HomeSettings } from './home-settings';
import { SiteMark } from './links';
import { Pip } from './pip';
import { osReport, useMinute } from './shared';
import { useWeather, WeatherPanel } from './weather';

export type HomePlace =
  | 'overview'
  | 'finance'
  | 'reminders'
  | 'links'
  | 'arcade'
  | 'shows'
  | 'workout';

/** The same order as the wheel. */
const apps: { id: HomePlace; label: string; icon: CoastIconName }[] = [
  { id: 'overview', label: 'Journal', icon: 'Journal' },
  { id: 'finance', label: 'Finance', icon: 'Finance' },
  { id: 'reminders', label: 'Reminders', icon: 'Reminders' },
  { id: 'links', label: 'Links', icon: 'Links' },
  { id: 'arcade', label: 'Arcade', icon: 'Arcade' },
  { id: 'shows', label: 'TV shows', icon: 'TV shows' },
  { id: 'workout', label: 'Workout', icon: 'Workout' },
];

const lineIcon = {
  reminder: 'Reminders',
  bill: 'Finance',
  london: 'Journal',
  show: 'TV shows',
} as const;
const linePlace = {
  reminder: 'reminders',
  bill: 'finance',
  london: 'overview',
  show: 'shows',
} as const;

export default function Home({
  lights,
  landmarks,
  bills,
  entries,
  open,
  bring,
  settings,
  setSettings,
}: {
  lights: number | null;
  landmarks: number;
  bills: Bill[];
  entries: Entry[];
  open: (place: HomePlace) => void;
  bring: () => void;
  settings: boolean;
  setSettings: (open: boolean) => void;
}) {
  const os = useOs();
  const { prefs } = os;
  const hidden = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const now = useMinute();
  const london = useLondon();
  const forecast = useWeather(prefs.city);
  const [sky, setSky] = useState(false);
  const [said, setSaid] = useState('');
  const quiet = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(quiet.current), []);

  const zone = forecast?.zone ?? null;
  useEffect(() => {
    followSky(zone);
  }, [zone]);
  useEffect(() => () => followSky('Europe/London'), []);

  const today = now ? dayOf(now) : '';
  const reminders = useMemo(
    () => os.reminders.filter(({ id }) => !hidden.has(id)),
    [os.reminders, hidden],
  );
  const lines = useMemo(
    () =>
      now && os.status === 'ready'
        ? dayLines({
            today,
            now: +now,
            reminders,
            bills,
            entries,
            shows: os.shows.filter(({ id }) => !hidden.has(id)),
            london: london && sessionWords(london.session, london.now),
            trades: london
              ? ['open', 'before'].includes(london.session.state)
              : false,
          })
        : [],
    [
      now,
      today,
      os.status,
      os.shows,
      reminders,
      bills,
      entries,
      london,
      hidden,
    ],
  );
  const due = today ? dueNow(reminders, today).length : 0;
  const pins = os.links.filter(({ id, pinned }) => pinned && !hidden.has(id));
  const hour = now?.getHours() ?? 9;
  const hello =
    hour < 5 || hour >= 18
      ? 'Good evening'
      : hour < 12
        ? 'Good morning'
        : 'Good afternoon';
  const [clock, half] = now ? clockText(timeOf(now)).split(' ') : ['', ''];
  const { pip } = prefs;

  function say(treat = false) {
    const treats = pip.treats + 1;
    if (treat) {
      const next = { pip: { ...pip, treats } };
      void savePrefs(next).then((failure) =>
        osReport(failure, () => void savePrefs(next)),
      );
    }
    coastCue(treat ? 'save' : 'tap');
    setSaid(
      pipSays({
        due,
        lines,
        quiz: os.trivia.find(({ id }) => id === today)?.score ?? null,
        hour,
        treat: treat ? treats : undefined,
      }),
    );
    clearTimeout(quiet.current);
    quiet.current = setTimeout(() => setSaid(''), 9000);
  }

  return (
    <div className="os-home causeway-dashboard">
      <section className="causeway-hero" aria-label="Home">
        <div className="causeway-hero-copy os-home-copy">
          <p>{now ? hello + (prefs.name ? ', ' + prefs.name : '') : ' '}</p>
          <h1>
            {clock || ' '}
            {half && <small>{half}</small>}
          </h1>
          <p className="os-home-date">
            {now?.toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
            {prefs.city && forecast ? (
              <button type="button" onClick={() => setSky(true)}>
                {degrees(forecast.temp, prefs.fahrenheit)},{' '}
                {skyWords(forecast.code)[1]} in {prefs.city.name}
              </button>
            ) : (
              os.status === 'ready' &&
              !prefs.city && (
                <button type="button" onClick={() => setSettings(true)}>
                  Add your weather
                </button>
              )
            )}
          </p>
          {(os.status === 'failed' || os.status === 'signed-out') && (
            <p className="os-home-lost" role="alert">
              {os.status === 'failed'
                ? 'Couldn’t load your day.'
                : 'You’re signed out.'}{' '}
              <button
                type="button"
                onClick={() =>
                  os.status === 'failed'
                    ? loadOs(true)
                    : window.location.assign('/login')
                }
              >
                {os.status === 'failed' ? 'Try again' : 'Sign in'}
              </button>
            </p>
          )}
          <ul>
            {lines.map(({ key, kind, title, detail, late }) => (
              <li key={key}>
                <button
                  type="button"
                  data-late={late || undefined}
                  onClick={() => open(linePlace[kind])}
                >
                  <CoastIcon name={lineIcon[kind]} />
                  <b>{title}</b>
                  <span>{detail}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <HomeScene
          lights={lights}
          landmarks={landmarks}
          rain={forecast && prefs.rain ? rainfall(forecast.code) : 0}
          sign={forecast ? degrees(forecast.temp, prefs.fahrenheit) : ''}
        />

        {!pip.hidden && (
          <div className="os-home-pip">
            {said && (
              <div className="os-home-bubble">
                <output>{said}</output>
                <button type="button" onClick={() => say(true)}>
                  Give a treat
                </button>
              </div>
            )}
            <button
              type="button"
              aria-label={`Talk to ${pip.name}`}
              onClick={() => (said ? setSaid('') : say())}
            >
              <Pip shade={pip.shade} happy={Boolean(said)} />
            </button>
          </div>
        )}

        <div className="os-home-foot">
          {pins.length > 0 && (
            <nav className="os-home-pins" aria-label="Pinned websites">
              {pins.slice(0, 10).map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={link.title}
                >
                  <SiteMark link={link} />
                  <span>{link.title}</span>
                </a>
              ))}
            </nav>
          )}
          <nav className="os-home-apps" aria-label="Apps">
            {apps.map(({ id, label, icon }) => (
              <button key={id} type="button" onClick={() => open(id)}>
                <span>
                  <CoastIcon name={icon} />
                  {id === 'reminders' && due > 0 && (
                    <i>
                      {due}
                      <span className="sr-only"> due</span>
                    </i>
                  )}
                </span>
                {label}
              </button>
            ))}
          </nav>
        </div>
      </section>

      {sky && prefs.city && forecast && (
        <WeatherPanel
          city={prefs.city}
          forecast={forecast}
          fahrenheit={prefs.fahrenheit}
          settings={() => {
            setSky(false);
            setSettings(true);
          }}
          close={() => setSky(false)}
        />
      )}
      {settings && (
        <HomeSettings
          prefs={prefs}
          bring={bring}
          close={() => setSettings(false)}
        />
      )}
    </div>
  );
}
