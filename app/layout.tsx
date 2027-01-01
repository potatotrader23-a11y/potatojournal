import type { Metadata } from 'next';
import { Archivo, Geist, Geist_Mono } from 'next/font/google';
import './workspace.css';
import './workspace-themes.css';
import './workspace-design.css';
import './causeway.css';
import './potato-os.css';
import './coast/coast.css';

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
  title: 'Potato Journal',
  description:
    'An advanced trading journal for deliberate, data-driven performance.',
  icons: {
    icon: '/potatojournal-logo.png',
    apple: '/potatojournal-logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" data-theme="gta-6">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
