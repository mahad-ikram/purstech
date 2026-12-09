-- ============================================================================
-- PursTech Phase 6: Gemini Creative Director + 3-Mode Busy-Proof Autopilot
-- Zero Supabase Storage footprint (JSONB storyboards + 5 TB Google Drive URLs)
-- Safe & idempotent: re-runnable in Supabase SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Global Autopilot & Template Settings (singleton row id = 'default')
CREATE TABLE IF NOT EXISTS public.cinema_director_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  approval_mode TEXT NOT NULL DEFAULT 'smart_window'
    CHECK (approval_mode IN ('smart_window', 'full_autopilot', 'manual_gate')),
  review_window_hours INT NOT NULL DEFAULT 4
    CHECK (review_window_hours BETWEEN 1 AND 48),
  default_youtube_template TEXT NOT NULL DEFAULT 'auto'
    CHECK (default_youtube_template IN ('auto', 'cinema_v2', 'agency_v7')),
  default_linkedin_template TEXT NOT NULL DEFAULT 'auto'
    CHECK (default_linkedin_template IN ('auto', 'cinema_v2', 'agency_v7')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.cinema_director_settings (
  id, approval_mode, review_window_hours, default_youtube_template, default_linkedin_template
)
VALUES ('default', 'smart_window', 4, 'auto', 'auto')
ON CONFLICT (id) DO NOTHING;

-- 2. Gemini Storyboards & Anti-Repetition DNA Queue (0 MB media storage)
CREATE TABLE IF NOT EXISTS public.cinema_storyboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_slug TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (status IN (
      'pending_review',
      'approved',
      'auto_approved',
      'rendering',
      'rendered',
      'skipped',
      'failed'
    )),
  approval_mode_at_creation TEXT NOT NULL DEFAULT 'smart_window',
  auto_approve_at TIMESTAMPTZ NULL,

  -- Platform Template Routing (Gemini recommends, Admin can toggle)
  youtube_template TEXT NOT NULL DEFAULT 'cinema_v2'
    CHECK (youtube_template IN ('cinema_v2', 'agency_v7')),
  linkedin_template TEXT NOT NULL DEFAULT 'cinema_v2'
    CHECK (linkedin_template IN ('cinema_v2', 'agency_v7')),
  template_rationale TEXT NOT NULL DEFAULT '',
  selection_reason TEXT NOT NULL DEFAULT '',

  -- 432-Variant Anti-Repetition DNA (4 arcs x 4 lighting x 3 textures x 3 keys x 3 orbs)
  arc_id TEXT NOT NULL DEFAULT 'show_first',
  lighting_id TEXT NOT NULL DEFAULT 'violet_top_cyan_bot',
  texture_id TEXT NOT NULL DEFAULT 'micro_dots',
  audio_mood TEXT NOT NULL DEFAULT 'dm9_obsidian',
  orb_style TEXT NOT NULL DEFAULT 'liquid_sphere',

  -- Full 8-scene CinemaBlueprint payload consumed by cinema_v2/gemini_director.py
  storyboard_json JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Platform-native Copywriting & CTA Kit
  youtube_title TEXT NOT NULL DEFAULT '',
  youtube_description TEXT NOT NULL DEFAULT '',
  youtube_cta TEXT NOT NULL DEFAULT '',
  linkedin_caption TEXT NOT NULL DEFAULT '',
  linkedin_first_comment TEXT NOT NULL DEFAULT '',

  -- Render & 5 TB Drive Archive Metadata
  ratios TEXT NOT NULL DEFAULT '9x16,1x1',
  drive_url TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cinema_storyboards_created_at
  ON public.cinema_storyboards (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cinema_storyboards_status_due
  ON public.cinema_storyboards (status, auto_approve_at);

CREATE INDEX IF NOT EXISTS idx_cinema_storyboards_tool_slug
  ON public.cinema_storyboards (tool_slug);

-- Row Level Security (service role bypasses RLS; public anon has zero access)
ALTER TABLE public.cinema_director_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cinema_storyboards ENABLE ROW LEVEL SECURITY;
