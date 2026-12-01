-- ============================================================
-- 진안고원 수호대 — 랭킹 명예 칭호(honor_title) 글로벌 표시 확장 (선택 SQL)
-- Supabase Dashboard → SQL Editor에 붙여넣고 1회 실행
-- ============================================================

ALTER TABLE public.player_profiles
  ADD COLUMN IF NOT EXISTS honor_title text NOT NULL DEFAULT '';

CREATE OR REPLACE VIEW public.leaderboard_players_alltime AS
SELECT
  user_id,
  nickname,
  region_id,
  school_id,
  school_name,
  best_score,
  total_score,
  best_wave,
  total_stars,
  cleared_maps,
  games_played,
  updated_at,
  honor_title
FROM public.player_profiles
WHERE best_score > 0
ORDER BY best_score DESC, best_wave DESC, total_score DESC, updated_at;

CREATE OR REPLACE VIEW public.leaderboard_players_weekly AS
WITH week_best AS (
  SELECT
    s.user_id,
    max(s.score) AS best_score,
    sum(s.score) AS total_score,
    max(s.wave) AS best_wave,
    count(*)::integer AS games_played,
    max(s.created_at) AS last_played_at
  FROM public.score_submissions s
  WHERE s.created_at >= (date_trunc('week', timezone('Asia/Seoul', now())) AT TIME ZONE 'Asia/Seoul')
  GROUP BY s.user_id
)
SELECT
  w.user_id,
  p.nickname,
  p.region_id,
  p.school_id,
  p.school_name,
  w.best_score,
  w.total_score,
  w.best_wave,
  p.total_stars,
  p.cleared_maps,
  w.games_played,
  w.last_played_at AS updated_at,
  p.honor_title
FROM week_best w
JOIN public.player_profiles p ON p.user_id = w.user_id
WHERE w.best_score > 0
ORDER BY w.best_score DESC, w.best_wave DESC, w.total_score DESC, w.last_played_at;

GRANT SELECT ON public.leaderboard_players_alltime TO anon, authenticated;
GRANT SELECT ON public.leaderboard_players_weekly TO anon, authenticated;
