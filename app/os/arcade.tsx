'use client';

import {
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Car,
  Castle,
  Check,
  Compass,
  Heart,
  Joystick,
  MoreHorizontal,
  Orbit,
  Play as PlayIcon,
  Plus,
  Puzzle,
  Star,
  Swords,
  Upload,
  Volleyball,
  type LucideIcon,
} from 'lucide-react';
import { gamePage } from '@/lib/arcade-files';
import {
  hiddenEntries,
  noHiddenEntries,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import { badges, playedFor, type Game } from '@/lib/os';
import { currentOs, gameProgress, saveItem, useOs } from '@/lib/os-store';
import { dayOf } from '@/lib/os-words';
import { CoastIcon } from '../coast/icons';
import { coastCue } from '../coast/life';
import { coastFeedback } from '../coast/feedback';
import { AddGame } from './arcade-add';
import { ManageGame } from './arcade-manage';
import { ArcadePlayer, type Play } from './arcade-player';
import { OsHeading, osNotReady, osReport, useMinute } from './shared';

const views = ['All', 'Favorites', 'Played'] as const;

export default function Arcade({
  openTrivia,
  wanted,
  opened,
}: {
  openTrivia: () => void;
  /** A game chosen in the search box, to start straight away. */
  wanted: string;
  opened: () => void;
}) {
  const os = useOs();
  const hidden = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const [text, setText] = useState('');
  const [view, setView] = useState<(typeof views)[number]>('All');
  const [adding, setAdding] = useState<{ game?: Game; file?: File } | null>(
    null,
  );
  const [managing, setManaging] = useState('');
  const [play, setPlay] = useState<Play | null>(null);
  const [opening, setOpening] = useState('');
  const [drag, setDrag] = useState(false);

  const games = useMemo(
    () =>
      os.games
        .filter(({ id }) => !hidden.has(id))
        .toSorted(
          (a, b) =>
            Number(b.favorite) - Number(a.favorite) ||
            b.lastPlayed - a.lastPlayed ||
            b.createdAt.localeCompare(a.createdAt),
        ),
    [os.games, hidden],
  );
  const shown = games.filter(
    (game) =>
      (game.title + ' ' + game.genre)
        .toLowerCase()
        .includes(text.trim().toLowerCase()) &&
      (view === 'All' || (view === 'Favorites' ? game.favorite : game.plays)),
  );
  const managed = games.find(({ id }) => id === managing);
  const goals = badges(games);
  const earned = goals.filter(({ done }) => done).length;
  const seconds = games.reduce((sum, game) => sum + game.seconds, 0);
  const today = dayOf(useMinute(true));
  const quiz = os.trivia.find(({ id }) => id === today);

  async function start(game: Game, trial?: number) {
    const version = game.versions.find(
      (one) => one.version === (trial ?? game.active),
    );
    if (!version || version.issue) return setManaging(game.id);
    if (opening) return;
    setOpening(game.id);
    try {
      const [page, save] = await Promise.all([
        gamePage(game.id, version),
        gameProgress(game.id),
      ]);
      setPlay({
        game,
        version: version.version,
        page,
        save,
        trial: trial !== undefined,
      });
      if (trial !== undefined) return;
      const latest = currentOs().games.find(({ id }) => id === game.id) ?? game;
      void saveItem('game', {
        ...latest,
        plays: latest.plays + 1,
        lastPlayed: Date.now(),
      });
    } finally {
      setOpening('');
    }
  }
  const begin = (game: Game) =>
    void start(game).catch((error: Error) =>
      coastFeedback('error', error.message),
    );
  const heart = async (game: Game): Promise<void> => {
    const failure = await saveItem('game', {
      ...game,
      favorite: !game.favorite,
    });
    osReport(failure, () => void heart(game));
  };

  const ready = os.status === 'ready';
  useEffect(() => {
    if (!wanted || !ready) return;
    const timer = setTimeout(() => {
      const game = currentOs().games.find(({ id }) => id === wanted);
      opened();
      if (game) begin(game);
    }, 0);
    return () => clearTimeout(timer);
    // Once for each choice.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, ready]);

  // The coast behind it stops too, so the game has the whole computer.
  if (play) return <ArcadePlayer play={play} leave={() => setPlay(null)} />;

  const waitingFor = osNotReady(os.status);
  return (
    <div
      className="os-app"
      onDragOver={(event) => {
        if (adding || managed || !event.dataTransfer.types.includes('Files'))
          return;
        event.preventDefault();
        setDrag(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDrag(false);
      }}
      onDrop={(event) => {
        if (!drag) return;
        event.preventDefault();
        setDrag(false);
        const file = event.dataTransfer.files[0];
        if (file && ready) setAdding({ file });
      }}
    >
      <OsHeading
        title="Arcade"
        scene="arcade"
        note={
          seconds
            ? playedFor(seconds) + ' played'
            : games.length
              ? 'Pick one and play'
              : 'Your own games, ready to play'
        }
      />
      {waitingFor ?? (
        <>
          <button type="button" className="os-daily" onClick={openTrivia}>
            <CoastIcon name="Trivia" />
            <b>Daily trivia</b>
            <span>
              {quiz?.score != null
                ? quiz.score + ' out of 5 today'
                : quiz
                  ? 'Carry on with today’s five'
                  : 'Five new questions today'}
            </span>
          </button>

          {games.length > 6 && (
            <div className="os-filter">
              <input
                type="search"
                value={text}
                aria-label="Find a game"
                placeholder="Find a game"
                onChange={(event) => setText(event.target.value)}
              />
              <fieldset aria-label="Which games">
                {views.map((one) => (
                  <button
                    key={one}
                    type="button"
                    aria-pressed={view === one}
                    onClick={() => setView(one)}
                  >
                    {one}
                  </button>
                ))}
              </fieldset>
            </div>
          )}

          {games.length ? (
            <ul className="os-games">
              {shown.map((game) => {
                const broken = game.versions.find(
                  ({ version }) => version === game.active,
                )?.issue;
                return (
                  <li key={game.id} data-coast-row={game.id}>
                    <button
                      type="button"
                      className="os-game"
                      disabled={Boolean(opening)}
                      aria-label={
                        (broken ? 'Open ' : 'Play ') +
                        game.title +
                        ', ' +
                        game.genre
                      }
                      onClick={() => {
                        coastCue('go');
                        begin(game);
                      }}
                    >
                      <Cabinet game={game} />
                      <span className="os-game-play">
                        <PlayIcon aria-hidden="true" />
                        {opening === game.id
                          ? 'Opening…'
                          : broken
                            ? 'Not ready'
                            : 'Play'}
                      </span>
                      <b>{game.title}</b>
                      <small>
                        {game.seconds
                          ? playedFor(game.seconds) + ' played'
                          : game.genre}
                      </small>
                    </button>
                    <button
                      type="button"
                      className="os-heart"
                      aria-pressed={game.favorite}
                      aria-label={'Favorite ' + game.title}
                      onClick={() => void heart(game)}
                    >
                      <Heart aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="os-game-more"
                      aria-label={'Details of ' + game.title}
                      onClick={() => setManaging(game.id)}
                    >
                      <MoreHorizontal aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
              <li>
                <button
                  type="button"
                  className="os-drop"
                  onClick={() => setAdding({})}
                >
                  <Plus />
                  <b>Add a game</b>
                </button>
              </li>
            </ul>
          ) : (
            <button
              type="button"
              className="os-drop os-drop-big"
              onClick={() => setAdding({})}
            >
              <Upload />
              <b>Add your first game</b>
              <small>Drop its file here, or tap to choose it</small>
            </button>
          )}
          {games.length > 0 && !shown.length && (
            <p className="os-empty">
              No games here.{' '}
              <button
                type="button"
                className="finance-quiet"
                onClick={() => {
                  setText('');
                  setView('All');
                }}
              >
                Show all
              </button>
            </p>
          )}

          {games.length > 0 && (
            <details className="finance-more os-badges">
              <summary>
                Badges, {earned} of {goals.length}
              </summary>
              <ul>
                {goals.map(({ title, text: how, done }) => (
                  <li key={title} data-done={done || undefined}>
                    {done ? <Check /> : <Star />}
                    <b>{title}</b>
                    <span>{how}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      {drag && <p className="os-dropping">Drop it to add the game</p>}
      {adding && (
        <AddGame
          game={adding.game}
          first={adding.file}
          close={() => setAdding(null)}
          added={(game) => {
            setManaging(adding.game ? game.id : '');
            setAdding(null);
            setText('');
            setView('All');
          }}
        />
      )}
      {managed && !adding && (
        <ManageGame
          game={managed}
          start={start}
          addVersion={() => setAdding({ game: managed })}
          close={() => setManaging('')}
        />
      )}
    </div>
  );
}

const shades = [
  ['#ff4f98', '#ffb45e'],
  ['#8f7bff', '#ff8cc0'],
  ['#1fb6c9', '#b6f0a8'],
  ['#ff7a59', '#ffe27a'],
  ['#4b6bff', '#3ff0cf'],
  ['#b43fd6', '#ffb9a0'],
];
const signs: Record<string, LucideIcon> = {
  Arcade: Joystick,
  Action: Swords,
  Adventure: Compass,
  Racing: Car,
  Simulation: Orbit,
  Sports: Volleyball,
  Strategy: Castle,
  Puzzle,
};
/** A little poster, always the same for the same game. */
function Cabinet({ game }: { game: Game }) {
  const id = useId();
  let sum = 0;
  for (const letter of game.title)
    sum = (sum * 33 + letter.charCodeAt(0)) % 9973;
  const [top, low] = shades[sum % shades.length];
  const Sign = signs[game.genre] ?? Joystick;
  const sun = 46 + (sum % 108);
  const hills = [0, 1, 2, 3, 4].map((at) => 66 + ((sum >> at) % 7) * 5);
  return (
    <span className="os-cabinet" aria-hidden="true">
      <svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={id} x2="0" y2="1">
            <stop stopColor={top} />
            <stop offset=".74" stopColor={low} />
          </linearGradient>
        </defs>
        <rect width="200" height="130" fill={`url(#${id})`} />
        <circle cx={sun} cy="66" r="31" fill="#fff1c2" opacity=".9" />
        <path
          d={`M0 ${hills[0]}L50 ${hills[1]}L100 ${hills[2]}L150 ${hills[3]}L200 ${hills[4]}V130H0Z`}
          fill="#3a1766"
        />
        <path d="M0 96H200V130H0Z" fill="#210d45" />
        <path
          d="M0 104H200M0 114H200M0 125H200M100 96L20 130M100 96L60 130M100 96V130M100 96L140 130M100 96L180 130"
          stroke="#ff8cc0"
          strokeWidth="1"
          opacity=".4"
          fill="none"
        />
        <path d="M0 96H200" stroke="#ffd23f" strokeWidth="2" />
      </svg>
      <Sign />
    </span>
  );
}
