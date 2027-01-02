'use client';

import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type SyntheticEvent,
} from 'react';
import {
  Copy,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  hiddenEntries,
  noHiddenEntries,
  watchHiddenEntries,
} from '@/lib/deferred-delete';
import { siteHost, siteName, webAddress, type SavedLink } from '@/lib/os';
import { saveItem, useOs } from '@/lib/os-store';
import { coastFeedback, coastSubmitOrigin } from '../coast/feedback';
import {
  fieldText,
  osDelete,
  OsHeading,
  osNotReady,
  OsPanel,
  osReport,
} from './shared';

/** Neon sign colours. Each site always gets the same one. */
const signs = [
  '#ff4f98',
  '#ffb45e',
  '#ffd23f',
  '#3ff0cf',
  '#7cc4ff',
  '#b79bff',
];

/** A small sign with the first letter. Nothing is fetched from the site. */
export function SiteMark({ link }: { link: Pick<SavedLink, 'title' | 'url'> }) {
  const host = siteHost(link.url);
  let sum = 0;
  for (const letter of host) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  const letter = /[\p{L}\p{N}]/u.exec(link.title)?.[0];
  return (
    <i
      className="os-sign"
      aria-hidden="true"
      style={{ '--sign': signs[sum % signs.length] } as CSSProperties}
    >
      {(letter ?? host[0]).toUpperCase()}
    </i>
  );
}

const keep = async (link: SavedLink, said: () => void) => {
  const failure = await saveItem('link', link);
  if (osReport(failure, () => void keep(link, said))) said();
};

export default function Links() {
  const os = useOs();
  const hidden = useSyncExternalStore(
    watchHiddenEntries,
    hiddenEntries,
    noHiddenEntries,
  );
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<SavedLink | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const links = useMemo(
    () =>
      os.links
        .filter(({ id }) => !hidden.has(id))
        .toSorted(
          (a, b) =>
            Number(b.pinned) - Number(a.pinned) ||
            a.title.localeCompare(b.title),
        ),
    [os.links, hidden],
  );
  const address = webAddress(text);
  const words = text.trim().toLowerCase();
  const shown =
    words && !address
      ? links.filter(({ title, url }) =>
          (title + ' ' + siteHost(url)).toLowerCase().includes(words),
        )
      : links;

  function add(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!address) {
      // Enter opens the site you were searching for.
      if (words && shown.length)
        window.open(shown[0].url, '_blank', 'noopener,noreferrer');
      else field.current?.focus();
      return;
    }
    const twin = links.find(({ url }) => url === address.href);
    if (twin) {
      setText('');
      coastFeedback('undo', 'You already have ' + twin.title, {
        rowId: twin.id,
      });
      return;
    }
    const origin = coastSubmitOrigin(event.nativeEvent);
    const link: SavedLink = {
      id: crypto.randomUUID(),
      title: siteName(address.href),
      url: address.href,
      // The very first one shows what Home can do.
      pinned: !os.links.length,
      createdAt: new Date().toISOString(),
    };
    setText('');
    void keep(link, () =>
      coastFeedback(
        'save',
        link.title + (link.pinned ? ' saved, and pinned to Home' : ' saved'),
        { origin, rowId: link.id },
      ),
    );
  }

  const waitingFor = osNotReady(os.status);
  return (
    <div className="os-app">
      <OsHeading
        title="Links"
        scene="links"
        note={
          links.length
            ? links.length + (links.length === 1 ? ' website' : ' websites')
            : 'Your websites, one tap away'
        }
      />
      {waitingFor ?? (
        <>
          <div className="os-column" data-wide>
            <form className="os-add" onSubmit={add}>
              <input
                ref={field}
                value={text}
                maxLength={4096}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="go"
                aria-label="Find a website, or paste an address to save it"
                placeholder={
                  links.length ? 'Find one, or paste an address' : 'youtube.com'
                }
                onChange={(event) => setText(event.target.value)}
              />
              {(address || !links.length) && (
                <button className="finance-button">Save</button>
              )}
              {!links.length && (
                <p>
                  Paste an address to keep it here. Pin the ones you use most to
                  Home.
                </p>
              )}
            </form>
          </div>
          {words && !address && !shown.length && (
            <p className="os-empty">
              Nothing called “{text.trim()}”. To save a site, paste its address.
            </p>
          )}
          <ul className="os-links">
            {shown.map((link) => (
              <li key={link.id} data-coast-row={link.id}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <SiteMark link={link} />
                  <b>{link.title}</b>
                  <span>{siteHost(link.url)}</span>
                </a>
                {link.pinned && (
                  <span className="os-link-pin">
                    <Pin aria-hidden="true" />
                    <span className="sr-only">Pinned to Home</span>
                  </span>
                )}
                <LinkMenu link={link} edit={() => setEditing(link)} />
              </li>
            ))}
          </ul>
        </>
      )}
      {editing && (
        <EditLink link={editing} links={links} close={() => setEditing(null)} />
      )}
    </div>
  );
}

function LinkMenu({ link, edit }: { link: SavedLink; edit: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className="os-link-more"
            aria-label={'More for ' + link.title}
          />
        }
      >
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuGroup>
          <DropdownMenuItem
            onClick={() =>
              void keep({ ...link, pinned: !link.pinned }, () =>
                coastFeedback(
                  link.pinned ? 'undo' : 'save',
                  link.title +
                    (link.pinned ? ' is off Home' : ' is pinned to Home'),
                ),
              )
            }
          >
            {link.pinned ? <PinOff /> : <Pin />}
            {link.pinned ? 'Take off Home' : 'Pin to Home'}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() =>
              void navigator.clipboard.writeText(link.url).then(
                () => coastFeedback('save', 'Address copied'),
                () => coastFeedback('error', 'Couldn’t copy the address.'),
              )
            }
          >
            <Copy /> Copy address
          </DropdownMenuItem>
          <DropdownMenuItem onClick={edit}>
            <Pencil /> Change
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => osDelete('link', link.id, link.title + ' deleted')}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function EditLink({
  link,
  links,
  close,
}: {
  link: SavedLink;
  links: SavedLink[];
  close: () => void;
}) {
  const first = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState('');
  function save(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const address = webAddress(fieldText(form, 'url'));
    if (!address) return setWrong('That doesn’t look like a website.');
    if (links.some(({ id, url }) => id !== link.id && url === address.href))
      return setWrong('You already have that website.');
    const next = {
      ...link,
      title: fieldText(form, 'title') || siteName(address.href),
      url: address.href,
    };
    close();
    void keep(next, () =>
      coastFeedback('save', next.title + ' saved', { rowId: next.id }),
    );
  }
  return (
    <OsPanel title="Change link" focus={first} close={close}>
      <form className="finance-form" onSubmit={save}>
        <label className="finance-field">
          Name
          <input
            ref={first}
            name="title"
            maxLength={120}
            autoComplete="off"
            defaultValue={link.title}
          />
        </label>
        <label className="finance-field">
          Address
          <input
            name="url"
            required
            maxLength={4096}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            inputMode="url"
            defaultValue={link.url}
          />
        </label>
        {wrong && (
          <p role="alert" className="finance-problem">
            {wrong}
          </p>
        )}
        <button className="finance-button">Save</button>
      </form>
    </OsPanel>
  );
}
