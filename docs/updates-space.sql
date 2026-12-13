-- Updates space: posts shown on /updates and in the home page "Latest Updates" section.
-- This is the schema that runs in the Supabase project. Keep it in step with the database.
-- Who may write is decided here, by the database. The site only hides the editing tools.

-- Accounts that may post, edit and delete. Change this list in the Supabase SQL editor only:
-- no one can change it from the site.
create table public.update_editors (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

alter table public.update_editors enable row level security;

revoke all on public.update_editors from anon, authenticated;
grant select on public.update_editors to authenticated;

-- A signed-in user can see only their own row. The site uses this to decide whether to show the editor.
create policy "Editors can see their own entry"
  on public.update_editors for select to authenticated
  using (user_id = (select auth.uid()));

create table public.updates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  published boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  author_id uuid references auth.users (id) on delete set null
);

create index updates_published_at_idx on public.updates (published_at desc) where published;

-- Dates and author are set by the database, never by the browser.
create function public.updates_set_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.author_id := auth.uid();
    new.published_at := case when new.published then now() else null end;
  else
    new.id := old.id;
    new.created_at := old.created_at;
    new.author_id := old.author_id;
    if not new.published then
      new.published_at := null;
    elsif old.published then
      new.published_at := old.published_at;
    else
      new.published_at := now();
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.updates_set_fields() from public, anon, authenticated;

create trigger updates_set_fields
  before insert or update on public.updates
  for each row execute function public.updates_set_fields();

alter table public.updates enable row level security;

revoke all on public.updates from anon, authenticated;
grant select on public.updates to anon, authenticated;
grant insert, update, delete on public.updates to authenticated;

-- Visitors see published posts only.
create policy "Visitors can read published updates"
  on public.updates for select to anon
  using (published);

-- Signed-in users see published posts; approved editors also see drafts.
create policy "Signed-in users read published updates, editors read drafts too"
  on public.updates for select to authenticated
  using (
    published
    or exists (select 1 from public.update_editors e where e.user_id = (select auth.uid()))
  );

create policy "Editors can add updates"
  on public.updates for insert to authenticated
  with check (exists (select 1 from public.update_editors e where e.user_id = (select auth.uid())));

create policy "Editors can change updates"
  on public.updates for update to authenticated
  using (exists (select 1 from public.update_editors e where e.user_id = (select auth.uid())))
  with check (exists (select 1 from public.update_editors e where e.user_id = (select auth.uid())));

create policy "Editors can delete updates"
  on public.updates for delete to authenticated
  using (exists (select 1 from public.update_editors e where e.user_id = (select auth.uid())));
