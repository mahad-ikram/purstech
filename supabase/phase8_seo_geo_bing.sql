-- =============================================================================
-- PursTech OS — Phase 8 GEO, Agentic & Cannibalization Columns (Additive)
-- Paste into Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =============================================================================

alter table public.seo_health_snapshots
  add column if not exists geo_summary jsonb not null default '{}'::jsonb,
  add column if not exists cannibalization_summary jsonb not null default '[]'::jsonb;
