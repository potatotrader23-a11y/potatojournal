import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { acquiredCoverage } from '@/lib/news-research';
import { validateNews } from '@/lib/news-validation';
import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';

export async function GET() {
  if (!hasSupabaseEnvironment())
    return Response.json(
      { error: 'Journal authentication is unavailable.' },
      { status: 503 },
    );
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return Response.json(
      { error: 'Sign in to open News Intelligence.' },
      { status: 401 },
    );

  try {
    const contents = await readFile(
      join(process.cwd(), 'data/research/gbpusd-news.json'),
      'utf8',
    );
    const events: unknown = JSON.parse(contents);
    validateNews(events);
    return Response.json(
      { events, coverage: acquiredCoverage },
      {
        headers: { 'Cache-Control': 'private, no-store' },
      },
    );
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return Response.json(
        {
          code: 'news_file_missing',
          error: 'Historical news has not been imported for this installation.',
        },
        { status: 503 },
      );
    }
    return Response.json(
      { error: 'The historical news file could not be read.' },
      { status: 500 },
    );
  }
}
