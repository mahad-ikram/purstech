-- =============================================================================
-- PursTech OS — Phase 7 SEO Sentinel v3 Schema Upgrade (Additive & Idempotent)
-- Paste into Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =============================================================================

-- 1. Extend seo_health_snapshots with weighted 0-100 score, breakdown, CWV, transport & drift
alter table public.seo_health_snapshots
  add column if not exists health_score integer not null default 0,
  add column if not exists schema_warnings_count integer not null default 0,
  add column if not exists score_breakdown jsonb not null default '{}'::jsonb,
  add column if not exists cwv_summary jsonb not null default '{}'::jsonb,
  add column if not exists drift_summary jsonb not null default '{}'::jsonb,
  add column if not exists transport_summary jsonb not null default '{}'::jsonb;

-- 2. Persistent Live SEO Drift Baselines (survives ephemeral GitHub Actions runners)
-- Only updated automatically when a URL passes with zero CRITICAL errors.
create table if not exists public.seo_drift_baselines (
  url text primary key,
  snapshot jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Historical Live SEO Drift Events log (CRITICAL / WARNING regressions)
create table if not exists public.seo_drift_events (
  id uuid primary key default gen_random_uuid(),
  url text not null,
  rule text not null,
  severity text not null default 'WARNING', -- CRITICAL | WARNING | INFO
  message text not null,
  old_value text,
  new_value text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_seo_drift_events_created_at
  on public.seo_drift_events (created_at desc);

create index if not exists idx_seo_drift_events_severity
  on public.seo_drift_events (severity, resolved);

-- Enable RLS (Service Role key used by server & GitHub Actions bypasses RLS)
alter table public.seo_drift_baselines enable row level security;
alter table public.seo_drift_events enable row level security;
