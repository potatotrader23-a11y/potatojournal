import type { Metadata, Viewport } from 'next';
import { Archivo, Geist, Geist_Mono } from 'next/font/google';
import { coastSkyAt, paintCoast } from '@/lib/coast-sky';
import { CoastClock } from './coast/settings';
import './workspace.css';
import './workspace-themes.css';
import './workspace-design.css';
import './causeway.css';
import './potato-os.css';
import './coast/coast.css';
import './finance.css';
import './journal-review.css';
import './coast/bottle.css';
import './coast/session.css';
import './coast/city.css';
import './coast/panorama.css';
import './coast/wheel.css';
import './os/os.css';
import './journal-start.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const archivo = Archivo({
  variable: '--font-archivo',
  subsets: ['latin'],
  axes: ['wdth'],
  preload: false,
});

export const metadata: Metadata = {
  title: 'Potato OS',
  description: 'Your journal, money, reminders, links and games in one place.',
  icons: {
    icon: '/potatojournal-logo.png',
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Potato OS',
    statusBarStyle: 'black',
  },
};

export const viewport: Viewport = { themeColor: '#170a31' };

// Runs while the page is still loading, so the first thing drawn is already the
// right sky. It also keeps the browser's install offer until someone asks for it.
const beforePaint =
  // Home shows the reader's own sky, the journal shows London's.
  `(${paintCoast.toString()})(${coastSkyAt.toString()},undefined,/^#?(apps)?$/.test(location.hash)?null:undefined);` +
  `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.coastInstall=e;dispatchEvent(new Event('coast-install'))});`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="dark"
      data-theme="gta-6"
      data-effects="full"
      suppressHydrationWarning
    >
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} antialiased`}
      >
        <script dangerouslySetInnerHTML={{ __html: beforePaint }} />
        <CoastClock />
        {children}
      </body>
    </html>
  );
}
