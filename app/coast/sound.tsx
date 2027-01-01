'use client';

import { useEffect, useRef, useState } from 'react';
import { VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { coastSelected } from './clock';
import { makeSound, type CoastSoundCue } from './engine.mjs';
import { CoastIcon } from './icons';

const preference = 'potato-coast-sound';

function remembersSound() {
  try {
    return localStorage.getItem(preference) === 'on';
  } catch {
    return false;
  }
}

function rememberSound(enabled: boolean) {
  try {
    localStorage.setItem(preference, enabled ? 'on' : 'off');
  } catch {
    /* Sound still works for the current page. */
  }
}

export function CoastSound({ className }: { className?: string }) {
  const audio = useRef<ReturnType<typeof makeSound> | null>(null);
  const authorized = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const sound = makeSound();
    audio.current = sound;
    let dialogs = 0;
    let lastTick = 0;
    const active = () => coastSelected() && !document.hidden;
    const suspend = () => sound.rest(!active());
    function play(event: Event) {
      if (active()) sound.play((event as CustomEvent<CoastSoundCue>).detail);
    }
    function mood(event: Event) {
      if (!active()) return;
      const { wet, speed } = (
        event as CustomEvent<{ wet: number; speed: number }>
      ).detail;
      sound.mood(wet, speed);
    }
    function click(event: MouseEvent) {
      if (
        !active() ||
        !(event.target instanceof Element) ||
        event.target.closest('[data-coast-sound]')
      )
        return;
      if (!authorized.current && remembersSound()) {
        authorized.current = true;
        let restored = false;
        try {
          restored = sound.toggle();
        } catch {
          sound.stop();
        }
        setPlaying(restored);
        setUnavailable(!restored);
      }
      if (
        event.target.closest(
          'button, a, [role="menuitem"], [role="menuitemradio"], [role="option"], label:has(input[type="radio"])',
        )
      )
        sound.play('tap');
    }
    function tick(event: Event) {
      if (
        !active() ||
        !(event.target instanceof HTMLInputElement) ||
        event.target.type !== 'range'
      )
        return;
      const now = performance.now();
      if (now - lastTick > 65) {
        sound.play('tick');
        lastTick = now;
      }
    }
    const layers = new MutationObserver(() => {
      if (!active() || !sound.on) return;
      const count = document.querySelectorAll(
        '[data-slot="dialog-content"][data-open], [data-slot="alert-dialog-content"][data-open], [data-slot="sheet-content"][data-open], [data-slot="popover-content"][data-open]',
      ).length;
      if (count !== dialogs) sound.play(count > dialogs ? 'open' : 'shut');
      dialogs = count;
    });
    layers.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-open'],
    });
    const theme = new MutationObserver(() => {
      suspend();
      if (!active()) dialogs = 0;
    });
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    document.addEventListener('visibilitychange', suspend);
    document.addEventListener('coast-sound', play);
    document.addEventListener('coast-mood', mood);
    document.addEventListener('click', click, true);
    document.addEventListener('input', tick, true);
    return () => {
      theme.disconnect();
      layers.disconnect();
      document.removeEventListener('visibilitychange', suspend);
      document.removeEventListener('coast-sound', play);
      document.removeEventListener('coast-mood', mood);
      document.removeEventListener('click', click, true);
      document.removeEventListener('input', tick, true);
      sound.stop();
      audio.current = null;
      authorized.current = false;
    };
  }, []);

  function toggle() {
    const sound = audio.current;
    if (!sound || !coastSelected()) return;
    authorized.current = true;
    let enabled = false;
    try {
      const wanted = !sound.on;
      enabled = sound.toggle();
      setUnavailable(wanted && !enabled);
    } catch {
      sound.stop();
      setUnavailable(true);
    }
    rememberSound(enabled);
    setPlaying(enabled);
    if (enabled) sound.play('tap');
  }

  const label = unavailable
    ? 'Sound unavailable'
    : playing
      ? 'Sound on'
      : 'Sound off';
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={'coast-sound coast-only ' + (className ?? '')}
      data-coast-sound=""
      aria-label={label}
      title={label}
      aria-pressed={playing}
      onClick={toggle}
    >
      {playing ? <CoastIcon name="Sound" /> : <VolumeX aria-hidden="true" />}
      <span>{label}</span>
    </Button>
  );
}
