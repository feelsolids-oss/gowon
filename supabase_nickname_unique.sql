-- ============================================================
-- 진안고원 수호대 — 구 이메일 계정 정리 & 닉네임 중복 방지 마이그레이션
-- Supabase Dashboard → SQL Editor에 붙여넣고 Run 1회 실행
-- ============================================================

-- 1) 기존 feelsolids@naver.com 계정(대성길추풍낙엽 10,448점) 및 종속 데이터 정리
DO $$
DECLARE
  v_old_uid uuid := '290c2087-9f64-4011-80a1-517378fe8638';
BEGIN
  IF to_regclass('public.cheer_messages') IS NOT NULL THEN
    EXECUTE 'DELETE FROM public.cheer_messages WHERE user_id = $1' USING v_old_uid;
  END IF;

  DELETE FROM public.score_submissions WHERE user_id = v_old_uid;
  DELETE FROM public.player_saves WHERE user_id = v_old_uid;
  DELETE FROM public.player_recovery_pins WHERE user_id = v_old_uid;
  DELETE FROM public.player_profiles WHERE user_id = v_old_uid;
  DELETE FROM auth.users WHERE id = v_old_uid AND email = 'feelsolids@naver.com';
END $$;

-- 2) 기존 닉네임 앞뒤 공백 정리
UPDATE public.player_profiles
SET nickname = btrim(nickname)
WHERE nickname <> btrim(nickname);

-- 3) 대소문자·공백 무시 닉네임 고유(UNIQUE) 인덱스 생성
CREATE UNIQUE INDEX IF NOT EXISTS idx_player_profiles_nickname_unique
  ON public.player_profiles (lower(btrim(nickname)));

-- 4) 가입/프로필 수정 전 실시간 닉네임 중복 확인용 RPC
CREATE OR REPLACE FUNCTION public.is_nickname_available(
  p_nickname text,
  p_exclude_user_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    length(btrim(coalesce(p_nickname, ''))) >= 2
    AND NOT EXISTS (
      SELECT 1
      FROM public.player_profiles p
      WHERE lower(btrim(p.nickname)) = lower(btrim(p_nickname))
        AND (p_exclude_user_id IS NULL OR p.user_id <> p_exclude_user_id)
    );
$$;

REVOKE ALL ON FUNCTION public.is_nickname_available(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_nickname_available(text, uuid) TO anon, authenticated;
