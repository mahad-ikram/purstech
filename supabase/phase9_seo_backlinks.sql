-- =============================================================================
-- PursTech OS — Phase 9 Off-Site Backlink Verifier & Common Crawl Telemetry
-- Additive migration — safe to re-run (idempotent)
-- Paste into Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =============================================================================

create table if not exists public.seo_backlinks (
  id bigserial primary key,
  source_url text not null unique,
  source_domain text not null,
  target_url text not null default 'https://www.purstech.com/',
  category text not null default 'directory'
    check (category in ('directory', 'article', 'social', 'press', 'partner', 'other')),
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'link_removed', 'lost', 'unverifiable_js', 'error')),
  rel_type text default 'unknown'
    check (rel_type in ('dofollow', 'nofollow', 'ugc', 'sponsored', 'unknown')),
  anchor_text text,
  http_status integer,
  last_checked_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_seo_backlinks_status on public.seo_backlinks (status, created_at desc);

alter table public.seo_backlinks enable row level security;

alter table public.seo_health_snapshots
  add column if not exists backlink_summary jsonb not null default '{}'::jsonb;
