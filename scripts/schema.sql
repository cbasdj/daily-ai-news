create extension if not exists pgcrypto;

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  url text not null,
  normalized_url text not null,
  source text not null,
  author text,
  published_at timestamptz,
  raw_summary text,
  raw_content text,
  category text not null check (
    category in ('product_model', 'paper', 'open_source', 'industry')
  ),
  ai_summary text not null,
  recommendation_reason text not null,
  importance_score integer not null check (
    importance_score between 1 and 10
  ),
  content_hash text not null,
  tags text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists articles_content_hash_key
  on public.articles (content_hash);

create unique index if not exists articles_normalized_url_key
  on public.articles (normalized_url);

create index if not exists articles_category_published_at_idx
  on public.articles (category, published_at desc);

create index if not exists articles_importance_score_idx
  on public.articles (importance_score desc);

create table if not exists public.daily_digests (
  id uuid primary key default gen_random_uuid(),
  digest_date date not null,
  title text not null,
  summary text,
  top_article_ids uuid[] not null default '{}',
  category_article_ids jsonb not null default '{}'::jsonb,
  source_count integer not null default 0,
  article_count integer not null default 0,
  model text,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists daily_digests_digest_date_key
  on public.daily_digests (digest_date);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists articles_set_updated_at on public.articles;
create trigger articles_set_updated_at
before update on public.articles
for each row execute function public.set_updated_at();

drop trigger if exists daily_digests_set_updated_at on public.daily_digests;
create trigger daily_digests_set_updated_at
before update on public.daily_digests
for each row execute function public.set_updated_at();

alter table public.articles enable row level security;
alter table public.daily_digests enable row level security;

drop policy if exists "Public read articles" on public.articles;
create policy "Public read articles"
on public.articles for select
using (true);

drop policy if exists "Public read daily digests" on public.daily_digests;
create policy "Public read daily digests"
on public.daily_digests for select
using (true);
