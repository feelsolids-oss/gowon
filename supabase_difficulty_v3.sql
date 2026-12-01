-- ============================================================
-- 진안고원 수호대 — 난이도 체계 개편 (이지 1.0x / 노말 1.8x / 헬 3.2x)
-- 기존 molten -> normal, fallen -> hell 호환 지원
-- Supabase Dashboard → SQL Editor에 붙여넣고 1회 실행
-- ============================================================

CREATE OR REPLACE FUNCTION public.record_battle_score_v2(
  p_map_id text,
  p_diff_id text,
  p_wave integer,
  p_kills integer,
  p_stars smallint,
  p_is_victory boolean,
  p_is_endless boolean,
  p_total_stars integer DEFAULT 0,
  p_cleared_maps integer DEFAULT 0,
  p_play_time_sec integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_profile public.player_profiles%rowtype;
  v_diff text;
  v_diff_mult numeric;
  v_wave integer;
  v_kills integer;
  v_stars smallint;
  v_play_sec integer;
  v_min_play_sec integer;
  v_max_score integer;
  v_score integer;
  v_last_submit timestamptz;
  v_new_total bigint;
  v_new_best integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_profile
  from public.player_profiles
  where user_id = v_uid;

  if not found then
    raise exception 'Player profile not found';
  end if;

  select max(created_at) into v_last_submit
  from public.score_submissions
  where user_id = v_uid;

  if v_last_submit is not null and v_last_submit > now() - interval '6 seconds' then
    raise exception 'SUBMISSION_TOO_FAST';
  end if;

  v_diff := case
    when lower(coalesce(p_diff_id, '')) in ('hell', 'fallen') then 'hell'
    when lower(coalesce(p_diff_id, '')) in ('normal', 'molten') then 'normal'
    else 'easy'
  end;
  v_diff_mult := case v_diff when 'hell' then 3.2 when 'normal' then 1.8 else 1.0 end;
  v_max_score := case v_diff when 'hell' then 160000 when 'normal' then 75000 else 30000 end;

  if coalesce(p_wave, 0) < 1 or coalesce(p_wave, 0) > 200 then
    raise exception 'ABNORMAL_WAVE';
  end if;
  v_wave := p_wave;

  if coalesce(p_kills, -1) < 0 or coalesce(p_kills, 0) > (v_wave * 150 + 200) then
    raise exception 'ABNORMAL_KILLS';
  end if;
  v_kills := p_kills;

  v_stars := greatest(0, least(coalesce(p_stars, 0), 3))::smallint;
  v_play_sec := coalesce(p_play_time_sec, 0);
  v_min_play_sec := case when v_wave <= 1 then 3 else floor(v_wave * 4.0)::integer end;

  if v_play_sec < v_min_play_sec or v_play_sec > 86400 then
    raise exception 'ABNORMAL_PLAY_TIME';
  end if;

  v_score := round(
    (v_wave * 40 * v_diff_mult)
    + (v_kills * 2)
    + (case when coalesce(p_is_victory, false) then 300 * v_diff_mult else 0 end)
    + (v_stars * 150 * v_diff_mult)
  )::integer;

  if v_score < 1 or v_score > v_max_score then
    raise exception 'ABNORMAL_SCORE_EXCEEDED';
  end if;

  insert into public.score_submissions (
    user_id, region_id, school_id, school_name,
    map_id, diff_id, wave, kills, stars,
    is_victory, is_endless, play_time_sec, score
  ) values (
    v_uid, v_profile.region_id, v_profile.school_id, v_profile.school_name,
    coalesce(nullif(trim(p_map_id), ''), 'maisan'),
    v_diff, v_wave, v_kills, v_stars,
    coalesce(p_is_victory, false), coalesce(p_is_endless, false), v_play_sec, v_score
  );

  perform set_config('app.allow_score_update', '1', true);

  update public.player_profiles
  set
    total_score = least(50000000, total_score + v_score),
    best_score = greatest(best_score, v_score),
    best_wave = greatest(best_wave, v_wave),
    total_stars = greatest(total_stars, least(90, greatest(0, coalesce(p_total_stars, 0)))),
    cleared_maps = greatest(cleared_maps, least(10, greatest(0, coalesce(p_cleared_maps, 0)))),
    games_played = games_played + 1,
    updated_at = now()
  where user_id = v_uid
  returning total_score, best_score into v_new_total, v_new_best;

  return jsonb_build_object(
    'score', v_score,
    'total_score', v_new_total,
    'best_score', v_new_best
  );
end;
$function$;
