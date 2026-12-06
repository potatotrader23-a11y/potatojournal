import { readFile, mkdir, writeFile, rename } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateNews } from '../lib/news-validation.ts';

const source =
  process.argv[2] ??
  join(
    homedir(),
    'Downloads',
    'GBPUSD_News_Data',
    'gbpusd_high_impact_2023_present.json',
  );
const destination = fileURLToPath(
  new URL('../data/research/gbpusd-news.json', import.meta.url),
);
const data = JSON.parse(await readFile(source, 'utf8'));
validateNews(data);
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination + '.tmp', JSON.stringify(data) + '\n');
await rename(destination + '.tmp', destination);
console.log('Imported ' + data.length + ' economic events.');
