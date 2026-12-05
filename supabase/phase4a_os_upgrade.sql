-- PursTech OS Phase 4A: Master Controls & GSC Strike-Zone Opportunities
create table if not exists public.company_settings (
  id text primary key default 'default',
  global_autonomy_enabled boolean not null default true,
  enabled_departments jsonb not null default '{"maintenance_seo":true,"cybersecurity":true,"editorial":true,"finance":true,"creative_ugc":true,"product_rd":true}'::jsonb,
  quota_soft_throttle_pct integer not null default 80,
  youtube_publish_mode text not null default 'scheduled' check (youtube_publish_mode in ('scheduled', 'now')),
  gsc_target_ctr_pct numeric(5,2) not null default 2.00,
  updated_at timestamptz not null default now()
);

insert into public.company_settings (id)
values ('default')
on conflict (id) do nothing;

create table if not exists public.gsc_opportunities (
  id bigserial primary key,
  query text not null,
  page_url text not null,
  impressions integer not null default 0,
  clicks integer not null default 0,
  ctr numeric(6,4) not null default 0,
  position numeric(6,2) not null default 0,
  intent_bucket text not null default 'strike_zone',
  status text not null default 'open' check (status in ('open', 'pr_opened', 'optimized', 'ignored')),
  created_at timestamptz not null default now(),
  unique(query, page_url)
);
