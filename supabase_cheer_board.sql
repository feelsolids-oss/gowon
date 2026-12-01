-- 진안고원 수호대 — 실시간 진안 응원 한줄 게시판 (cheer_messages) 테이블 & RLS · 1분 쿨타임 가드
-- Supabase Dashboard > SQL Editor 에 붙여넣어 1회 실행하세요.

CREATE TABLE IF NOT EXISTS public.cheer_messages (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (char_length(btrim(nickname)) BETWEEN 1 AND 20),
  region_id text NOT NULL DEFAULT 'jinan_eup',
  school_id text NOT NULL DEFAULT 'none',
  school_name text NOT NULL DEFAULT '',
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 40),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cheer_messages_created_at_idx
  ON public.cheer_messages (created_at DESC);

CREATE INDEX IF NOT EXISTS cheer_messages_user_created_idx
  ON public.cheer_messages (user_id, created_at DESC);

ALTER TABLE public.cheer_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cheer_messages_public_read" ON public.cheer_messages;
CREATE POLICY "cheer_messages_public_read"
  ON public.cheer_messages
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "cheer_messages_auth_insert" ON public.cheer_messages;
CREATE POLICY "cheer_messages_auth_insert"
  ON public.cheer_messages
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "cheer_messages_own_delete" ON public.cheer_messages;
CREATE POLICY "cheer_messages_own_delete"
  ON public.cheer_messages
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.enforce_cheer_message_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  last_ts timestamptz;
BEGIN
  NEW.nickname := left(btrim(regexp_replace(coalesce(NEW.nickname, ''), E'[\\r\\n\\t]+', ' ', 'g')), 20);
  NEW.message := left(btrim(regexp_replace(coalesce(NEW.message, ''), E'[\\r\\n\\t]+', ' ', 'g')), 40);

  IF char_length(NEW.message) < 1 THEN
    RAISE EXCEPTION '응원 메시지를 입력해 주세요.' USING ERRCODE = 'P0001';
  END IF;

  SELECT created_at
    INTO last_ts
    FROM public.cheer_messages
   WHERE user_id = NEW.user_id
   ORDER BY created_at DESC
   LIMIT 1;

  IF last_ts IS NOT NULL AND last_ts > now() - interval '60 seconds' THEN
    RAISE EXCEPTION '도배 방지를 위해 1분 뒤에 다시 응원 한마디를 남길 수 있어요!' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cheer_message_guard ON public.cheer_messages;
CREATE TRIGGER trg_cheer_message_guard
  BEFORE INSERT ON public.cheer_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_cheer_message_guard();

GRANT SELECT ON public.cheer_messages TO anon, authenticated;
GRANT INSERT, DELETE ON public.cheer_messages TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.cheer_messages_id_seq TO authenticated;
