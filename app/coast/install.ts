'use client';

import { useSyncExternalStore } from 'react';

type InstallPrompt = Event & { prompt(): Promise<unknown> };
declare global {
  interface Window {
    coastInstall?: InstallPrompt | null;
  }
}

function subscribe(listener: () => void) {
  const installed = () => {
    window.coastInstall = null;
    listener();
  };
  window.addEventListener('coast-install', listener);
  window.addEventListener('appinstalled', installed);
  return () => {
    window.removeEventListener('coast-install', listener);
    window.removeEventListener('appinstalled', installed);
  };
}

function choice() {
  if (window.matchMedia('(display-mode: standalone)').matches) return 'none';
  if (window.coastInstall) return 'prompt';
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return apple ? 'apple' : 'none';
}

/** `prompt` can install now, `apple` needs the Share menu, `none` shows nothing. */
export function useInstallChoice() {
  return useSyncExternalStore(subscribe, choice, () => 'none' as const);
}

export async function installApp() {
  const prompt = window.coastInstall;
  if (!prompt) return;
  window.coastInstall = null;
  await prompt.prompt().catch(() => {});
  window.dispatchEvent(new Event('coast-install'));
}
