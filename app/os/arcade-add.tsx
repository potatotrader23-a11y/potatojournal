'use client';

import { useRef, useState, type SyntheticEvent } from 'react';
import { FileCode2, Upload } from 'lucide-react';
import {
  buildGame,
  GameProblem,
  gameFile,
  gameTypes,
} from '@/lib/arcade-build';
import { sendGame } from '@/lib/arcade-files';
import { genres, largestGame, type Game, type GameVersion } from '@/lib/os';
import { currentOs, saveItem } from '@/lib/os-store';
import { coastFeedback } from '../coast/feedback';
import { fieldText, OsPanel } from './shared';

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? Math.ceil(bytes / 1024) + ' KB'
    : (bytes / 1024 / 1024).toFixed(1) + ' MB';
}
const nameFrom = (filename: string) =>
  filename
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .trim()
    .replace(/^./, (letter) => letter.toUpperCase())
    .slice(0, 80);

export function GameFields({ title, genre }: { title: string; genre: string }) {
  return (
    <>
      <label className="finance-field">
        Name
        <input
          // A new file suggests a new name.
          key={title}
          name="title"
          required
          maxLength={80}
          autoComplete="off"
          defaultValue={title}
        />
      </label>
      <label className="finance-field">
        Kind
        <select name="genre" defaultValue={genre}>
          {genres.map((one) => (
            <option key={one}>{one}</option>
          ))}
        </select>
      </label>
    </>
  );
}

/** A new game, or a newer version of one. */
export function AddGame({
  game,
  first,
  close,
  added,
}: {
  game?: Game;
  /** A file that was dropped on the page. */
  first?: File;
  close: () => void;
  added: (game: Game) => void;
}) {
  const [file, setFile] = useState(first);
  const [busy, setBusy] = useState('');
  const [wrong, setWrong] = useState('');
  /** The file can't be played. Keeping it anyway is up to the owner. */
  const [issue, setIssue] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  async function add(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setWrong('');
    if (!file) return picker.current?.click();
    if (!gameFile.test(file.name))
      return setWrong('Choose an HTML, JS, JSX, TS, TSX or ZIP file.');
    if (!file.size || file.size > largestGame)
      return setWrong('A game can be up to 15 MB.');
    const form = event.currentTarget;
    const text = (name: string) => fieldText(form, name);
    const title = game?.title ?? text('title');
    if (
      !game &&
      currentOs().games.some(
        (one) => one.title.toLowerCase() === title.toLowerCase(),
      )
    )
      return setWrong(
        'You already have a game called that. To update it, open it and add a version.',
      );
    try {
      setBusy('Getting it ready…');
      const source = new Uint8Array(await file.arrayBuffer());
      let page = '';
      if (!issue)
        try {
          page = await buildGame(file.name, source);
        } catch (error) {
          if (!(error instanceof GameProblem)) throw error;
          setIssue(error.message);
          return;
        }
      const id = game?.id ?? crypto.randomUUID();
      const before = game?.versions ?? [];
      const number = Math.max(0, ...before.map((one) => one.version)) + 1;
      const sent = await sendGame(id, number, source, page, (share) =>
        setBusy('Saving… ' + Math.round(share * 100) + '%'),
      );
      const version: GameVersion = {
        version: number,
        filename: file.name.slice(-200),
        createdAt: new Date().toISOString(),
        note: text('note'),
        bytes: source.length,
        ...sent,
        issue: issue.slice(0, 240),
      };
      const latest = currentOs().games.find((one) => one.id === id);
      const next: Game = latest
        ? { ...latest, versions: [...latest.versions, version] }
        : {
            id,
            title,
            genre: text('genre') || genres[0],
            notes: '',
            active: number,
            favorite: false,
            lastPlayed: 0,
            plays: 0,
            seconds: 0,
            versions: [version],
            createdAt: version.createdAt,
          };
      const failure = await saveItem('game', next);
      if (failure) return setWrong(failure.message);
      coastFeedback(
        'save',
        game
          ? 'Version ' + number + ' added. Try it before you switch.'
          : title + ' is in your Arcade',
      );
      added(next);
    } catch (error) {
      setWrong(
        error instanceof Error && error.message
          ? error.message
          : 'Couldn’t add it. Try again.',
      );
    } finally {
      setBusy('');
    }
  }

  return (
    <OsPanel
      title={game ? 'Add a version' : 'Add a game'}
      note={
        game
          ? `${game.title} keeps playing version ${game.active} until you switch.`
          : undefined
      }
      close={() => !busy && close()}
    >
      <form className="finance-form" onSubmit={(event) => void add(event)}>
        <label className="os-drop">
          {file ? <FileCode2 /> : <Upload />}
          <b>{file ? file.name : 'Choose the game’s file'}</b>
          <small>
            {file
              ? fileSize(file.size) + ', tap to choose another'
              : 'HTML, JS, JSX, TS, TSX or ZIP, up to 15 MB'}
          </small>
          <input
            ref={picker}
            type="file"
            accept={gameTypes}
            disabled={Boolean(busy)}
            aria-label="Game file"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? file);
              setIssue('');
              setWrong('');
            }}
          />
        </label>
        {!game && (
          <div className="finance-pair">
            <GameFields
              title={file ? nameFrom(file.name) : ''}
              genre="Arcade"
            />
          </div>
        )}
        <label className="finance-field">
          <span>
            {game ? 'What changed?' : 'A note'} <small>optional</small>
          </span>
          <input name="note" maxLength={500} autoComplete="off" />
        </label>
        {issue && (
          <p role="alert" className="finance-problem">
            This can’t be played here yet. {issue}
          </p>
        )}
        {wrong && (
          <p role="alert" className="finance-problem">
            {wrong}
          </p>
        )}
        <button className="finance-button" disabled={Boolean(busy)}>
          {busy ||
            (issue
              ? 'Keep the file anyway'
              : game
                ? 'Add version'
                : 'Add game')}
        </button>
        <details className="finance-more">
          <summary>What works here?</summary>
          <p>
            One HTML file with everything inside is best. From Claude, open the
            game and download its code. React, Three.js and Lucide icons are
            built in, and a ZIP works when it has an index.html.
          </p>
          <p>
            Games run in a closed box: they can’t load anything from the
            internet or see anything in Potato OS. Leave passwords and keys out
            of the file.
          </p>
        </details>
      </form>
    </OsPanel>
  );
}
