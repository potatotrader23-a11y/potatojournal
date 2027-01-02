'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize, Minimize, X } from 'lucide-react';
import { largestSave, readSave, type Game } from '@/lib/os';
import { currentOs, saveGameProgress, saveItem } from '@/lib/os-store';

export type Play = {
  game: Game;
  version: number;
  page: string;
  /** What the game had saved, as JSON. */
  save: string;
  /** Trying a version: nothing it does is kept. */
  trial: boolean;
};

// A game runs in a closed box: no internet, no cookies, nothing of Potato OS.
// Such a box has no storage either, so it gets a small one that we keep for it.
function gameDocument({ page, save }: Play) {
  const policy =
    "default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' data: blob:; style-src 'unsafe-inline' data:; img-src data: blob:; font-src data: blob:; media-src data: blob:; connect-src data: blob:; worker-src blob:";
  const seed = JSON.stringify(save).replace(/</g, '\\u003c');
  return (
    `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>
(()=>{
  const tell=(type,value)=>parent.postMessage({arcade:type,value},'*');
  const box=(seed,save)=>{
    const store=Object.assign(Object.create(null),JSON.parse(seed));
    const sync=()=>save&&save(JSON.stringify(store));
    const api={
      get length(){return Object.keys(store).length},
      getItem(k){return store[k]??null},
      key(n){return Object.keys(store)[n]??null},
      setItem(k,v){store[k]=String(v);sync()},
      removeItem(k){delete store[k];sync()},
      clear(){for(const k of Object.keys(store))delete store[k];sync()}
    };
    return new Proxy(api,{
      get(t,k){return k in t?t[k]:store[k]},
      set(t,k,v){t.setItem(k,v);return true},
      deleteProperty(t,k){t.removeItem(k);return true}
    });
  };
  Object.defineProperty(window,'localStorage',{value:box(${seed},text=>tell('save',text))});
  Object.defineProperty(window,'sessionStorage',{value:box('{}')});
  addEventListener('error',e=>tell('error',String(e.message||'The game stopped').slice(0,180)));
  addEventListener('unhandledrejection',e=>tell('error',String(e.reason).slice(0,180)));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.pointerLockElement)tell('exit','')});
  document.addEventListener('click',e=>{if(e.target.closest?.('a[href]'))e.preventDefault()},true);
})();
</script>` + page
  );
}

export function ArcadePlayer({
  play,
  leave,
}: {
  play: Play;
  leave: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [full, setFull] = useState(false);
  const [note, setNote] = useState('');
  const [closing, setClosing] = useState(false);
  const [srcDoc] = useState(() => gameDocument(play));
  const finish = useRef(() => {});
  // Nothing around the game may ever start it again.
  const left = useRef(leave);
  useLayoutEffect(() => {
    left.current = leave;
  }, [leave]);

  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    const changed = () => {
      setFull(document.fullscreenElement === screen.current);
      frame.current?.focus();
    };
    document.addEventListener('fullscreenchange', changed);
    return () => {
      document.removeEventListener('fullscreenchange', changed);
      dialog.close();
    };
  }, []);

  useEffect(() => {
    const { trial } = play;
    const { id } = play.game;
    let waiting: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let played = 0;
    let since = Date.now();
    let running = !document.hidden;
    let over = false;

    async function keepSave() {
      clearTimeout(timer);
      timer = undefined;
      const save = waiting;
      waiting = null;
      if (save === null) return;
      const failure = await saveGameProgress(id, save);
      if (failure) setNote('Your progress isn’t saved. ' + failure.message);
    }
    const count = () => {
      const now = Date.now();
      if (running) played += Math.max(0, now - since);
      since = now;
      running = !document.hidden;
    };
    async function keepTime() {
      count();
      const seconds = Math.floor(played / 1000);
      const game = currentOs().games.find((one) => one.id === id);
      if (trial || !seconds || !game) return;
      played -= seconds * 1000;
      await saveItem('game', { ...game, seconds: game.seconds + seconds });
    }
    finish.current = () => {
      if (over) return;
      over = true;
      setClosing(true);
      void Promise.all([keepSave(), keepTime()]).then(() => left.current());
    };
    const receive = (event: MessageEvent) => {
      if (
        over ||
        event.source !== frame.current?.contentWindow ||
        event.origin !== 'null'
      )
        return;
      const { arcade, value } = (event.data ?? {}) as Record<string, unknown>;
      if (arcade === 'exit') finish.current();
      if (typeof value !== 'string') return;
      if (arcade === 'error')
        setNote('The game had a problem: ' + value.slice(0, 180));
      if (arcade === 'save' && !trial) {
        if (value.length > largestSave || !readSave(value))
          return setNote('This game tried to save more than 512 KB.');
        waiting = value;
        timer ??= setTimeout(() => void keepSave(), 900);
      }
    };
    const hide = () => {
      if (over) return;
      void keepSave();
      void keepTime();
    };
    const clock = setInterval(() => {
      if (!over) void keepTime();
    }, 60_000);
    window.addEventListener('message', receive);
    window.addEventListener('pagehide', hide);
    document.addEventListener('visibilitychange', count);
    return () => {
      clearInterval(clock);
      window.removeEventListener('message', receive);
      window.removeEventListener('pagehide', hide);
      document.removeEventListener('visibilitychange', count);
      if (!over) hide();
      over = true;
    };
  }, [play]);

  return (
    <dialog
      ref={box}
      className="os-player"
      aria-label={'Playing ' + play.game.title}
      onCancel={(event) => {
        event.preventDefault();
        finish.current();
      }}
    >
      <div ref={screen}>
        <header>
          <strong>{play.game.title}</strong>
          {play.trial && (
            <span>Trying version {play.version}, nothing is saved</span>
          )}
          <button
            type="button"
            aria-label={full ? 'Leave full screen' : 'Full screen'}
            title={full ? 'Leave full screen' : 'Full screen'}
            onClick={() =>
              void (
                full
                  ? document.exitFullscreen()
                  : screen.current!.requestFullscreen()
              ).catch(() => setNote('This browser has no full screen here.'))
            }
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
          <button
            type="button"
            className="os-player-exit"
            disabled={closing}
            onClick={() => finish.current()}
          >
            <X aria-hidden="true" /> {closing ? 'Saving…' : 'Exit'}
          </button>
        </header>
        {note && (
          <p role="alert">
            {note}
            <button type="button" aria-label="Hide" onClick={() => setNote('')}>
              <X />
            </button>
          </p>
        )}
        <iframe
          ref={frame}
          title={play.game.title}
          sandbox="allow-scripts allow-pointer-lock"
          allow="autoplay; gamepad"
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          onLoad={() => frame.current?.focus()}
        />
      </div>
    </dialog>
  );
}
