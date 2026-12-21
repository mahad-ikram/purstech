-- ============================================================================
-- PursTech Phase 11: Spotlight v3 (Engine #3) + Long-Form Video Support
-- Safe, idempotent, zero-downtime migration for Supabase SQL Editor.
-- Matches exact live schema from phase6_cinema_director.sql.
-- Preserves BOTH existing engines (cinema_v2 & agency_v7).
-- ============================================================================

-- 1. Expand youtube_template & linkedin_template CHECK constraints on cinema_storyboards
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.cinema_storyboards'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%youtube_template%'
        OR pg_get_constraintdef(oid) ILIKE '%linkedin_template%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.cinema_storyboards DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.cinema_storyboards
  ADD CONSTRAINT cinema_storyboards_youtube_template_check
    CHECK (youtube_template IN ('cinema_v2', 'agency_v7', 'spotlight_v3')),
  ADD CONSTRAINT cinema_storyboards_linkedin_template_check
    CHECK (linkedin_template IN ('cinema_v2', 'agency_v7', 'spotlight_v3'));

-- 2. Add Spotlight v3 & Long-Form metadata columns to cinema_storyboards
ALTER TABLE public.cinema_storyboards
  ADD COLUMN IF NOT EXISTS video_format TEXT NOT NULL DEFAULT 'short'
    CHECK (video_format IN ('short', 'long')),
  ADD COLUMN IF NOT EXISTS style_theme TEXT,
  ADD COLUMN IF NOT EXISTS voice_id TEXT,
  ADD COLUMN IF NOT EXISTS youtube_url TEXT,
  ADD COLUMN IF NOT EXISTS copy_kit_json TEXT;

-- 3. Expand default_youtube_template & default_linkedin_template on cinema_director_settings
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.cinema_director_settings'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%default_youtube_template%'
        OR pg_get_constraintdef(oid) ILIKE '%default_linkedin_template%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.cinema_director_settings DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.cinema_director_settings
  ADD CONSTRAINT cinema_director_settings_default_youtube_template_check
    CHECK (default_youtube_template IN ('auto', 'spotlight_v3', 'cinema_v2', 'agency_v7')),
  ADD CONSTRAINT cinema_director_settings_default_linkedin_template_check
    CHECK (default_linkedin_template IN ('auto', 'spotlight_v3', 'cinema_v2', 'agency_v7'));

ALTER TABLE public.cinema_director_settings
  ADD COLUMN IF NOT EXISTS default_tts_voice TEXT NOT NULL DEFAULT 'Puck'
    CHECK (default_tts_voice IN ('Puck', 'Aoede', 'Fenrir', 'Leda', 'Zephyr', 'Kore')),
  ADD COLUMN IF NOT EXISTS default_video_format TEXT NOT NULL DEFAULT 'short'
    CHECK (default_video_format IN ('short', 'long'));

-- 4. Fast index for 3-system bot routing & anti-repetition history lookups
CREATE INDEX IF NOT EXISTS idx_cinema_storyboards_router_v3
  ON public.cinema_storyboards (status, linkedin_template, video_format, created_at DESC);

-- 5. Confirm RLS remains strictly enabled (service_role bypasses; anon has zero access)
ALTER TABLE public.cinema_director_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cinema_storyboards ENABLE ROW LEVEL SECURITY;

-- 6. Quick verification query (should return 1 row with updated defaults)
SELECT id, approval_mode, default_youtube_template, default_linkedin_template,
       default_tts_voice, default_video_format
FROM public.cinema_director_settings
WHERE id = 'default';
