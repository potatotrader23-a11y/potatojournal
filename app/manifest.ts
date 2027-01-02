import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Potato OS',
    short_name: 'Potato OS',
    description:
      'Your journal, money, reminders, links and games in one place.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#170a31',
    theme_color: '#170a31',
    icons: [
      { src: '/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/app-icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/app-icon-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
