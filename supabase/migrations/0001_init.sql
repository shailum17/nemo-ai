create table public.workspaces (
  user_id uuid primary key references auth.users on delete cascade,
  version bigint not null default 0,
  data jsonb,
  updated_at timestamptz not null default now()
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from anon, authenticated;
grant select on public.workspaces to authenticated;
create policy "read own workspace" on public.workspaces for select to authenticated using ((select auth.uid()) = user_id);
create function public.create_workspace() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.workspaces(user_id) values(new.id);
  return new;
end;
$$;
create trigger init_profile after insert on auth.users for each row execute function public.create_workspace();
insert into public.workspaces(user_id) select id from auth.users on conflict do nothing;
create function public.touch_workspace() returns trigger language plpgsql set search_path = '' as $$
begin
 new.updated_at = now();
 return new;
end;
$$;
create trigger touch before update on public.workspaces for each row execute function public.touch_workspace();
