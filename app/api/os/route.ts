import { openOs, osProblem } from '@/lib/os-db';
import { firstPrefs, type TriviaDay } from '@/lib/os';

/** Everything the apps show. Game files and saves are fetched when played. */
export async function GET(request: Request) {
  try {
    const db = await openOs(request, true);
    if (db instanceof Response) return db;
    const rows: { kind: string; id: string; data: unknown }[] = [];
    const size = 500;
    for (let from = 0; ; from += size) {
      const { data, error } = await db
        .from('os_items')
        .select('kind,id,data')
        .neq('kind', 'save')
        .order('kind')
        .order('id', { ascending: false })
        .range(from, from + size - 1);
      if (error) throw error;
      rows.push(...data);
      if (data.length < size) break;
    }
    const of = (kind: string) =>
      rows.filter((row) => row.kind === kind).map(({ data }) => data);
    return Response.json({
      reminders: of('reminder'),
      links: of('link'),
      shows: of('show'),
      games: of('game'),
      // Newest first: only the last two days can still be played or looked at.
      trivia: (of('trivia') as TriviaDay[]).map((day, index) =>
        index < 2 ? day : { id: day.id, score: day.score },
      ),
      prefs: of('prefs')[0] ?? firstPrefs,
    });
  } catch {
    return osProblem('Could not load your apps.', 500);
  }
}
