-- =============================================================================
-- PursTech OS — Phase 10: Blog Video Requests Queue (0 MB Supabase Storage)
-- Strict DB-level dedup (tool_slug primary key) + RLS enabled (service-role only)
-- =============================================================================

create table if not exists public.blog_video_requests (
  tool_slug    text primary key,
  blog_slug    text not null,
  tool_name    text not null default '',
  impressions  integer not null default 0,
  status       text not null default 'queued'
               check (status in ('queued', 'rendering', 'published', 'skipped')),
  yt_url       text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists idx_blog_video_requests_status_impr
  on public.blog_video_requests (status, impressions desc);

alter table public.blog_video_requests enable row level security;

-- No anon/authenticated policies: service_role bypasses RLS exclusively.
