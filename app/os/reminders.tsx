'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type SyntheticEvent,
} from 'react';
import { Check } from 'lucide-react';
import {
  hiddenEntries,
  noHiddenEntries,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import {
  episodeCode,
  episodeReminder,
  nextEpisodes,
  type Reminder,
} from '@/lib/os';
import { dueNow, waiting } from '@/lib/os-day';
import { saveItem, useOs } from '@/lib/os-store';
import {
  clockText,
  dayOf,
  dayText,
  readReminder,
  untilText,
  whenText,
} from '@/lib/os-words';
import {
  coastFeedback,
  coastNotice,
  coastOrigin,
  coastSubmitOrigin,
} from '../coast/feedback';
import { alertsOn, turnAlerts, watchAlerts } from './alerts';
import {
  fieldText,
  osDelete,
  OsHeading,
  osNotReady,
  OsPanel,
  osReport,
  OsSwitch,
  useMinute,
} from './shared';

const keep = async (item: Reminder, said: () => void) => {
  const failure = await saveItem('reminder', item);
  if (osReport(failure, () => void keep(item, said))) said();
};

export function finishReminder(item: Reminder, from?: HTMLElement) {
  const done = !item.done;
  const origin = coastOrigin(from);
  void keep({ ...item, done }, () =>
    done
      ? coastNotice(
          'save',
          'Done: ' + item.title,
          {
            label: 'Undo',
            run: () => void keep({ ...item, done: false }, () => {}),
          },
          { origin },
        )
      : coastFeedback('undo', 'Back on your list', { origin }),
  );
}

export default function Reminders({ openShows }: { openShows: () => void }) {
  const os = useOs();
  const hidden = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const now = useMinute(true);
  const today = dayOf(now);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [all, setAll] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  const mine = useMemo(
    () => os.reminders.filter(({ id }) => !hidden.has(id)),
    [os.reminders, hidden],
  );
  const groups = useMemo(() => {
    const days = new Map<string, Reminder[]>();
    for (const one of waiting(mine)) {
      const day = one.date < today ? 'late' : one.date;
      days.set(day, [...(days.get(day) ?? []), one]);
    }
    return [...days];
  }, [mine, today]);
  const done = useMemo(
    () =>
      mine
        .filter((one) => one.done)
        .toSorted((a, b) => (b.date + b.time).localeCompare(a.date + a.time)),
    [mine],
  );
  const due = dueNow(mine, today).length;
  const airing = nextEpisodes(
    os.shows.filter(({ id }) => !hidden.has(id)),
    +now,
  )
    .filter(
      ({ show, episode }) =>
        !mine.some(({ id }) => id === episodeReminder(show, episode)),
    )
    .slice(0, 3);
  const read = text.trim() ? readReminder(text, now) : null;

  function add(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!read) return field.current?.focus();
    if (!read.title)
      return coastFeedback('error', 'Write what to remember as well.');
    const origin = coastSubmitOrigin(event.nativeEvent);
    const item: Reminder = {
      ...read,
      title: read.title.slice(0, 140),
      id: crypto.randomUUID(),
      done: false,
      createdAt: new Date().toISOString(),
    };
    setText('');
    void keep(item, () =>
      coastFeedback('save', whenText(item, today) + ': ' + item.title, {
        origin,
        rowId: item.id,
      }),
    );
  }

  const waitingFor = osNotReady(os.status);
  return (
    <div className="os-app">
      <OsHeading
        title="Reminders"
        scene="reminders"
        note={
          os.status !== 'ready'
            ? 'Things to remember'
            : due
              ? due + (due === 1 ? ' thing' : ' things') + ' for today'
              : groups.length
                ? 'Nothing due today'
                : 'Nothing to remember right now'
        }
      />
      {waitingFor ?? (
        <div className="os-column">
          <form className="os-add" onSubmit={add}>
            <input
              ref={field}
              value={text}
              maxLength={180}
              autoComplete="off"
              enterKeyHint="done"
              aria-label="What should you remember?"
              aria-describedby="os-when"
              placeholder="Call the dentist tomorrow 7:30pm"
              onChange={(event) => setText(event.target.value)}
            />
            <button className="finance-button">Add</button>
            <p id="os-when" aria-live="polite">
              {read
                ? whenText(read, today)
                : 'Write it the way you’d say it, with the day and time.'}
            </p>
          </form>

          {groups.map(([day, list]) => (
            <section key={day} className="os-group">
              <h2 data-late={day === 'late' || undefined}>
                {day === 'late' ? 'Late' : dayText(day, today)}
              </h2>
              <ul>
                {list.map((one) => (
                  <Row
                    key={one.id}
                    item={one}
                    when={
                      day === 'late'
                        ? whenText(one, today)
                        : one.time
                          ? clockText(one.time)
                          : ''
                    }
                    edit={setEditing}
                  />
                ))}
              </ul>
            </section>
          ))}

          {airing.length > 0 && (
            <section className="os-group">
              <h2>On TV</h2>
              <ul>
                {airing.map(({ show, episode, at }) => (
                  <li key={show.id} className="os-row">
                    <button
                      type="button"
                      className="os-row-main"
                      onClick={openShows}
                    >
                      <b>
                        {show.name} {episodeCode(episode)}
                      </b>
                      <span>In {untilText(at, +now)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {done.length > 0 && (
            <details className="finance-more os-done">
              <summary>Done ({done.length})</summary>
              <ul>
                {(all ? done : done.slice(0, 20)).map((one) => (
                  <Row
                    key={one.id}
                    item={one}
                    when={whenText(one, today)}
                    edit={setEditing}
                  />
                ))}
              </ul>
              {done.length > 20 && !all && (
                <button
                  type="button"
                  className="finance-quiet"
                  onClick={() => setAll(true)}
                >
                  Show all {done.length}
                </button>
              )}
            </details>
          )}
          <Outside />
        </div>
      )}
      {editing && (
        <EditReminder
          item={editing}
          today={today}
          close={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function Row({
  item,
  when,
  edit,
}: {
  item: Reminder;
  when: string;
  edit: (item: Reminder) => void;
}) {
  return (
    <li
      className="os-row"
      data-coast-row={item.id}
      data-done={item.done || undefined}
    >
      <button
        type="button"
        className="os-tick"
        aria-label={(item.done ? 'Not done yet: ' : 'Done: ') + item.title}
        onClick={(event) => finishReminder(item, event.currentTarget)}
      >
        <Check aria-hidden="true" />
      </button>
      <button
        type="button"
        className="os-row-main"
        aria-label={`Change ${item.title}${when ? ', ' + when : ''}`}
        onClick={() => edit(item)}
      >
        <b>{item.title}</b>
        {when && <span>{when}</span>}
      </button>
    </li>
  );
}

function EditReminder({
  item,
  today,
  close,
}: {
  item: Reminder;
  today: string;
  close: () => void;
}) {
  const title = useRef<HTMLInputElement>(null);
  function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = (name: string) => fieldText(form, name);
    const next = {
      ...item,
      title: text('title'),
      date: text('date') || today,
      time: text('time'),
    };
    close();
    void keep(next, () =>
      coastFeedback('save', whenText(next, today) + ': ' + next.title, {
        rowId: next.id,
      }),
    );
  }
  return (
    <OsPanel title="Change reminder" focus={title} close={close}>
      <form className="finance-form" onSubmit={save}>
        <label className="finance-field">
          What to remember
          <input
            ref={title}
            name="title"
            required
            maxLength={140}
            autoComplete="off"
            defaultValue={item.title}
          />
        </label>
        <div className="finance-pair">
          <label className="finance-field">
            Day
            <input type="date" name="date" required defaultValue={item.date} />
          </label>
          <label className="finance-field">
            <span>
              Time <small>if it has one</small>
            </span>
            <input type="time" name="time" defaultValue={item.time} />
          </label>
        </div>
        <button className="finance-button">Save</button>
        <button
          type="button"
          className="finance-quiet finance-remove"
          onClick={() => {
            close();
            osDelete('reminder', item.id, 'Reminder deleted');
          }}
        >
          Delete
        </button>
      </form>
    </OsPanel>
  );
}

/** Notices outside the page, for when another tab or app is in front. */
function Outside() {
  const on = useSyncExternalStore(watchAlerts, alertsOn, () => false);
  const [note, setNote] = useState('');
  const [can, setCan] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCan('Notification' in window), 0);
    return () => clearTimeout(timer);
  }, []);
  if (!can) return null;
  return (
    <div className="os-outside">
      <OsSwitch
        label="Also tell me outside this tab"
        on={on}
        change={(next) => void turnAlerts(next).then(setNote)}
      />
      <output>
        {note || 'Works while Potato OS is open somewhere on this device.'}
      </output>
    </div>
  );
}
