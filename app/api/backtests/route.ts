import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import {
  backtestImagePath,
  backtestReward,
  cleanBacktestDate,
  cleanBacktestTimeframe,
  cleanBacktestVariables,
  cleanResultR,
  parseVariables,
  recordedResultR,
  validateBacktestImage,
} from '@/lib/backtests';

export async function GET() {
  if (!hasSupabaseEnvironment()) {
    return Response.json(
      { error: 'Supabase is not configured' },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const pageSize = 500;
  const query = () =>
    supabase
      .from('backtests')
      .select(
        'id, instrument, timeframe, variables, results, image_path, backtest_date, created_at',
      )
      .eq('user_id', user.id)
      .order('backtest_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false });

  const first = await query().range(0, pageSize - 1);
  if (first.error)
    return Response.json({ error: first.error.message }, { status: 500 });
  const rows = first.data ?? [];
  for (let from = pageSize; rows.length === from; from += pageSize) {
    const { data, error } = await query().range(from, from + pageSize - 1);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    if (!data?.length) break;
    rows.push(...data);
  }
  const signedImages = await Promise.all(
    rows.map(async (row) => {
      if (!row.image_path) return null;
      const { data: signed } = await supabase.storage
        .from('backtest-images')
        .createSignedUrl(row.image_path, 3600);
      return signed?.signedUrl ?? null;
    }),
  );

  return Response.json(
    rows.map((row, index) => ({
      id: row.id,
      instrument: row.instrument,
      timeframe: row.timeframe,
      variables: cleanBacktestVariables(row.variables),
      resultR:
        row.results &&
        typeof row.results === 'object' &&
        'resultR' in row.results
          ? Number(row.results.resultR) || 0
          : 0,
      researchResultR: recordedResultR(row.results),
      imageUrl: signedImages[index],
      backtestDate: row.backtest_date,
      createdAt: row.created_at,
    })),
  );
}

export async function POST(request: Request) {
  if (!hasSupabaseEnvironment()) {
    return Response.json(
      { error: 'Supabase is not configured' },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const formData = await request.formData();
  const variables = parseVariables(formData.get('variables'));
  if (variables === null)
    return Response.json({ error: 'Invalid variables' }, { status: 400 });

  const image = formData.get('image');
  const imageError = validateBacktestImage(image);
  if (imageError) return Response.json({ error: imageError }, { status: 400 });
  const backtestDate = cleanBacktestDate(formData.get('backtestDate'));
  if (!backtestDate)
    return Response.json({ error: 'Invalid backtest date' }, { status: 400 });
  const timeframe = cleanBacktestTimeframe(formData.get('timeframe'));
  if (!timeframe) {
    return Response.json({ error: 'Invalid timeframe' }, { status: 400 });
  }
  const resultR = cleanResultR(timeframe, formData.get('resultR'));
  if (resultR === null) {
    return Response.json(
      {
        error: `Result must be either -1R or +${backtestReward(timeframe)}R`,
      },
      { status: 400 },
    );
  }

  const id = crypto.randomUUID();
  let imagePath: string | null = null;
  if (image instanceof File && image.size > 0) {
    imagePath = backtestImagePath(user.id, image);
    const { error: uploadError } = await supabase.storage
      .from('backtest-images')
      .upload(imagePath, image, { contentType: image.type, upsert: false });
    if (uploadError) {
      return Response.json({ error: uploadError.message }, { status: 500 });
    }
  }

  const { error } = await supabase.from('backtests').insert({
    id,
    user_id: user.id,
    account_id: null,
    instrument: timeframe === 'ES1!' ? 'ES1!' : 'GBPUSD',
    timeframe,
    assumptions: {},
    variables: cleanBacktestVariables(variables),
    results: { resultR },
    backtest_date: backtestDate,
    image_path: imagePath,
  });

  if (error) {
    if (imagePath) {
      await supabase.storage.from('backtest-images').remove([imagePath]);
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ id, status: 'saved' });
}

export async function DELETE(request: Request) {
  if (!hasSupabaseEnvironment()) {
    return Response.json(
      { error: 'Supabase is not configured' },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

  const timeframe = cleanBacktestTimeframe(
    new URL(request.url).searchParams.get('timeframe'),
  );
  if (!timeframe) {
    return Response.json({ error: 'Invalid timeframe' }, { status: 400 });
  }

  const { data, error: findError } = await supabase
    .from('backtests')
    .select('image_path')
    .eq('user_id', user.id)
    .eq('timeframe', timeframe);
  if (findError) {
    return Response.json({ error: findError.message }, { status: 500 });
  }

  const { error: deleteError, count } = await supabase
    .from('backtests')
    .delete({ count: 'exact' })
    .eq('user_id', user.id)
    .eq('timeframe', timeframe);
  if (deleteError) {
    return Response.json({ error: deleteError.message }, { status: 500 });
  }

  const imagePaths = (data ?? [])
    .map((item) => item.image_path)
    .filter((path): path is string => Boolean(path));
  for (let index = 0; index < imagePaths.length; index += 100) {
    await supabase.storage
      .from('backtest-images')
      .remove(imagePaths.slice(index, index + 100));
  }

  return Response.json({ status: 'deleted', count: count ?? 0 });
}
