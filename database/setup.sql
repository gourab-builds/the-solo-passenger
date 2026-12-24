-- Run once in a NEW Supabase project. No travel data or secrets are seeded.
begin;
create table public.atlas_owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.atlas_draft (
  id integer primary key check (id=1),
  revision bigint not null default 0 check (revision>=0),
  updated_at timestamptz not null default now(),
  snapshot jsonb not null check (
    jsonb_typeof(snapshot)='object' and
    snapshot ?& array['trips','visits','location','socials','colour'] and
    jsonb_typeof(snapshot->'trips')='array' and jsonb_typeof(snapshot->'visits')='array'
    and jsonb_typeof(snapshot->'location')='object' and jsonb_typeof(snapshot->'socials')='object'
    and octet_length(snapshot::text)<1048576
  )
);
create table public.atlas_public (
  id integer primary key check(id=1),
  revision bigint not null default 0,
  published_at timestamptz,
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<1048576)
);
insert into public.atlas_draft(id,snapshot) values(1,'{"colour":"#198b76","trips":[],"visits":[],"location":{"visibility":"hidden","city":"","country":"356","lat":0,"lon":0,"trip":"","updated":""},"socials":{}}');
insert into public.atlas_public(id,snapshot) select id,snapshot from public.atlas_draft;
alter table public.atlas_owners enable row level security;
alter table public.atlas_draft enable row level security;
alter table public.atlas_public enable row level security;
revoke all on public.atlas_owners,public.atlas_draft,public.atlas_public from anon,authenticated,public;
grant select on public.atlas_owners to authenticated;
grant select,update on public.atlas_draft to authenticated;
grant select on public.atlas_public to anon,authenticated;
grant update on public.atlas_public to authenticated;
create policy read_own_owner_id on public.atlas_owners for select to authenticated using (user_id=(select auth.uid()));
create policy owner_draft_read on public.atlas_draft for select to authenticated
  using ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())));
create policy owner_draft_update on public.atlas_draft for update to authenticated
  using ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())))
  with check ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())));
create policy read_published on public.atlas_public for select to anon,authenticated using (true);
create policy owner_publish on public.atlas_public for update to authenticated
  using ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())))
  with check ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())));

-- Invoker functions deliberately retain the caller's RLS restrictions.
-- Optimistic locking protects against accidental overwrite across devices.
create function public.save_atlas_draft(p_snapshot jsonb,p_revision bigint)
returns bigint language plpgsql security invoker set search_path='' as $$
declare next_revision bigint;
begin
  update public.atlas_draft set snapshot=p_snapshot,revision=revision+1,updated_at=now()
    where id=1 and revision=p_revision returning revision into next_revision;
  if next_revision is null then raise exception 'Access denied or stale revision. Reload before saving.'; end if;
  return next_revision;
end $$;
-- Publication is an explicit, server-side projection. Only past entries and
-- started, non-planned trips are shared. Private visit notes never leave draft.
-- Location is rounded, or removed entirely. Date labels are city-level.
create function public.publish_atlas(p_revision bigint)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare d jsonb; result jsonb; ts jsonb; vs jsonb; loc jsonb; s jsonb; today text:=to_char(current_date,'YYYY-MM-DD');
begin
  select snapshot into d from public.atlas_draft where id=1 and revision=p_revision for update;
  if d is null then raise exception 'Access denied or stale revision. Reload before publishing.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id',t->'id','name',t->'name','start',t->'start','end',case when t->>'end'<=today then t->'end' else '""'::jsonb end,
      'status',t->'status','description',t->'description','cover',t->'cover',
      'stops',(select coalesce(jsonb_agg(jsonb_build_object('id',st->'id','city',st->'city','country',st->'country','date',st->'date',
         'lat',round((st->>'lat')::numeric,1),'lon',round((st->>'lon')::numeric,1),'mode',st->'mode') order by ord),'[]'::jsonb)
         from jsonb_array_elements(t->'stops') with ordinality q(st,ord) where st->>'date'<=today)
      ) order by ord),'[]'::jsonb)
      into ts from jsonb_array_elements(d->'trips') with ordinality q(t,ord)
      where t->>'start'<=today and t->>'status' in ('Ongoing','Completed');
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',v->'id','country',v->'country','entry',v->'entry','exit',case when v->>'exit'<=today then v->'exit' else '""'::jsonb end,
    'from',v->'from','entryPoint',v->'entryPoint','exitPoint',case when v->>'exit'<=today and v->>'exit'<>'' then v->'exitPoint' else '""'::jsonb end,
    'mode',v->'mode','trip',case when exists(select from jsonb_array_elements(ts) t where t->>'id'=v->>'trip') then v->'trip' else '""'::jsonb end,
    'notes','') order by ord),'[]'::jsonb) into vs
    from jsonb_array_elements(d->'visits') with ordinality q(v,ord) where v->>'entry'<=today;
  loc:=d->'location';
  if loc->>'visibility'='city' and nullif(loc->>'city','') is not null and
    (loc->>'lat')::numeric between -90 and 90 and (loc->>'lon')::numeric between -180 and 180 then
    loc:=jsonb_build_object('city',loc->'city','country',loc->'country','lat',round((loc->>'lat')::numeric,1),
      'lon',round((loc->>'lon')::numeric,1),'visibility','city','updated',loc->'updated',
      'trip',case when exists(select from jsonb_array_elements(ts) t where t->>'id'=loc->>'trip') then loc->'trip' else '""'::jsonb end);
  else
    loc:='{"visibility":"hidden","city":"","country":"","lat":0,"lon":0,"trip":"","updated":""}'::jsonb;
  end if;
  s:=d->'socials';
  result:=jsonb_build_object('colour',d->'colour','trips',ts,'visits',vs,'location',loc,
    'socials',jsonb_build_object('x',s->'x','instagram',s->'instagram','youtube',s->'youtube',
      'instagramPost',s->'instagramPost','youtubeVideo',s->'youtubeVideo','xAvatar',s->'xAvatar','xBanner',s->'xBanner','xBio',s->'xBio','socialSchema',3));
  update public.atlas_public set snapshot=result, revision=p_revision, published_at=now() where id=1;
  if not found then raise exception 'Access denied'; end if;
  return result;
end $$;
-- Emergency privacy switch does not publish unrelated drafts.
create function public.hide_atlas_location()
returns bigint language plpgsql security invoker set search_path='' as $$
declare r bigint;
begin
  update public.atlas_draft set snapshot=jsonb_set(snapshot,'{location,visibility}','"hidden"'),revision=revision+1,updated_at=now()
     where id=1 returning revision into r;
  if r is null then raise exception 'Access denied'; end if;
  update public.atlas_public set snapshot=jsonb_set(snapshot,'{location}',
     '{"visibility":"hidden","city":"","country":"","lat":0,"lon":0,"trip":"","updated":""}'),published_at=now()
     where id=1;
  if not found then raise exception 'Access denied'; end if;
  return r;
end $$;
revoke all on function public.save_atlas_draft(jsonb,bigint),public.publish_atlas(bigint),public.hide_atlas_location() from public,anon,authenticated;
grant execute on function public.save_atlas_draft(jsonb,bigint),public.publish_atlas(bigint),public.hide_atlas_location() to authenticated;

-- Contact submissions are never readable or insertable by anonymous clients.
-- Server-only service_role calls the narrowly scoped, rate-limited insert.
create table public.atlas_contacts(
  id uuid primary key default gen_random_uuid(),
  received_at timestamptz not null default now(),
  name text not null check(char_length(name) between 1 and 80),
  email text not null check(char_length(email) between 3 and 160),
  subject text not null check(char_length(subject)<=120),
  message text not null check(char_length(message) between 10 and 2000),
  rate_tag text not null check(rate_tag ~ '^[0-9a-f]{64}$')
);
create index atlas_contact_time on public.atlas_contacts(received_at);
create index atlas_contact_rate on public.atlas_contacts(rate_tag,received_at);
alter table public.atlas_contacts enable row level security;
revoke all on public.atlas_contacts from public,anon,authenticated;
grant select(id,received_at,name,email,subject,message),delete on public.atlas_contacts to authenticated;
create policy owner_inbox_read on public.atlas_contacts for select to authenticated
  using ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())));
create policy owner_inbox_delete on public.atlas_contacts for delete to authenticated
  using ((select auth.jwt()->>'aal')='aal2' and exists(select 1 from public.atlas_owners where user_id=(select auth.uid())));
grant select,insert on public.atlas_contacts to service_role;
create function public.accept_atlas_contact(p_name text,p_email text,p_subject text,p_message text,p_rate_tag text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare r uuid;
begin
  perform pg_advisory_xact_lock(438723614);
  if (select count(*) from public.atlas_contacts where received_at>now()-interval '24 hours')>=100 or
     (select count(*) from public.atlas_contacts where rate_tag=p_rate_tag and received_at>now()-interval '24 hours')>=5
  then raise exception 'CONTACT_LIMIT'; end if;
  insert into public.atlas_contacts(name,email,subject,message,rate_tag) values(p_name,p_email,p_subject,p_message,p_rate_tag) returning id into r;
  return r;
end $$;
revoke all on function public.accept_atlas_contact(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.accept_atlas_contact(text,text,text,text,text) to service_role;
commit;
