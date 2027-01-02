import type { ReactNode } from 'react';

// Artwork from design/coast-theme/source/Icons.dc.html.
const icons = {
  Home: {
    color: '#ff4f98',
    fill: 'M7 14L16 6L25 14V27H7Z',
    line: 'M3 17L16 5L29 17M7 14V27H25V14M13 27V19H19V27',
  },
  Reminders: {
    color: '#ffd23f',
    fill: 'M16 5C21 5 23 9 23 14V23H9V14C9 9 11 5 16 5Z',
    line: 'M16 2.5V5M6 23H26M9 23V14C9 9 11 5 16 5S23 9 23 14V23M13 26.5C13.5 28.5 18.5 28.5 19 26.5',
  },
  Links: {
    color: '#2ee6c5',
    fill: 'M14 10L17 7A5.7 5.7 0 0 1 25 15L22 18Z',
    line: 'M14 10L17 7A5.7 5.7 0 0 1 25 15L22 18M18 22L15 25A5.7 5.7 0 0 1 7 17L10 14M12.5 19.5L19.5 12.5',
  },
  Arcade: {
    color: '#ff7a59',
    fill: 'M9 10H23C28 10 29 17 28.5 22C28 26 24 26 22 22H10C8 26 4 26 3.5 22C3 17 4 10 9 10Z',
    line: 'M9 10H23C28 10 29 17 28.5 22C28 26 24 26 22 22H10C8 26 4 26 3.5 22C3 17 4 10 9 10ZM8.5 16H13.5M11 13.5V18.5M20 14.5V14.6M23.5 17.5V17.6',
  },
  Trivia: {
    color: '#ffd23f',
    fill: 'M16 4A12 12 0 1 0 16 28A12 12 0 1 0 16 4Z',
    line: 'M16 4A12 12 0 1 0 16 28A12 12 0 1 0 16 4M12.5 12.5C13 8.5 19.5 8.5 19.5 12.7C19.5 15.5 16 15.5 16 18.5M16 22.5V22.6',
  },
  'TV shows': {
    color: '#8f7bff',
    fill: 'M4 9H28V24H4Z',
    line: 'M4 9H28V24H4ZM11 28H21M11 3L16 9L21 3',
  },
  Overview: {
    color: '#ffd23f',
    fill: 'M9 15A7 7 0 0 1 23 15Z',
    line: 'M3 22C11 22 12 11 16 11S21 22 29 22M8 21V28M16 11V28M24 21V28',
  },
  Journal: {
    color: '#ff4f98',
    fill: 'M16 8C19 5.5 24 5.5 28 7V25C24 23.5 19 23.5 16 26Z',
    line: 'M16 8C13 5.5 8 5.5 4 7V25C8 23.5 13 23.5 16 26C19 23.5 24 23.5 28 25V7C24 5.5 19 5.5 16 8V26',
  },
  '5m backtest': {
    color: '#ff4f98',
    fill: 'M3 17H29L25 23H8Z',
    line: 'M3 17H29L25 23H8ZM11 17L14.5 11H20L23 17M4 28q2 -2.5 4 0t4 0t4 0t4 0t4 0t4 0',
  },
  '15m backtest': {
    color: '#ffd23f',
    fill: 'M17 5C23 9 25.5 14 25 19H17Z',
    line: 'M15 4V19M17 5C23 9 25.5 14 25 19H17ZM15 8C11 12 8 16 8 19H15M4 22H28C26 26 23 27 21 27H11C8 27 5 25 4 22Z',
  },
  'Combined backtest': {
    color: '#2ee6c5',
    fill: 'M3 18H29L25 25H7Z',
    line: 'M3 18H29L25 25H7ZM6 18V10H13V18M17 17C17 14.5 19 14 20.5 14C22 11.5 25 12 26 14.5C27 15 27 16 27 17M4 29q2 -2 4 0t4 0t4 0t4 0t4 0t4 0',
  },
  Analytics: {
    color: '#ffd23f',
    fill: 'M12 9L30 4V15Z',
    line: 'M9.5 13H14.5L16.5 27H7.5ZM9 13V8L12 5L15 8V13M4 27H21',
  },
  'Log trade': {
    color: '#2ee6c5',
    fill: 'M5 16a11 11 0 1 0 22 0a11 11 0 1 0 -22 0',
    line: 'M5 16a11 11 0 1 0 22 0a11 11 0 1 0 -22 0M16 11V21M11 16H21',
  },
  Calendar: {
    color: '#ffd23f',
    fill: 'M10 21A6 6 0 0 1 22 21Z',
    line: 'M5 8H27V27H5ZM11 4V10M21 4V10M5 21H27',
  },
  Weekdays: {
    color: '#2ee6c5',
    fill: 'M16 14C20 16 21 21 20 24C19 27 17 28.500 16 29C15 28.500 13 27 12 24C11 21 12 16 16 14Z',
    line: 'M16 3C21 9 21.500 15 21 20C20.500 25 18 28 16 29C14 28 11.500 25 11 20C10.500 15 11 9 16 3ZM16 3V29M6 8C8 12 8.500 17 7.500 22M26 8C24 12 23.500 17 24.500 22',
  },
  'Monthly heatmap': {
    color: '#ffd23f',
    fill: 'M8 9H13V14H8ZM19 17H24V22H19Z',
    line: 'M4 5H28V27H4ZM8 9H13V14H8ZM19 9H24V14H19ZM8 17H13V22H8ZM19 17H24V22H19Z',
  },
  History: {
    color: '#ff4f98',
    fill: 'M16 16V9A7 7 0 0 1 23 16Z',
    line: 'M6 16A10 10 0 1 1 9 23M6 28V22.5H11.5M16 10V16L20 18',
  },
  Compare: {
    color: '#2ee6c5',
    fill: 'M23 8a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    line: 'M4 26L11 18L16 21L24 10M4 16L12 13L20 19L28 17',
  },
  Win: {
    color: '#ffd23f',
    fill: 'M10 16a6 6 0 1 0 12 0a6 6 0 1 0 -12 0',
    line: 'M10 16a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M16 3V6M16 26V29M3 16H6M26 16H29M6.8 6.8L9 9M23 23L25.2 25.2M25.2 6.8L23 9M9 23L6.8 25.2',
  },
  Loss: {
    color: '#2ee6c5',
    fill: 'M7 18C5 12 11 9 14 11C17 5 26 7 26 13C31 13 31 20 26 20H10C8 20 7 19 7 18Z',
    line: 'M7 18C5 12 11 9 14 11C17 5 26 7 26 13C31 13 31 20 26 20H10C8 20 7 19 7 18ZM11 24L9 28M17 24L15 28M23 24L21 28',
  },
  Drawdown: {
    color: '#ff4f98',
    fill: 'M13 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    line: 'M13 7a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M16 10V28M6 19C6 25 10 28 16 28S26 25 26 19M11 15H21',
  },
  Replay: {
    color: '#ffd23f',
    fill: 'M13 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    line: 'M5 16a11 11 0 1 0 22 0a11 11 0 1 0 -22 0M5.5 13.5C12 11 20 11 26.5 13.5M16 19V27',
  },
  Buy: {
    color: '#2ee6c5',
    fill: 'M10 17a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    line: 'M4 26L13 17L18 21L27 8M20 8H27V15',
  },
  Sell: {
    color: '#ff4f98',
    fill: 'M10 15a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    line: 'M4 6L13 15L18 11L27 24M20 24H27V17',
  },
  Chart: {
    color: '#2ee6c5',
    fill: 'M13 12H19V23H13Z',
    line: 'M8 6V10M8 19V25M16 8V12M16 23V27M24 4V8M24 17V22M5 10H11V19H5ZM13 12H19V23H13ZM21 8H27V17H21Z',
  },
  Screenshot: {
    color: '#2ee6c5',
    fill: 'M11.5 17.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0',
    line: 'M4 10H10L12.5 6H19.5L22 10H28V26H4ZM11.5 17.5a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0',
  },
  'Trade notes': {
    color: '#ffd23f',
    fill: 'M20 4V9H25Z',
    line: 'M7 4H20L25 9V28H7ZM20 4V9H25M11 14H21M11 19H21M11 24H16',
  },
  'Balance settings': {
    color: '#2ee6c5',
    fill: 'M19 13H28V21H19Z',
    line: 'M4 9H25V26H4ZM4 9L20 4V9M19 13H28V21H19Z',
  },
  Edit: {
    color: '#ffd23f',
    fill: 'M21 5L27 11L24 14L18 8Z',
    line: 'M5 27L7 20L21 5L27 11L12 25ZM18 8L24 14',
  },
  Delete: {
    color: '#ff4f98',
    fill: 'M9 9H23L21.5 27H10.5Z',
    line: 'M6 9H26M12 9V5H20V9M9 9L10.5 27H21.5L23 9M14 14V22M18 14V22',
  },
  'All apps': {
    color: '#ff4f98',
    fill: 'M4 4H14V14H4Z',
    line: 'M4 4H14V14H4ZM18 4H28V14H18ZM4 18H14V28H4ZM18 18H28V28H18Z',
  },
  Finance: {
    color: '#ffd23f',
    fill: 'M13 15H19V20H13Z',
    line: 'M5 14V27H27V14M5 14C5 8 9 5 16 5S27 8 27 14ZM5 14H13M19 14H27M13 13H19V20H13Z',
  },
  Workout: {
    color: '#2ee6c5',
    fill: 'M5 10H9V22H5ZM23 10H27V22H23Z',
    line: 'M5 10H9V22H5ZM23 10H27V22H23ZM9 16H23M2 13V19M30 13V19',
  },
  'Date range': {
    color: '#ff4f98',
    fill: 'M10 17H22V22H10Z',
    line: 'M5 8H27V27H5ZM11 4V10M21 4V10M5 13H27M10 17H22V22H10Z',
  },
  Sound: {
    color: '#2ee6c5',
    fill: 'M5 12V20H10L16 25V7L10 12Z',
    line: 'M5 12V20H10L16 25V7L10 12ZM20 12A6 6 0 0 1 20 20M24 8A11.500 11.500 0 0 1 24 24',
  },
  Theme: {
    color: '#ffd23f',
    fill: 'M18.1 11a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0',
    line: 'M16 4A12 12 0 1 0 16 28C18.500 28 19 26 18 24.500C17 22.500 18 21 20 21H23A5 5 0 0 0 28 16C28 9 23 4 16 4ZM10.500 15H10.600M14 9.500H14.100M18.1 11a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0',
  },
  Account: {
    color: '#ff4f98',
    fill: 'M11 11a5 5 0 1 0 10 0a5 5 0 1 0 -10 0',
    line: 'M11 11a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M6 27C6 21 10 19 16 19S26 21 26 27',
  },
  Undo: {
    color: '#2ee6c5',
    fill: 'M18 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    line: 'M11 6L5 12L11 18M5 12H19A7.500 7.500 0 0 1 19 27H11',
  },
} as const;

export type CoastIconName = keyof typeof icons;

export function CoastIcon({
  name,
  fallback,
}: {
  name: CoastIconName;
  fallback?: ReactNode;
}) {
  const { color, fill, line } = icons[name];
  return (
    <>
      {fallback && (
        <span className="coast-icon-fallback" aria-hidden="true">
          {fallback}
        </span>
      )}
      <svg
        className="coast-icon"
        viewBox="0 0 32 32"
        width="18"
        height="18"
        aria-hidden="true"
        focusable="false"
        data-coast-icon={name}
      >
        <path className="coast-icon-fill" d={fill} fill={color} />
        <path
          d={line}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </>
  );
}
