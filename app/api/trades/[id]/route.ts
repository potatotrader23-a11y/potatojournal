import { createClient, hasSupabaseEnvironment } from '@/lib/supabase/server';
import { grossUsd, journalSetup } from '@/lib/causeway';
import { joinPlan, readPlanAnswer, splitPlan } from '@/lib/plan';
import {
  cleanTradeNumber,
  tradeImagePath,
  validateTradeImage,
} from '@/lib/trades';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;
  const { data: trade, error: findError } = await supabase
    .from('trades')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (findError)
    return Response.json({ error: findError.message }, { status: 500 });
  if (!trade)
    return Response.json({ error: 'Trade not found' }, { status: 404 });

  const formData = await request.formData();
  if (formData.get('intent') === 'setup') {
    const raw = formData.get('setup');
    const setup = journalSetup(raw);
    if (raw && !setup)
      return Response.json({ error: 'Choose a valid setup' }, { status: 400 });
    const { error } = await supabase
      .from('trades')
      .update({ setup })
      .eq('id', id)
      .eq('user_id', user.id);
    return error
      ? Response.json({ error: error.message }, { status: 500 })
      : Response.json({ setup });
  }
  const resultR = cleanTradeNumber(formData.get('resultR'), { limit: 100 });
  const reward = trade.timeframe === '15m' ? 3 : 2;
  const maePips =
    resultR === -1
      ? null
      : cleanTradeNumber(formData.get('maePips'), { limit: 100000 });
  const rawNotes = formData.get('notes');
  const notes = joinPlan(
    typeof rawNotes === 'string' ? rawNotes.trim() : '',
    formData.has('followedPlan')
      ? readPlanAnswer(formData.get('followedPlan'))
      : splitPlan(trade.notes).followedPlan,
  );
  if (notes === null)
    return Response.json(
      { error: 'Your notes are too long. Shorten them a little.' },
      { status: 400 },
    );
  if (
    (resultR !== -1 && resultR !== reward) ||
    (resultR === reward && (maePips === null || maePips < 0))
  ) {
    return Response.json(
      {
        error: `Choose -1R or +${reward}R and enter a valid MAE for wins`,
      },
      { status: 400 },
    );
  }
  const outcome = resultR === reward ? 'Win' : 'Loss';
  const estimatedPips =
    trade.stop_pips != null && trade.lot_size != null
      ? Math.round(Number(trade.stop_pips) * resultR * 100) / 100
      : null;

  const postImage = formData.get('postImage');
  const imageError = validateTradeImage(postImage);
  if (imageError) return Response.json({ error: imageError }, { status: 400 });

  let nextPostImagePath = trade.post_image_path as string | null;
  if (postImage instanceof File && postImage.size > 0) {
    nextPostImagePath = tradeImagePath(user.id, postImage);
    const { error: uploadError } = await supabase.storage
      .from('trade-images')
      .upload(nextPostImagePath, postImage, {
        contentType: postImage.type,
        upsert: false,
      });
    if (uploadError) {
      return Response.json({ error: uploadError.message }, { status: 500 });
    }
  }

  const { error } = await supabase
    .from('trades')
    .update({
      outcome,
      result_r: resultR,
      ...(estimatedPips === null
        ? {}
        : {
            result_pips: estimatedPips,
            pnl_usd: grossUsd(estimatedPips, Number(trade.lot_size)),
          }),
      mae_pips: maePips,
      notes,
      post_image_path: nextPostImagePath,
      completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) {
    if (nextPostImagePath && nextPostImagePath !== trade.post_image_path) {
      await supabase.storage.from('trade-images').remove([nextPostImagePath]);
    }
    return Response.json({ error: error.message }, { status: 500 });
  }

  if (trade.post_image_path && trade.post_image_path !== nextPostImagePath) {
    await supabase.storage.from('trade-images').remove([trade.post_image_path]);
  }
  return Response.json({ status: 'completed' });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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

  const { id } = await params;
  const { data: trade, error: findError } = await supabase
    .from('trades')
    .select('id, image_path, post_image_path')
    .eq('id', id)
    .maybeSingle();
  if (findError)
    return Response.json({ error: findError.message }, { status: 500 });
  if (!trade)
    return Response.json({ error: 'Trade not found' }, { status: 404 });

  const { error } = await supabase.from('trades').delete().eq('id', id);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const imagePaths = [trade.image_path, trade.post_image_path].filter(
    (path): path is string => Boolean(path),
  );
  if (imagePaths.length) {
    await supabase.storage.from('trade-images').remove(imagePaths);
  }
  return Response.json({ status: 'deleted' });
}
