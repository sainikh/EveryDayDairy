-- Supabase Postgres schema for EveryDay Diary (Scalable & Production-Ready)
-- Run this in your Supabase SQL editor to set up per-user tables, FTS indexes,
-- private media storage bucket, RLS policies, and triggers.

create extension if not exists "uuid-ossp";

-- ── Shared updated_at trigger helper ──
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ── 1. Profiles ──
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

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = user_id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = user_id);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically provision a profile when a user signs up (e.g., via Google OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, 'Me'), '@', 1)
    )
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── 2. Entries (Lightweight JSONB + Full-Text Search, NO binary files) ──
create table if not exists public.entries (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  entry_date date not null,
  title text not null default '' check (char_length(title) <= 500),
  content jsonb,
  content_text text not null default '',
  template_id text,
  version integer not null default 1,
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(content_text, '')), 'B')
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- If upgrading an existing entries table, ensure new columns exist
alter table public.entries add column if not exists version integer not null default 1;
alter table public.entries add column if not exists search_vector tsvector generated always as (
  setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('english', coalesce(content_text, '')), 'B')
) stored;

create index if not exists idx_entries_user_date
  on public.entries (user_id, entry_date desc)
  where deleted_at is null;

create index if not exists idx_entries_user_updated
  on public.entries (user_id, updated_at desc);

create unique index if not exists idx_entries_user_unique_active_date
  on public.entries (user_id, entry_date)
  where deleted_at is null;

create index if not exists idx_entries_search_vector
  on public.entries using gin (search_vector);

alter table public.entries enable row level security;

drop policy if exists "Users can view own entries" on public.entries;
create policy "Users can view own entries"
  on public.entries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own entries" on public.entries;
create policy "Users can insert own entries"
  on public.entries for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own entries" on public.entries;
create policy "Users can update own entries"
  on public.entries for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own entries" on public.entries;
create policy "Users can delete own entries"
  on public.entries for delete
  using (auth.uid() = user_id);

drop trigger if exists trg_entries_updated_at on public.entries;
create trigger trg_entries_updated_at
  before update on public.entries
  for each row execute function public.set_updated_at();

-- ── 3. Attachments Metadata (Files live in Object Storage, NOT in Postgres) ──
create table if not exists public.attachments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users on delete cascade not null,
  entry_id uuid references public.entries(id) on delete cascade not null,
  bucket_id text not null default 'diary-media',
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760), -- 10 MB max per file
  created_at timestamptz not null default now()
);

create index if not exists idx_attachments_entry on public.attachments (entry_id);
create index if not exists idx_attachments_user on public.attachments (user_id, created_at desc);

alter table public.attachments enable row level security;

drop policy if exists "Users can view own attachments" on public.attachments;
create policy "Users can view own attachments"
  on public.attachments for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own attachments" on public.attachments;
create policy "Users can insert own attachments"
  on public.attachments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own attachments" on public.attachments;
create policy "Users can delete own attachments"
  on public.attachments for delete
  using (auth.uid() = user_id);

-- ── 4. Templates ──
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

drop policy if exists "Users can view built-in or own templates" on public.templates;
create policy "Users can view built-in or own templates"
  on public.templates for select
  using (owner_id is null or auth.uid() = owner_id);

drop policy if exists "Users can insert own templates" on public.templates;
create policy "Users can insert own templates"
  on public.templates for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Users can update own templates" on public.templates;
create policy "Users can update own templates"
  on public.templates for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own templates" on public.templates;
create policy "Users can delete own templates"
  on public.templates for delete
  using (auth.uid() = owner_id);

drop trigger if exists trg_templates_updated_at on public.templates;
create trigger trg_templates_updated_at
  before update on public.templates
  for each row execute function public.set_updated_at();

-- RLS policies filter rows, but they do not grant SQL table privileges.
-- Authenticated clients need both grants and the policies above.
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
grant select, insert, update, delete on public.templates to authenticated;
grant select, insert, delete on public.attachments to authenticated;

-- ── 5. Private Object Storage Bucket for Diary Media ──
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'diary-media',
  'diary-media',
  false, -- Private bucket: access only via signed URLs & RLS
  10485760, -- 10 MB limit
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/mpeg', 'audio/webm', 'application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "Users can upload own diary media" on storage.objects;
create policy "Users can upload own diary media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'diary-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can view own diary media" on storage.objects;
create policy "Users can view own diary media"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'diary-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own diary media" on storage.objects;
create policy "Users can delete own diary media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'diary-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
