-- Supabase Postgres schema for EveryDay Diary
-- Run this in your Supabase SQL editor when setting up cloud sync.

create extension if not exists "uuid-ossp";

-- ── Profiles ──
create table if not exists public.profiles (
  user_id uuid references auth.users on delete cascade primary key,
  display_name text not null default 'Me',
  timezone text not null default 'UTC',
  default_template_id text,
  reminder_time text default '21:00',
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = user_id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = user_id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

-- ── Entries ──
create table if not exists public.entries (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  entry_date date not null,
  title text not null default '',
  content jsonb,
  content_text text not null default '',
  template_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists idx_entries_user_date on public.entries (user_id, entry_date desc);
create index if not exists idx_entries_user_updated on public.entries (user_id, updated_at desc);

alter table public.entries enable row level security;

create policy "Users can view own entries"
  on public.entries for select
  using (auth.uid() = user_id);

create policy "Users can insert own entries"
  on public.entries for insert
  with check (auth.uid() = user_id);

create policy "Users can update own entries"
  on public.entries for update
  using (auth.uid() = user_id);

create policy "Users can delete own entries"
  on public.entries for delete
  using (auth.uid() = user_id);

-- ── Templates ──
create table if not exists public.templates (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references auth.users on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default 'file-text',
  content jsonb not null,
  visibility text not null default 'private',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.templates enable row level security;

create policy "Users can view built-in or own templates"
  on public.templates for select
  using (owner_id is null or auth.uid() = owner_id);

create policy "Users can insert own templates"
  on public.templates for insert
  with check (auth.uid() = owner_id);

create policy "Users can update own templates"
  on public.templates for update
  using (auth.uid() = owner_id);

create policy "Users can delete own templates"
  on public.templates for delete
  using (auth.uid() = owner_id);
