-- One free-form journal entry per user per calendar day (user's timezone).
create table if not exists public.daily_journal (
  user_id uuid not null references public.users(id) on delete cascade,
  day date not null,
  mood text,
  experience text not null default '',
  slips text[] not null default '{}',
  went_well text not null default '',
  improve text not null default '',
  discipline smallint check (discipline between 1 and 5),
  kept text check (kept in ('yes', 'partly', 'no')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
