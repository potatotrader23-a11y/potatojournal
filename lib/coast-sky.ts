// Both functions are also sent to the browser as text, so the page can paint the
// right sky before React starts. Keep each one free of imports and outside names.

export type CoastSky = {
  /** Top of the sky to the horizon. */
  sky: string[];
  sea: string[];
  sun: string;
  cloud: string;
  /** −1 is high in the sky, 0 is on the horizon, 1 is below it. */
  lift: number;
  moon: number;
  /** How dark it is, and how much darker the drive across the bridge makes it. */
  dark: number;
  drive: number;
};

/** The sky at an hour of the day, from 0 to 24. `null` keeps the classic sunset. */
export function coastSkyAt(hour: number | null): CoastSky {
  const night = {
    sky: ['#080b2a', '#131846', '#241f5c', '#43296f', '#70407c'],
    sea: ['#14718b', '#24387a'],
    sun: '#ffb27a',
    cloud: '#a3a9e6',
    lift: 1,
    moon: 1,
    dark: 0.95,
    drive: 0.05,
  };
  const sunset = {
    sky: ['#24105a', '#5a1f9e', '#b02a9c', '#ff5f6d', '#ffc24a'],
    sea: ['#18b9bf', '#3a49a8'],
    sun: '#ffdf7d',
    cloud: '#ffc4e0',
    lift: 0,
    moon: 0,
    dark: 0.25,
    drive: 0.7,
  };
  if (hour === null) return sunset;
  const stops: [number, CoastSky][] = [
    [0, night],
    [4.5, night],
    [
      6,
      {
        sky: ['#1c1552', '#4b2887', '#a3458f', '#f47c88', '#ffc78d'],
        sea: ['#22a3b4', '#4355ab'],
        sun: '#ffd596',
        cloud: '#ffc3d6',
        lift: 0.1,
        moon: 0,
        dark: 0.35,
        drive: 0.1,
      },
    ],
    [
      8.5,
      {
        sky: ['#251f86', '#3c48c4', '#5f86e2', '#ff9fb2', '#ffdc98'],
        sea: ['#1fc5cb', '#2f66bd'],
        sun: '#fff0b0',
        cloud: '#a8c2f7',
        lift: -0.55,
        moon: 0,
        dark: 0,
        drive: 0.1,
      },
    ],
    [
      14,
      {
        sky: ['#21248f', '#3457cf', '#4f9ae6', '#ffa9b0', '#ffe09a'],
        sea: ['#1fcad0', '#2b6dc4'],
        sun: '#fff3bd',
        cloud: '#a8c2f7',
        lift: -0.8,
        moon: 0,
        dark: 0,
        drive: 0.1,
      },
    ],
    [
      16.5,
      {
        sky: ['#291a78', '#5c38b4', '#b452ae', '#ff8a70', '#ffd06c'],
        sea: ['#1cbfc6', '#3557b2'],
        sun: '#ffe794',
        cloud: '#ffd9d2',
        lift: -0.35,
        moon: 0,
        dark: 0.08,
        drive: 0.4,
      },
    ],
    [18.5, sunset],
    [
      20.5,
      {
        sky: ['#150b42', '#381a78', '#74298f', '#bd4785', '#f0846c'],
        sea: ['#178d9f', '#2f3c90'],
        sun: '#ffab72',
        cloud: '#d9a3dc',
        lift: 0.55,
        moon: 0,
        dark: 0.65,
        drive: 0.25,
      },
    ],
    [22, night],
    [24, night],
  ];
  let i = 0;
  while (i < stops.length - 2 && hour >= stops[i + 1][0]) i++;
  const [from, a] = stops[i];
  const [to, b] = stops[i + 1];
  const k = Math.min(1, Math.max(0, (hour - from) / (to - from)));
  const number = (x: number, y: number) => x + (y - x) * k;
  const color = (x: string, y: string) =>
    '#' +
    [1, 3, 5]
      .map((at) =>
        Math.round(
          number(
            parseInt(x.slice(at, at + 2), 16),
            parseInt(y.slice(at, at + 2), 16),
          ),
        )
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  return {
    sky: a.sky.map((stop, at) => color(stop, b.sky[at])),
    sea: a.sea.map((stop, at) => color(stop, b.sea[at])),
    sun: color(a.sun, b.sun),
    cloud: color(a.cloud, b.cloud),
    lift: number(a.lift, b.lift),
    moon: number(a.moon, b.moon),
    dark: number(a.dark, b.dark),
    drive: number(a.drive, b.drive),
  };
}

/** Reads the saved choices and puts the sky and effects level on the page. */
export function paintCoast(
  skyAt: (hour: number | null) => CoastSky,
  now?: Date,
  /** Whose clock the sky follows. Null is the reader's own. */
  zone: string | null = 'Europe/London',
) {
  const root = document.documentElement;
  const saved = (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  root.dataset.effects =
    saved('potato-coast-effects') === 'calm' ? 'calm' : 'full';
  let hour: number | null = null;
  if (saved('potato-coast-sky') !== 'sunset') {
    try {
      const [h, m] = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone ?? undefined,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      })
        .format(now ?? new Date())
        .split(':')
        .map(Number);
      hour = h + m / 60;
    } catch {
      hour = null;
    }
  }
  const sky = skyAt(hour);
  const set = (name: string, value: string | number) =>
    root.style.setProperty('--' + name, String(value));
  sky.sky.forEach((stop, at) => set('sky-' + at, stop));
  sky.sea.forEach((stop, at) => set('sea-' + at, stop));
  set('sun', sky.sun);
  set('sun-lift', sky.lift.toFixed(3));
  set('moon', sky.moon.toFixed(3));
  return sky;
}
