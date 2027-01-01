'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { Waves } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { effectsPreference, repaintCoast, skyPreference } from './sky';

const changed = 'coast-settings';

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener('storage', listener);
  };
}

export function saveCoastSetting(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* The choice lasts until the page closes. */
  }
  repaintCoast();
  window.dispatchEvent(new Event(changed));
}

export function useCoastSettings() {
  const effects = useSyncExternalStore(
    subscribe,
    () => (read(effectsPreference) === 'calm' ? 'calm' : 'full'),
    () => 'full',
  );
  const sky = useSyncExternalStore(
    subscribe,
    () => (read(skyPreference) === 'sunset' ? 'sunset' : 'london'),
    () => 'london',
  );
  return { effects, sky };
}

/** Keeps the sky in step with the London clock on every page. */
export function CoastClock() {
  useEffect(() => {
    repaintCoast();
    const timer = window.setInterval(repaintCoast, 60_000);
    const back = () => {
      if (!document.hidden) repaintCoast();
    };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('storage', repaintCoast);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('storage', repaintCoast);
    };
  }, []);
  return null;
}

export function CoastEffectsMenu() {
  const { effects, sky } = useCoastSettings();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="coast-effects-button"
            aria-label={'Effects, ' + effects}
            title="Effects and sky"
          />
        }
      >
        <Waves aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Effects</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={effects}
            onValueChange={(value: string) =>
              saveCoastSetting(effectsPreference, value)
            }
          >
            <DropdownMenuRadioItem value="full">
              Full, everything moves
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="calm">
              Calm, scenes stay still
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sky</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={sky}
            onValueChange={(value: string) =>
              saveCoastSetting(skyPreference, value)
            }
          >
            <DropdownMenuRadioItem value="london">
              Follow London time
            </DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="sunset">
              Always sunset
            </DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
