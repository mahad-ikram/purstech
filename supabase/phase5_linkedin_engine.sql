-- =============================================================================
-- PursTech OS — Phase 5: Autonomous LinkedIn Growth Engine Schema
-- Run once inside Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =============================================================================

create table if not exists public.linkedin_posts (
  id uuid primary key default gen_random_uuid(),
  post_date date not null default current_date,
  community text not null,              -- designers|developers|finance_ops|seo_marketers|pdf_office|security_privacy
  format text not null,                 -- carousel_pdf|single_card|video
  hook_style text not null,             -- curiosity_gap|contrarian|time_saved|mistake_fix|checklist
  topic_title text not null,
  tool_slug text not null,
  tool_url text not null,
  blog_url text,
  caption_text text not null,
  first_comment_text text not null,
  hashtags text[] not null default '{}',
  slides_json jsonb not null default '{}'::jsonb,
  drive_file_url text,
  post_urn text unique,
  comment_urn text,
  status text not null default 'draft_ready', -- draft_ready|published|failed
  impressions integer not null default 0,
  clicks integer not null default 0,
  reactions integer not null default 0,
  comments_count integer not null default 0,
  shares_count integer not null default 0,
  engagement_rate numeric(6,4) not null default 0,
  last_metrics_sync_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_linkedin_posts_date on public.linkedin_posts (post_date desc);
create index if not exists idx_linkedin_posts_community on public.linkedin_posts (community, engagement_rate desc);
create index if not exists idx_linkedin_posts_tool_slug on public.linkedin_posts (tool_slug, created_at desc);

alter table public.linkedin_posts enable row level security;

-- Register Department 7: LinkedIn Growth Engine
insert into public.company_departments (id, name, sub_departments, workflow_file, cron_utc, status)
values (
  'linkedin_growth',
  'LinkedIn Growth Engine',
  '6-Community Copywriter, PDF Carousel & Card Renderer, 70/30 Engagement Learner',
  'linkedin-daily-growth.yml',
  'Daily 13:00 UTC',
  'idle'
)
on conflict (id) do update set
  name = excluded.name,
  sub_departments = excluded.sub_departments,
  workflow_file = excluded.workflow_file,
  cron_utc = excluded.cron_utc;

-- Add LinkedIn API daily quota tracking (Community Management Dev Tier = 500 req/day)
insert into public.api_quota_ledger (provider, metric_date, requests_used, tokens_used, daily_limit, status)
values ('linkedin', current_date, 0, 0, 500, 'ok')
on conflict (provider, metric_date) do nothing;

-- Ensure company_settings.enabled_departments includes linkedin_growth = true
update public.company_settings
set enabled_departments = coalesce(enabled_departments, '{}'::jsonb) || '{"linkedin_growth": true}'::jsonb,
    updated_at = now()
where id = 'default'
  and not (coalesce(enabled_departments, '{}'::jsonb) ? 'linkedin_growth');
