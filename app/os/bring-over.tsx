'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, DatabaseBackup } from 'lucide-react';
import { sendGame } from '@/lib/arcade-files';
import {
  onlyNew,
  readBackup,
  readWorkspace,
  type Brought,
} from '@/lib/bring-over';
import {
  currentOs,
  saveGameProgress,
  saveItem,
  savePrefs,
  type OsFailure,
} from '@/lib/os-store';
import { dayOf } from '@/lib/os-words';
import { coastFeedback } from '../coast/feedback';
import { OsPanel } from './shared';

const many = (count: number, one: string, more = one + 's') =>
  count + ' ' + (count === 1 ? one : more);
const contents = ({ reminders, links, shows, trivia, games }: Brought) =>
  [
    reminders.length && many(reminders.length, 'reminder'),
    links.length && many(links.length, 'website'),
    shows.length && many(shows.length, 'TV show'),
    games.length && many(games.length, 'game'),
    trivia.length && many(trivia.length, 'day', 'days') + ' of trivia',
  ].filter((one): one is string => Boolean(one));

/** Brings reminders, links, shows, trivia and games over from grandOs. */
export default function BringOver({ close }: { close: () => void }) {
  const [found, setFound] = useState<Brought | null>(null);
  const [busy, setBusy] = useState('');
  const [wrong, setWrong] = useState('');
  const [done, setDone] = useState(false);
  const open = useRef<Brought | null>(null);
  useEffect(() => () => open.current?.close(), []);

  async function read(file: File | undefined) {
    if (!file || busy) return;
    setWrong('');
    setFound(null);
    setBusy('Reading it…');
    open.current?.close();
    open.current = null;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const head = new TextDecoder().decode(bytes.subarray(0, 15));
      let brought: Brought | null;
      if (head === 'SQLite format 3') {
        const { default: start } = await import('sql.js');
        const sql = await start({
          locateFile: (name) => '/arcade-kit/' + name,
        });
        brought = readWorkspace(sql, bytes, dayOf(new Date()));
      } else brought = readBackup(new TextDecoder().decode(bytes));
      if (!brought)
        return setWrong(
          'That isn’t a grandOs backup. Its name ends in .sqlite3.',
        );
      open.current = brought;
      setFound(onlyNew(brought, currentOs()));
    } catch {
      setWrong('Couldn’t read that file. Make a fresh backup and try again.');
    } finally {
      setBusy('');
    }
  }

  async function bring() {
    if (!found || busy) return;
    setWrong('');
    const { reminders, links, shows, trivia, games } = found;
    const total =
      reminders.length +
      links.length +
      shows.length +
      trivia.length +
      games.reduce((sum, { game }) => sum + game.versions.length + 1, 0);
    let count = 0;
    const step = async (failure: Promise<OsFailure | null>) => {
      const problem = await failure;
      if (problem) throw new Error(problem.message);
      count += 1;
      setBusy(`Bringing them over… ${Math.round((count / total) * 100)}%`);
    };
    setBusy('Bringing them over…');
    try {
      for (const one of reminders) await step(saveItem('reminder', one));
      for (const one of links) await step(saveItem('link', one));
      for (const one of shows) await step(saveItem('show', one));
      for (const one of trivia) await step(saveItem('trivia', one));
      for (const { game, save, files } of games) {
        const versions = [];
        for (const version of game.versions) {
          const { source, html } = files(version.version);
          const sent = await sendGame(
            game.id,
            version.version,
            source,
            html,
            () => {},
          );
          versions.push({ ...version, ...sent });
          await step(Promise.resolve(null));
        }
        if (save !== '{}') {
          const failure = await saveGameProgress(game.id, save);
          if (failure) throw new Error(failure.message);
        }
        // Last, so a game is only on the shelf once all of it is here.
        await step(saveItem('game', { ...game, versions }));
      }
      if (found.name && !currentOs().prefs.name)
        await savePrefs({ name: found.name });
      setDone(true);
      coastFeedback('win', 'Everything is here');
    } catch (error) {
      setWrong(
        (error as Error).message +
          ' What came over is safe. Press the button to carry on.',
      );
      if (open.current) setFound(onlyNew(open.current, currentOs()));
    } finally {
      setBusy('');
    }
  }

  const list = found ? contents(found) : [];
  return (
    <OsPanel
      title="Bring my things from grandOs"
      close={() => !busy && close()}
    >
      {done ? (
        <>
          <p>
            Your things from grandOs are in Potato OS now. grandOs still has its
            own copy.
          </p>
          <button type="button" className="finance-button" onClick={close}>
            Done
          </button>
        </>
      ) : (
        <div className="finance-form">
          <ol className="os-steps">
            <li>
              In grandOs, open Settings and press <b>Create local backup</b>.
            </li>
            <li>Choose that file here. Its name ends in .sqlite3.</li>
          </ol>
          <label className="os-drop">
            <DatabaseBackup />
            <b>{busy && !found ? busy : 'Choose the backup'}</b>
            <small>A Potato OS backup works here too</small>
            <input
              type="file"
              accept=".sqlite3,.sqlite,.db,.json"
              disabled={Boolean(busy)}
              aria-label="grandOs backup"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                void read(file);
              }}
            />
          </label>
          {found && (
            <>
              {list.length ? (
                <ul className="os-brought">
                  {list.map((one) => (
                    <li key={one}>
                      <Check aria-hidden="true" /> {one}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Everything in that file is here already.</p>
              )}
              {found.skipped > 0 && (
                <p>
                  {many(found.skipped, 'thing')} couldn’t be read and will stay
                  behind.
                </p>
              )}
            </>
          )}
          {wrong && (
            <p role="alert" className="finance-problem">
              {wrong}
            </p>
          )}
          {list.length > 0 && (
            <button
              type="button"
              className="finance-button"
              disabled={Boolean(busy)}
              onClick={() => void bring()}
            >
              {busy || 'Bring them over'}
            </button>
          )}
          <p className="os-credit">
            The file is read on this device. Passwords, documents and private
            links stay in it, unopened.
          </p>
        </div>
      )}
    </OsPanel>
  );
}
