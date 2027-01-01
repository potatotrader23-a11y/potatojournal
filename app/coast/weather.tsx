import { CoastIcon } from './icons';

export function CoastWeather({ value }: { value: number }) {
  if (value > 0)
    return (
      <span
        className="coast-weather coast-only"
        data-weather="sun"
        aria-hidden="true"
      >
        <CoastIcon name="Win" />
      </span>
    );
  if (value < 0)
    return (
      <span
        className="coast-weather coast-only"
        data-weather="rain"
        aria-hidden="true"
      >
        <CoastIcon name="Loss" />
      </span>
    );
  return (
    <svg
      className="coast-weather coast-only"
      data-weather="cloud"
      viewBox="0 0 40 40"
      aria-hidden="true"
    >
      <path
        d="M9 25C7 18 14 14 18 17C21 10 32 12 32 19C38 19 38 27 33 27H12C10 27 9 26 9 25Z"
        fill="#c3b6ea"
      />
    </svg>
  );
}
