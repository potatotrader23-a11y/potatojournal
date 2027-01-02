import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import initSqlJs from 'sql.js';
import { tidyPath, toBase64, unpack } from '../lib/arcade-build.ts';
import { onlyNew, readBackup, readWorkspace } from '../lib/bring-over.ts';
import { isDeck } from '../lib/os.ts';
import { offlineQuestions, readQuestions } from '../lib/trivia.ts';
import {
  readEpisodes,
  readShows,
  seasonNow,
  seasonsOf,
  withSchedule,
} from '../lib/tv.ts';

test('shows and episodes are read, and nothing watched is lost', () => {
  const poster = 'https://static.tvmaze.com/uploads/images/medium/1/2.jpg';
  const [show, other] = readShows([
    {
      show: {
        id: 7,
        name: ' Severance ',
        premiered: '2022-02-18',
        image: { medium: poster },
        genres: ['Drama', 'Thriller', 'Mystery'],
        status: 'Running',
      },
    },
    { show: { id: 8, name: 'Odd', image: { medium: 'https://x.test/a.jpg' } } },
    { show: { id: 'x', name: 'No' } },
    {},
  ]);
  assert.deepEqual(show, {
    id: '7',
    name: 'Severance',
    poster,
    year: '2022',
    status: 'Running',
    genre: 'Drama, Thriller',
  });
  assert.equal(other.poster, '');
  assert.deepEqual(readShows({}), []);
  const episode = (id, season, number, airstamp) => ({
    id,
    season,
    number,
    name: 'n' + id,
    airstamp,
  });
  const first = readEpisodes([
    episode(2, 1, 2, '2022-02-25T00:00:00+00:00'),
    episode(1, 1, 1, '2022-02-18T00:00:00+00:00'),
    episode(1, 1, 1, null),
    episode(3, 2, 1, 'soon'),
    null,
  ]);
  assert.deepEqual(
    first.map(({ id, air }) => [id, air]),
    [
      [2, Date.UTC(2022, 1, 25)],
      [1, Date.UTC(2022, 1, 18)],
      [3, null],
    ],
  );
  assert.equal(readEpisodes({ message: 'no' }), null);
  const before = {
    ...withSchedule(show, first, undefined, 1),
    watched: [1, 2],
  };
  const after = withSchedule(
    show,
    first.filter(({ id }) => id !== 2),
    before,
    2,
  );
  assert.deepEqual(after.watched, [1, 2]);
  assert.deepEqual(
    seasonsOf(after).map(({ episodes }) => episodes.map(({ id }) => id)),
    [[1, 2], [3]],
  );
  assert.equal(seasonNow(after, Date.now()), 2);
  assert.equal(seasonNow({ ...after, watched: [] }, Date.now()), 1);
  assert.equal(seasonNow({ ...after, episodes: [] }, 0), undefined);
});

test('a round of trivia is five good questions, online or not', () => {
  const one = (at) => ({
    category: 'Science%3A%20Nature',
    question: `What%20is%20${at}%3F`,
    correct_answer: 'Yes%20' + at,
    incorrect_answers: ['a', 'b', 'c'],
  });
  const deck = readQuestions({ results: [1, 2, 3, 4, 5].map(one) });
  assert.equal(deck.length, 5);
  deck.forEach(({ category, prompt, options, answer }, at) => {
    assert.equal(category, 'Science: Nature');
    assert.equal(prompt, `What is ${at + 1}?`);
    assert.equal(options[answer], 'Yes ' + (at + 1));
  });
  for (const bad of [null, {}, { results: [] }, { results: [one(1)] }])
    assert.equal(readQuestions(bad), null);
  assert.equal(
    readQuestions({
      results: Array(5).fill({ ...one(1), question: '%E0%A4%A' }),
    }),
    null,
  );
  for (let round = 0; round < 50; round += 1)
    assert.ok(isDeck(offlineQuestions()));
});

test('a game’s ZIP is opened safely', async () => {
  assert.equal(tidyPath('/a/./b/../c'), 'a/c');
  assert.equal(tidyPath('../../x'), 'x');
  const files = await unpack(
    zipSync({
      'my-game/index.html': strToU8('hi'),
      'my-game/src/a.js': strToU8('1'),
      '__MACOSX/my-game/._a': strToU8('x'),
    }),
  );
  assert.deepEqual([...files.keys()], ['index.html', 'src/a.js']);
  for (const bad of ['../out.js', 'a/node_modules/x.js', '.env.local', '/x.js'])
    await assert.rejects(
      unpack(zipSync({ [bad]: strToU8('x'), 'index.html': strToU8('x') })),
      /Leave node_modules/,
    );
  await assert.rejects(unpack(strToU8('not a zip')), /open that ZIP/);
  const bytes = crypto.getRandomValues(new Uint8Array(60_000));
  assert.equal(toBase64(bytes), Buffer.from(bytes).toString('base64'));
});

test('grandOs comes over without the private parts, once', async () => {
  const need = createRequire(import.meta.url);
  const sql = await initSqlJs({
    locateFile: (file) => need.resolve('sql.js/dist/' + file),
  });
  const source = new sql.Database();
  source.run(`
    CREATE TABLE reminders (id TEXT, title TEXT, date TEXT, time TEXT, done INTEGER);
    INSERT INTO reminders VALUES ('r1','Gym','2027-01-05','07:00',0),('r2','Bad','never','',0);
    CREATE TABLE links (id TEXT, title TEXT, url TEXT, pinned INTEGER);
    INSERT INTO links VALUES ('l1','YouTube','https://www.youtube.com/',1),('l2','Mine','https://a.test/',0);
    CREATE TABLE daily_trivia (date TEXT, round TEXT, score INTEGER);
    INSERT INTO daily_trivia VALUES ('2027-01-01','{}',4),('2026-12-31','{}',NULL);
    CREATE TABLE vault (secret TEXT); INSERT INTO vault VALUES ('never read');
    CREATE TABLE arcade_games (id TEXT, title TEXT, genre TEXT, notes TEXT, active INTEGER, favorite INTEGER, lastPlayed INTEGER, plays INTEGER, seconds INTEGER, created INTEGER, save TEXT);
    INSERT INTO arcade_games VALUES ('g1','Racer','Racing','',1,1,5,2,90,1000,'{"a":"1"}');
    CREATE TABLE arcade_versions (game TEXT, version INTEGER, filename TEXT, source BLOB, html TEXT, issue TEXT, note TEXT, created INTEGER);
    INSERT INTO arcade_versions VALUES ('g1',1,'racer.html',x'6869','<p>hi</p>','','',1000);
  `);
  const bytes = source.export();
  const brought = readWorkspace(sql, bytes, '2027-01-02');
  assert.equal(JSON.stringify(brought).includes('never read'), false);
  assert.deepEqual(
    [brought.reminders, brought.links, brought.shows, brought.trivia].map(
      (list) => list.map(({ id }) => id),
    ),
    [['r1'], ['l1', 'l2'], [], ['2027-01-01']],
  );
  assert.equal(brought.skipped, 1);
  const [{ game, save, files }] = brought.games;
  assert.deepEqual(
    [game.title, game.favorite, game.plays, game.seconds, save],
    ['Racer', true, 2, 90, '{"a":"1"}'],
  );
  assert.deepEqual(files(1), {
    source: new Uint8Array([104, 105]),
    html: '<p>hi</p>',
  });
  const mine = {
    reminders: brought.reminders,
    links: [{ ...brought.links[0], id: 'other' }],
    shows: [],
    trivia: [],
    games: [{ ...game, id: 'x', title: 'RACER' }],
  };
  const fresh = onlyNew(brought, mine);
  assert.deepEqual(
    [fresh.reminders, fresh.links, fresh.trivia, fresh.games].map(
      ({ length }) => length,
    ),
    [0, 1, 1, 0],
  );
  brought.close();
  const again = readBackup(
    JSON.stringify({ potatoOs: 1, reminders: mine.reminders, links: [{}] }),
  );
  assert.deepEqual([again.reminders.length, again.skipped], [1, 1]);
  assert.equal(readBackup('{"potatoOs":2}'), null);
  assert.equal(readBackup('hello'), null);
});
