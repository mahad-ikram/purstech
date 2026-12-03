-- =============================================================================
-- PursTech OS — Phase 1 Database Schema (8 Tables)
-- Run once inside Supabase Dashboard -> SQL Editor -> New Query -> Run
-- =============================================================================

-- 1. Virtual Company Departments
create table if not exists public.company_departments (
  id text primary key,
  name text not null,
  sub_departments text not null,
  workflow_file text not null,
  cron_utc text not null,
  status text not null default 'idle',
  last_run_at timestamptz,
  last_result text,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 2. Autonomous Task & PR Pipeline
create table if not exists public.company_tasks (
  id uuid primary key default gen_random_uuid(),
  department_id text references public.company_departments(id) on delete set null,
  sub_department text,
  task_type text not null,
  title text not null,
  slug text,
  pr_number integer,
  pr_url text,
  status text not null default 'queued', -- queued|building|pending_qa|approved|rejected|merged|ceo_review
  retry_count integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  error_trace text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Executive Manager 2-Stage QA Verifications
create table if not exists public.qa_verifications (
  id uuid primary key default gen_random_uuid(),
  task_id uuid references public.company_tasks(id) on delete cascade,
  stage text not null, -- stage_a_ci | stage_b_llm
  auditor_model text not null,
  passed boolean not null,
  checks jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now()
);

-- 4. Intelligent Central API Quota Ledger ($0.00/mo Guardrail)
create table if not exists public.api_quota_ledger (
  id uuid primary key default gen_random_uuid(),
  provider text not null, -- gemini|groq|pixabay|youtube|gsc|adsense|github_actions|supabase
  metric_date date not null default current_date,
  requests_used integer not null default 0,
  tokens_used bigint not null default 0,
  daily_limit integer not null default 1000,
  status text not null default 'ok', -- ok|soft_throttle|hard_stop
  updated_at timestamptz not null default now(),
  unique(provider, metric_date)
);

-- 5. Manual Google Search Console Indexing Queue (/admin/seo)
create table if not exists public.gsc_indexing_queue (
  id uuid primary key default gen_random_uuid(),
  url text not null unique,
  page_type text not null default 'tool', -- tool|blog|other
  title text not null,
  indexnow_submitted boolean not null default false,
  sitemap_submitted boolean not null default false,
  status text not null default 'pending_manual_request', -- pending_manual_request|requested|indexed|issue
  requested_at timestamptz,
  verified_at timestamptz,
  inspection_notes text,
  created_at timestamptz not null default now()
);

-- 6. Creative & UGC Video Queue (Google Drive Archive + 24h Supabase Staging)
create table if not exists public.ugc_video_queue (
  id uuid primary key default gen_random_uuid(),
  tool_slug text not null,
  title text not null,
  status text not null default 'queued', -- queued|rendering|qa_passed|published|failed
  drive_url text,
  supabase_staging_url text,
  yt_url text,
  fb_url text,
  ig_url text,
  pinterest_url text,
  ffprobe_ok boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. SEO Health Snapshots
create table if not exists public.seo_health_snapshots (
  id uuid primary key default gen_random_uuid(),
  snapshot_date date not null unique default current_date,
  total_tools integer not null default 70,
  total_blogs integer not null default 33,
  sitemap_urls integer not null default 119,
  clicks_24h integer not null default 0,
  impressions_24h integer not null default 0,
  ai_impressions_24h integer not null default 0,
  ctr_pct numeric(5,2) not null default 0,
  issues jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. Finance & AdSense Revenue Snapshots
create table if not exists public.revenue_snapshots (
  id uuid primary key default gen_random_uuid(),
  snapshot_date date not null unique default current_date,
  estimated_usd numeric(10,4) not null default 0,
  rpm_usd numeric(10,4) not null default 0,
  pageviews integer not null default 0,
  clicks integer not null default 0,
  top_pages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (Service Role key used by server & Actions bypasses RLS)
alter table public.company_departments enable row level security;
alter table public.company_tasks enable row level security;
alter table public.qa_verifications enable row level security;
alter table public.api_quota_ledger enable row level security;
alter table public.gsc_indexing_queue enable row level security;
alter table public.ugc_video_queue enable row level security;
alter table public.seo_health_snapshots enable row level security;
alter table public.revenue_snapshots enable row level security;

-- Seed the 6 Official PursTech OS Departments
insert into public.company_departments (id, name, sub_departments, workflow_file, cron_utc, status)
values
  ('maintenance_seo', 'Maintenance & SEO/GEO', 'Technical Crawler, Registry Auditor, Indexer', 'dept-maintenance-audit.yml', 'Daily 01:00 UTC', 'idle'),
  ('cybersecurity',   'Cybersecurity & Compliance', 'CVE Scanner, Code Auditor, AdSense Guard', 'dept-security-audit.yml', 'Daily 03:00 UTC', 'idle'),
  ('editorial',       'Editorial & Content', 'Trend Blogger, Pixabay Media Optimizer, 90-Day Refresher', 'dept-editorial.yml', 'Daily 05:00 UTC', 'idle'),
  ('finance',         'Finance & Quota Governor', 'AdSense Analyst, $0.00 API Quota Guardian', 'dept-finance.yml', 'Daily 07:00 UTC', 'idle'),
  ('creative_ugc',    'Creative & UGC Marketing', 'Scriptwriter, Playwright Renderer, Omni-Publisher', 'render-videos.yml', 'Daily 09:00 UTC', 'idle'),
  ('product_rd',      'Product & Tool R&D', 'Trend Scout, Competitor Analyst, Tool Forge', 'dept-product-rd.yml', 'Mon & Thu 11:00 UTC', 'idle')
on conflict (id) do update set
  name = excluded.name,
  sub_departments = excluded.sub_departments,
  workflow_file = excluded.workflow_file,
  cron_utc = excluded.cron_utc;

-- Seed Today's API Quota Ledger Baseline (0 used)
insert into public.api_quota_ledger (provider, metric_date, requests_used, tokens_used, daily_limit, status)
values
  ('gemini',         current_date, 0, 0, 1000,  'ok'),
  ('groq',           current_date, 0, 0, 1000,  'ok'),
  ('pixabay',        current_date, 0, 0, 1000,  'ok'),
  ('youtube',        current_date, 0, 0, 100,   'ok'),
  ('gsc',            current_date, 0, 0, 2000,  'ok'),
  ('adsense',        current_date, 0, 0, 10000, 'ok'),
  ('github_actions', current_date, 0, 0, 2000,  'ok'),
  ('supabase',       current_date, 0, 0, 500,   'ok')
on conflict (provider, metric_date) do nothing;

-- Seed the 8 New Batch 3 URLs into the Manual GSC Indexing Queue
insert into public.gsc_indexing_queue (url, page_type, title, indexnow_submitted, sitemap_submitted, status)
values
  ('https://www.purstech.com/tools/typing-speed-test', 'tool', 'Typing Speed & Code Test', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/tools/youtube-thumbnail-downloader', 'tool', 'YouTube Thumbnail Studio', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/tools/css-studio', 'tool', 'CSS & Tailwind v4 Studio', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/tools/exif-viewer', 'tool', 'EXIF & GPS Metadata Viewer', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/tools/cron-generator', 'tool', 'Cron Schedule Simulator', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/blog/best-free-typing-speed-tests-for-developers', 'blog', 'Best Free Typing Speed Tests for Developers', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/blog/youtube-thumbnail-size-and-ctr-guide', 'blog', 'YouTube Thumbnail Size & CTR Guide', true, true, 'pending_manual_request'),
  ('https://www.purstech.com/blog/how-to-check-and-remove-photo-exif-gps-data', 'blog', 'How to Check & Remove Photo EXIF GPS Data', true, true, 'pending_manual_request')
on conflict (url) do nothing;
