import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  badges,
  cleanItem,
  episodeCode,
  firstPrefs,
  nextEpisodes,
  playedFor,
  readSave,
  siteName,
  streakOf,
  webAddress,
} from '../lib/os.ts';
import {
  clockText,
  dayText,
  readReminder,
  untilText,
  whenText,
} from '../lib/os-words.ts';
import { dayLines, dueNow } from '../lib/os-day.ts';
import {
  degrees,
  forecastToday,
  rainfall,
  readCities,
  readForecast,
  skyWords,
} from '../lib/weather.ts';

// Saturday 2 January 2027, 6:52 in the evening.
const now = new Date(2027, 0, 2, 18, 52);
const read = (text) => Object.values(readReminder(text, now)).join(' | ');

test('a reminder is read from plain words', () => {
  for (const [text, want] of [
    [
      'Call the dentist tomorrow 7:30pm',
      'Call the dentist | 2027-01-03 | 19:30',
    ],
    ['call mom', 'Call mom | 2027-01-02 | '],
    ['remind me to pay rent on friday', 'Pay rent | 2027-01-08 | '],
    ['Gym saturday at 7', 'Gym | 2027-01-09 | 07:00'],
    ['Gym monday at 5', 'Gym | 2027-01-04 | 17:00'],
    ['London open Monday 4pm', 'London open | 2027-01-04 | 16:00'],
    ['renew passport jan 5', 'Renew passport | 2027-01-05 | '],
    ['renew passport 5 March 2028', 'Renew passport | 2028-03-05 | '],
    ['taxes jan 1', 'Taxes | 2028-01-01 | '],
    ['dinner tonight', 'Dinner | 2027-01-02 | 20:00'],
    ['dinner tonight at 9', 'Dinner | 2027-01-02 | 21:00'],
    ['run tomorrow morning', 'Run | 2027-01-03 | 09:00'],
    ['stretch in 30 minutes', 'Stretch | 2027-01-02 | 19:22'],
    ['stretch in an hour', 'Stretch | 2027-01-02 | 19:52'],
    ['check oven in 6 hours', 'Check oven | 2027-01-03 | 00:52'],
    ['call bank in 3 days', 'Call bank | 2027-01-05 | '],
    ['review in a week', 'Review | 2027-01-09 | '],
    ['report 2027-02-28 14:05', 'Report | 2027-02-28 | 14:05'],
    ['water plants at 8am', 'Water plants | 2027-01-03 | 08:00'],
    ['movie 8pm', 'Movie | 2027-01-02 | 20:00'],
    ['standup at 9', 'Standup | 2027-01-02 | 21:00'],
    ['lunch at noon', 'Lunch | 2027-01-03 | 12:00'],
    ['day after tomorrow laundry', 'Laundry | 2027-01-04 | '],
    // Words that only look like a time stay in the title.
    ['Buy 2 tickets', 'Buy 2 tickets | 2027-01-02 | '],
    ['Read chapter 12', 'Read chapter 12 | 2027-01-02 | '],
    ['Sunscreen for March trip', 'Sunscreen for March trip | 2027-01-02 | '],
    ['Pay 5m backtest fee', 'Pay 5m backtest fee | 2027-01-02 | '],
    ['Ask about 50% off', 'Ask about 50% off | 2027-01-02 | '],
  ])
    assert.equal(read(text), want, text);
  // The last day of a month, a month on.
  assert.equal(
    readReminder('rent in a month', new Date(2027, 0, 31, 9)).date,
    '2027-02-28',
  );
  assert.equal(readReminder('bad feb 30', now).date, '2027-01-02');
  assert.equal(readReminder('tomorrow', now).title, '');
});

test('dates are said the way people say them', () => {
  const today = '2027-01-02';
  assert.equal(
    whenText({ date: today, time: '19:30' }, today),
    'Today, 7:30 PM',
  );
  assert.equal(whenText({ date: '2027-01-03', time: '' }, today), 'Tomorrow');
  assert.equal(dayText('2027-01-05', today), 'Tuesday');
  assert.equal(dayText('2027-01-20', today), 'Wed, Jan 20');
  assert.equal(dayText('2026-12-30', today), 'Wed, Dec 30');
  assert.equal(dayText('2026-09-30', today), 'Wed, Sep 30, 2026');
  assert.equal(dayText('2027-12-30', today), 'Thu, Dec 30');
  assert.deepEqual(['00:05', '12:00', '13:07'].map(clockText), [
    '12:05 AM',
    '12:00 PM',
    '1:07 PM',
  ]);
  const hour = 3_600_000;
  assert.deepEqual(
    [0, 60_000, 59 * 60_000, hour, 25 * hour, 24 * hour, 72 * hour].map((gap) =>
      untilText(1e12 + gap, 1e12),
    ),
    [
      'now',
      '1 minute',
      '59 minutes',
      '1 hour',
      '1 day 1 hour',
      '1 day',
      '3 days',
    ],
  );
});

test('only real web addresses become links', () => {
  for (const [typed, want] of [
    ['tradingview.com', 'https://tradingview.com/'],
    ['http://localhost:3000/x', 'http://localhost:3000/x'],
    ['HTTPS://Example.com/A?b=1#c', 'https://example.com/A?b=1#c'],
    ['192.168.1.1:8080', 'https://192.168.1.1:8080/'],
  ])
    assert.equal(webAddress(typed)?.href, want);
  for (const typed of [
    'hello',
    'two words.com',
    'javascript:alert(1)',
    'data:text/html,x',
    'https://user:pass@example.com',
    'mailto:a@b.com',
    '.com',
    'a..com',
    '3.14',
    '',
  ])
    assert.equal(webAddress(typed), null, typed);
  assert.deepEqual(
    [
      'https://www.tradingview.com/chart',
      'https://mail.google.com/',
      'https://news.bbc.co.uk/x',
      'http://localhost:3000/',
      'http://10.0.0.1/',
    ].map(siteName),
    ['TradingView', 'Google', 'Bbc', 'localhost', '10.0.0.1'],
  );
});

test('nothing odd is saved', () => {
  const reminder = {
    title: ' Pay ',
    date: '2027-01-05',
    time: '',
    done: 1,
    x: 1,
  };
  const saved = cleanItem('reminder', 'a', reminder);
  assert.deepEqual(
    [saved.title, saved.done, 'x' in saved, saved.time],
    ['Pay', false, false, ''],
  );
  for (const bad of [
    { ...reminder, title: ' ' },
    { ...reminder, date: '2027-02-30' },
    { ...reminder, time: '25:00' },
  ])
    assert.equal(typeof cleanItem('reminder', 'a', bad), 'string');
  assert.equal(typeof cleanItem('reminder', '../a', reminder), 'string');
  assert.equal(
    typeof cleanItem('link', 'a', { title: '', url: 'javascript:1' }),
    'string',
  );
  assert.equal(cleanItem('link', 'a', { title: '', url: 'x.com' }).title, 'X');
  const show = {
    name: 'Show',
    poster: '',
    year: '2020',
    status: 'Running',
    genre: 'Drama',
    updated: 1,
    episodes: [{ id: 1, season: 1, number: 1, name: 'One', air: null, z: 1 }],
    watched: [1, 1, 9],
  };
  assert.deepEqual(cleanItem('show', '7', show).watched, [1]);
  assert.equal('z' in cleanItem('show', '7', show).episodes[0], false);
  for (const bad of [
    { ...show, poster: 'https://evil.example/x.png' },
    { ...show, episodes: [...show.episodes, ...show.episodes] },
  ])
    assert.equal(typeof cleanItem('show', '7', bad), 'string');
  assert.equal(readSave('{"a":"1"}').a, '1');
  for (const bad of ['[]', '{"a":1}', 'x', 'null'])
    assert.equal(readSave(bad), null);
  const prefs = cleanItem('prefs', 'home', {
    name: 'Jo',
    pip: { shade: 'constructor', name: '', treats: -1 },
  });
  assert.deepEqual(prefs, { ...firstPrefs, name: 'Jo' });
});

test('a round is scored by the server too, and streaks count back', () => {
  const deck = [0, 1, 2, 3, 0].map((answer, at) => ({
    category: 'c',
    prompt: 'q' + at,
    options: ['a', 'b', 'c', 'd'],
    answer,
  }));
  const day = (answers) =>
    cleanItem('trivia', '2027-01-02', { deck, answers, score: 5 }).score;
  assert.equal(day([0, 1, 2, 3, 1]), 4);
  assert.equal(day([0, 1]), null);
  const days = ['2027-01-02', '2027-01-01', '2026-12-31', '2026-12-29'].map(
    (id) => ({ id, score: 3 }),
  );
  assert.equal(streakOf(days, '2027-01-02'), 3);
  assert.equal(streakOf(days, '2027-01-03'), 3);
  assert.equal(streakOf(days, '2027-01-04'), 0);
  assert.equal(streakOf([{ id: '2027-01-02', score: null }], '2027-01-02'), 0);
});

test('the next episode, playing time and badges', () => {
  const episode = (id, air) => ({ id, season: 2, number: id, name: 'n', air });
  const shows = [
    {
      name: 'Late',
      episodes: [episode(1, 50), episode(3, 900), episode(2, 400)],
    },
    { name: 'Soon', episodes: [episode(4, 200), episode(5, null)] },
    { name: 'Over', episodes: [episode(6, 10)] },
  ];
  assert.deepEqual(
    nextEpisodes(shows, 100).map(({ show, at }) => [show.name, at]),
    [
      ['Soon', 200],
      ['Late', 400],
    ],
  );
  assert.equal(episodeCode(episode(4, 1)), 'S02E04');
  assert.equal(episodeCode({ season: 0, number: null }), 'S00');
  assert.deepEqual([40, 90, 3700].map(playedFor), [
    '40 sec',
    '1 min',
    '1 h 1 min',
  ]);
  const game = { plays: 1, seconds: 3600, versions: [1, 2] };
  assert.equal(badges([]).filter(({ done }) => done).length, 0);
  assert.equal(badges([game]).filter(({ done }) => done).length, 4);
});

test('home says the three most pressing things', () => {
  const today = '2027-01-02';
  const at = +now;
  const reminder = (id, date, time = '', done = false) => ({
    id,
    title: id,
    date,
    time,
    done,
    createdAt: '2027-01-01T00:00:00Z',
  });
  const bill = (name, dueDay) => ({
    id: name,
    name,
    amount: 1850,
    dueDay,
    kind: 'Bill',
  });
  const london = { title: 'London opens Monday', detail: '4:00 PM your time' };
  const base = {
    today,
    now: at,
    reminders: [],
    bills: [],
    entries: [],
    shows: [],
    london,
    trades: false,
  };
  const titles = (more) =>
    dayLines({ ...base, ...more }).map(({ title }) => title);
  assert.deepEqual(titles({}), ['London opens Monday']);
  assert.deepEqual(
    titles({
      reminders: [
        reminder('Soon', '2027-01-04'),
        reminder('Any time', today),
        reminder('Seven', today, '19:00'),
        reminder('Late', '2026-12-30', '09:00'),
        reminder('Did it', today, '', true),
      ],
      bills: [bill('Water', 28), bill('Electric bill', 5)],
    }),
    ['Late', 'Seven', 'Electric bill'],
  );
  const [line] = dayLines({
    ...base,
    reminders: [reminder('Late', '2027-01-01')],
  });
  assert.deepEqual([line.late, line.detail], [true, 'Yesterday']);
  // Paid this month, so it is not mentioned.
  const paid = [
    {
      id: 'e',
      kind: 'bill',
      billId: 'Electric bill',
      date: '2027-01-01',
      amount: 1850,
    },
  ];
  assert.deepEqual(
    titles({ bills: [bill('Electric bill', 3)], entries: paid }),
    ['London opens Monday'],
  );
  // On a trading day London comes before things later in the week.
  const later = { reminders: [reminder('Soon', '2027-01-04')] };
  assert.deepEqual(titles({ ...later, trades: true }), [
    'London opens Monday',
    'Soon',
  ]);
  assert.deepEqual(titles(later), ['Soon', 'London opens Monday']);
  const show = {
    id: '1',
    name: 'Severance',
    episodes: [{ id: 1, season: 3, number: 1, name: '', air: at + 7.2e6 }],
    watched: [],
  };
  const [first] = dayLines({ ...base, shows: [show], trades: false });
  assert.deepEqual(
    [first.title, first.detail],
    ['Severance S03E01', 'In 2 hours'],
  );
  assert.deepEqual(
    dueNow([reminder('a', '2027-01-03'), reminder('b', today)], today).map(
      ({ id }) => id,
    ),
    ['b'],
  );
});

test('the forecast is checked before it paints the sky', () => {
  const city = {
    name: 'Manila',
    region: '',
    latitude: 14.6042,
    longitude: 120.9822,
  };
  const day = [1_800_000_000, 1_800_086_400];
  const data = {
    timezone: 'Asia/Manila',
    current: { temperature_2m: 27.4, weather_code: 61, wind_speed_10m: 9 },
    daily: {
      time: day,
      sunrise: day,
      sunset: day,
      temperature_2m_max: [32, 33],
      temperature_2m_min: [25, 26],
      weather_code: [61, 3],
    },
  };
  const forecast = readForecast(data, city, 5);
  assert.deepEqual(
    [forecast.place, forecast.temp, forecast.days.length],
    ['14.60,120.98', 27.4, 2],
  );
  assert.equal(forecastToday(forecast, 1_800_090_000_000).high, 33);
  for (const bad of [
    null,
    {},
    { ...data, timezone: 'Nowhere/Land' },
    { ...data, current: {} },
  ])
    assert.equal(readForecast(bad, city, 5), null);
  assert.deepEqual(
    [0, 2, 45, 53, 63, 75, 81, 86, 96].map((code) => skyWords(code)[0]),
    ['clear', 'cloud', 'fog', 'rain', 'rain', 'snow', 'rain', 'snow', 'storm'],
  );
  assert.deepEqual([3, 63, 99].map(rainfall), [0, -1, -2]);
  assert.deepEqual(
    [degrees(27.4, false), degrees(27.4, true), degrees(-0.2, false)],
    ['27°', '81°', '0°'],
  );
  assert.deepEqual(
    readCities({
      results: [
        {
          name: 'Manila',
          admin1: 'Metro Manila',
          country: 'Philippines',
          latitude: 14.6,
          longitude: 121,
        },
        { name: 'x' },
      ],
    }).map(({ region }) => region),
    ['Metro Manila, Philippines'],
  );
  assert.deepEqual(readCities({}), []);
});
