import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { grossUsd, journalSetup } from '@/lib/causeway';
import { joinPlan, readPlanAnswer, splitPlan } from '@/lib/plan';
import {
  cleanTradeDate,
  cleanTradeNumber,
  cleanTradeTime,
  cleanTradeTimeframe,
  tradeImagePath,
  validateTradeImage,
} from '@/lib/trades';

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
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from('trades')
      .select('*')
      .eq('user_id', user.id)
      .order('trade_date', { ascending: false })
      .order('trade_time', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) return Response.json({ error: error.message }, { status: 500 });
    rows.push(...data);
    if (data.length < pageSize) break;
  }
  const signedImages = await Promise.all(
    rows.map(async (row) => {
      const paths = [row.image_path, row.post_image_path];
      return Promise.all(
        paths.map(async (path) => {
          if (!path) return null;
          const { data: signed } = await supabase.storage
            .from('trade-images')
            .createSignedUrl(path, 3600);
          return signed?.signedUrl ?? null;
        }),
      );
    }),
  );

  return Response.json(
    rows.map((row, index) => ({
      id: row.id,
      instrument: row.instrument,
      session: row.session,
      timeframe: row.timeframe,
      tradeDate: row.trade_date,
      tradeTime: String(row.trade_time).slice(0, 5),
      direction: row.direction,
      setup: journalSetup(row.setup),
      stopPips: row.stop_pips == null ? null : Number(row.stop_pips),
      resultPips: row.result_pips == null ? null : Number(row.result_pips),
      pnlUsd: row.pnl_usd == null ? null : Number(row.pnl_usd),
      entryPrice: row.entry_price === null ? null : Number(row.entry_price),
      stopLoss: row.stop_loss === null ? null : Number(row.stop_loss),
      lotSize: row.lot_size === null ? null : Number(row.lot_size),
      exitPrice: row.exit_price === null ? null : Number(row.exit_price),
      resultR: Number(row.result_r),
      maePips: row.mae_pips === null ? null : Number(row.mae_pips),
      ...splitPlan(row.notes),
      imageUrl: signedImages[index][0],
      postImageUrl: signedImages[index][1],
      outcome: row.outcome,
      completedAt: row.completed_at,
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
  const direction = formData.get('direction');
  const tradeDate = cleanTradeDate(formData.get('tradeDate'));
  const tradeTime = cleanTradeTime(formData.get('tradeTime'));
  const timeframe = cleanTradeTimeframe(formData.get('timeframe'));
  const rawSetup = formData.get('setup');
  const setup = journalSetup(rawSetup);
  const detailed =
    formData.get('entryMode') === 'open' ||
    formData.get('entryMode') === 'closed';
  const closed = formData.get('entryMode') === 'closed';
  const rawStop = formData.get('stopPips');
  const rawLots = formData.get('lots');
  const stopPips = cleanTradeNumber(rawStop, { positive: true, limit: 10000 });
  const lots = cleanTradeNumber(rawLots, { positive: true, limit: 10000 });
  const resultPips = closed
    ? cleanTradeNumber(formData.get('resultPips'), { limit: 10000 })
    : null;
  const result =
    resultPips === null || stopPips === null
      ? 0
      : Math.round((resultPips / stopPips) * 100) / 100;
  const outcome = closed
    ? result > 0
      ? 'Win'
      : result < 0
        ? 'Loss'
        : 'Breakeven'
    : null;
  const rawNotes = formData.get('notes');
  const notes = joinPlan(
    typeof rawNotes === 'string' ? rawNotes.trim() : '',
    closed ? readPlanAnswer(formData.get('followedPlan')) : null,
  );
  if (notes === null)
    return Response.json(
      { error: 'Your notes are too long. Shorten them a little.' },
      { status: 400 },
    );

  if (direction !== 'Buy' && direction !== 'Sell') {
    return Response.json({ error: 'Choose Buy or Sell' }, { status: 400 });
  }
  if (!tradeDate || !tradeTime) {
    return Response.json(
      { error: 'Enter a valid date and 24-hour time' },
      { status: 400 },
    );
  }
  if (!timeframe) {
    return Response.json(
      { error: 'Choose the 5m or 15m strategy' },
      { status: 400 },
    );
  }
  if (rawSetup && !setup)
    return Response.json({ error: 'Choose a valid setup' }, { status: 400 });
  if (
    detailed &&
    ((rawStop && (stopPips === null || stopPips < 0.01)) ||
      (rawLots && (lots === null || lots < 0.01)))
  ) {
    return Response.json(
      { error: 'Enter a valid stop in pips and a valid lot size' },
      { status: 400 },
    );
  }
  if (
    closed &&
    (resultPips === null || stopPips === null || Math.abs(result) > 100)
  ) {
    return Response.json(
      {
        error:
          'Enter the pips and stop distance for a result between -100R and +100R',
      },
      { status: 400 },
    );
  }
  const image = formData.get('image');
  const imageError = validateTradeImage(image);
  if (imageError) return Response.json({ error: imageError }, { status: 400 });

  const id = crypto.randomUUID();
  let imagePath: string | null = null;
  if (image instanceof File && image.size > 0) {
    imagePath = tradeImagePath(user.id, image);
    const { error: uploadError } = await supabase.storage
      .from('trade-images')
      .upload(imagePath, image, { contentType: image.type, upsert: false });
    if (uploadError) {
      return Response.json({ error: uploadError.message }, { status: 500 });
    }
  }

  const { error } = await supabase.from('trades').insert({
    id,
    user_id: user.id,
    account_id: null,
    instrument: 'GBPUSD',
    session: 'London',
    timeframe,
    trade_date: tradeDate,
    trade_time: tradeTime,
    direction,
    entry_price: null,
    stop_loss: null,
    lot_size: detailed ? lots : null,
    exit_price: null,
    result_r: result,
    pnl: 0,
    notes,
    image_path: imagePath,
    ...(detailed || setup ? { setup, stop_pips: stopPips } : {}),
    ...(closed
      ? {
          result_pips: resultPips,
          pnl_usd:
            lots === null || resultPips === null
              ? null
              : grossUsd(resultPips, lots),
          outcome,
          completed_at: new Date().toISOString(),
        }
      : {}),
  });

  if (error) {
    if (imagePath) {
      await supabase.storage.from('trade-images').remove([imagePath]);
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ id, status: 'saved' });
}
