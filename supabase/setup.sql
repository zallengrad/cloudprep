-- ============================================================================
-- Supabase Setup Script: Auth Trigger & Row Level Security (RLS)
-- Jalankan setelah `npm run db:push` atau migrasi Drizzle di Supabase SQL Editor.
-- ============================================================================

-- 1. Trigger sinkronisasi auth.users -> public.app_user
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.app_user (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, public.app_user.full_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill user yang mungkin sudah terdaftar sebelumnya
INSERT INTO public.app_user (id, email, full_name)
SELECT
  id,
  email,
  COALESCE(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', split_part(email, '@', 1))
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 2. Aktifkan Row Level Security (RLS) di seluruh tabel publik
-- Tanpa policy SELECT untuk role `anon` maupun `authenticated`,
-- sehingga kunci jawaban (`option.is_correct`, `option_text.why`, dll.)
-- tidak dapat diakses langsung via PostgREST. Semua akses data melalui
-- server-side Drizzle ORM di Next.js Route Handlers / Server Components.
ALTER TABLE public.domain ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tag ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_tag ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_text ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.option ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.option_text ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_session ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_question_stat ENABLE ROW LEVEL SECURITY;

-- Cabut akses langsung dari role anon untuk keamanan ekstra
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
