'use client';

import { useState, type SyntheticEvent } from 'react';
import { gameSource } from '@/lib/arcade-files';
import {
  genres,
  largestSave,
  playedFor,
  readSave,
  type Game,
  type GameVersion,
} from '@/lib/os';
import {
  currentOs,
  gameProgress,
  saveGameProgress,
  saveItem,
} from '@/lib/os-store';
import { coastFeedback } from '../coast/feedback';
import { fileSize, GameFields } from './arcade-add';
import { fieldText, osDelete, OsPanel } from './shared';

function download(name: string, content: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function ManageGame({
  game,
  start,
  addVersion,
  close,
}: {
  game: Game;
  start: (game: Game, trial?: number) => Promise<void>;
  addVersion: () => void;
  close: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [restore, setRestore] = useState<{ name: string; save: string }>();

  async function run(task: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setWrong('');
    try {
      await task();
    } catch (error) {
      setWrong((error as Error).message || 'That didn’t work. Try again.');
    } finally {
      setBusy(false);
    }
  }
  const save = async (next: Partial<Game>, said: string) => {
    const latest = currentOs().games.find(({ id }) => id === game.id) ?? game;
    const failure = await saveItem('game', { ...latest, ...next });
    if (failure) throw new Error(failure.message);
    coastFeedback('save', said);
  };
  function details(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = (name: string) => fieldText(form, name);
    const title = text('title');
    void run(async () => {
      if (
        currentOs().games.some(
          (one) =>
            one.id !== game.id &&
            one.title.toLowerCase() === title.toLowerCase(),
        )
      )
        throw new Error('You already have a game called that.');
      await save(
        { title, genre: text('genre') || genres[0], notes: text('notes') },
        title + ' saved',
      );
    });
  }
  const pick = (file: File | undefined) =>
    run(async () => {
      if (!file) return;
      const text = file.size <= largestSave ? await file.text() : '';
      if (!readSave(text))
        throw new Error('Choose a progress file that came from this Arcade.');
      setRestore({ name: file.name, save: text });
    });

  return (
    <OsPanel
      title={game.title}
      note={
        game.plays
          ? `Played ${game.plays === 1 ? 'once' : game.plays + ' times'}, ${playedFor(game.seconds)} in all`
          : 'Not played yet'
      }
      close={close}
    >
      <form
        // Saved details come back as the new starting point.
        key={game.title + game.genre + game.notes}
        className="finance-form"
        onSubmit={details}
      >
        <div className="finance-pair">
          <GameFields title={game.title} genre={game.genre} />
        </div>
        <label className="finance-field">
          Notes
          <textarea
            name="notes"
            rows={3}
            maxLength={4000}
            placeholder="Controls, ideas, what to build next"
            defaultValue={game.notes}
          />
        </label>
        <button className="finance-button" disabled={busy}>
          Save
        </button>
      </form>

      <h3>Versions</h3>
      <ul className="os-versions">
        {game.versions.toReversed().map((one) => (
          <Version
            key={one.version}
            one={one}
            active={one.version === game.active}
            busy={busy}
            attempt={() => void run(() => start(game, one.version))}
            use={() =>
              void run(() =>
                save(
                  { active: one.version },
                  `${game.title} now plays version ${one.version}`,
                ),
              )
            }
            source={() =>
              void run(async () =>
                download(
                  one.filename,
                  (await gameSource(game.id, one)) as BlobPart,
                  'application/octet-stream',
                ),
              )
            }
          />
        ))}
      </ul>
      <button
        type="button"
        className="finance-quiet"
        disabled={busy}
        onClick={addVersion}
      >
        Add a version
      </button>

      <h3>Progress</h3>
      <div className="os-panel-end">
        <button
          type="button"
          className="finance-quiet"
          disabled={busy}
          onClick={() =>
            void run(async () =>
              download(
                game.title.replace(/[^\p{L}\p{N} _-]/gu, '') + ' progress.json',
                await gameProgress(game.id),
                'application/json',
              ),
            )
          }
        >
          Download
        </button>
        <label className="finance-quiet os-file">
          Bring back from a file
          <input
            type="file"
            accept=".json"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void pick(file);
            }}
          />
        </label>
      </div>
      {restore && (
        <div
          ref={(box) => box?.scrollIntoView({ block: 'nearest' })}
          className="os-sure"
          role="alert"
        >
          <p>
            Replace your progress in {game.title} with “{restore.name}”? What
            you have now is gone after that.
          </p>
          <button
            type="button"
            className="finance-button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const failure = await saveGameProgress(game.id, restore.save);
                if (failure) throw new Error(failure.message);
                setRestore(undefined);
                coastFeedback('save', 'Progress is back');
              })
            }
          >
            Replace it
          </button>
          <button
            type="button"
            className="finance-quiet"
            onClick={() => setRestore(undefined)}
          >
            Keep mine
          </button>
        </div>
      )}
      {wrong && (
        <p role="alert" className="finance-problem">
          {wrong}
        </p>
      )}
      <button
        type="button"
        className="finance-quiet finance-remove"
        onClick={() => {
          close();
          osDelete('game', game.id, game.title + ' deleted');
        }}
      >
        Delete the game and its progress
      </button>
    </OsPanel>
  );
}

function Version({
  one,
  active,
  busy,
  attempt,
  use,
  source,
}: {
  one: GameVersion;
  active: boolean;
  busy: boolean;
  attempt: () => void;
  use: () => void;
  source: () => void;
}) {
  const name = 'version ' + one.version;
  return (
    <li data-active={active || undefined}>
      <p>
        <b>Version {one.version}</b> {active && <em>in use</em>}
        <small>
          {new Date(one.createdAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
          , {one.filename}, {fileSize(one.bytes)}
        </small>
        {one.note && <span>{one.note}</span>}
        {one.issue && <span>Can’t be played yet. {one.issue}</span>}
      </p>
      <div>
        {!one.issue && (
          <button
            type="button"
            disabled={busy}
            aria-label={'Try ' + name}
            title="Plays it without touching your progress"
            onClick={attempt}
          >
            Try
          </button>
        )}
        {!one.issue && !active && (
          <button
            type="button"
            disabled={busy}
            aria-label={'Use ' + name}
            onClick={use}
          >
            Use this
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          aria-label={'Download the file of ' + name}
          onClick={source}
        >
          Download
        </button>
      </div>
    </li>
  );
}
