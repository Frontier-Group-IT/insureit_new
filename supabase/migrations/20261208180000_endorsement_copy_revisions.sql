-- Active display copies are separate from immutable endorsement evidence.
create table public.policy_endorsement_copy_revisions (
 id uuid primary key default gen_random_uuid(),
 policy_id uuid not null references public.policies(id) on delete restrict,
 source_document_id uuid not null references public.policy_documents(id) on delete restrict,
 action text not null check(action in ('delete','replace')),
 storage_path text unique,
 file_name text,
 file_size bigint,
 actor_id uuid not null references public.profiles(id),
 created_at timestamptz not null default now(),
 check ((action='delete' and storage_path is null and file_name is null and file_size is null) or (action='replace' and storage_path is not null and file_name is not null and file_size between 5 and 15728640))
);
alter table public.policy_endorsement_copy_revisions enable row level security;
revoke all on public.policy_endorsement_copy_revisions from public,anon,authenticated,service_role;
grant select,insert on public.policy_endorsement_copy_revisions to service_role;
create index policy_endorsement_copy_revisions_source_idx on public.policy_endorsement_copy_revisions(source_document_id,created_at desc,id desc);
create function public.manage_endorsement_copy_v1(p_policy_id uuid,p_source_id uuid,p_actor uuid,p_expected_revision uuid,p_action text,p_path text,p_name text,p_size bigint)
returns uuid language plpgsql security invoker set search_path='' as $$
declare current_id uuid; current_action text; new_id uuid; source public.policy_documents%rowtype;
begin
 if current_user<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if not exists(select 1 from public.profiles where id=p_actor and is_active and role in ('it_super_user','it_user','super_admin')) then raise exception 'ENDORSEMENT_COPY_DENIED'; end if;
 perform 1 from public.policies where id=p_policy_id for update;
 if not found then raise exception 'ENDORSEMENT_COPY_DENIED'; end if;
 select * into source from public.policy_documents where id=p_source_id and policy_id=p_policy_id for update;
 if not found or not exists(select 1 from public.policy_endorsements e where e.policy_id=p_policy_id and (e.original_document_id=source.id or e.document_id=source.id)) then raise exception 'ENDORSEMENT_COPY_DENIED'; end if;
 select id,action into current_id,current_action from public.policy_endorsement_copy_revisions where source_document_id=p_source_id order by created_at desc,id desc limit 1;
 if current_id is distinct from p_expected_revision then raise exception 'ENDORSEMENT_COPY_CHANGED'; end if;
 if p_action='replace' then
  if p_path is null or p_path not like 'endorsement-copy-revisions/'||p_policy_id::text||'/'||p_source_id::text||'/'||p_actor::text||'/%' or substring(p_path from length('endorsement-copy-revisions/'||p_policy_id::text||'/'||p_source_id::text||'/'||p_actor::text||'/')+1) !~* '^[0-9a-f-]{36}[.]pdf$' or p_size is null or p_size not between 5 and 15728640 or p_name is null or length(p_name) not between 5 and 250 or p_name !~* '[.]pdf$' then raise exception 'ENDORSEMENT_COPY_INVALID'; end if;
  perform 1 from storage.objects where bucket_id='policy-documents' and name=p_path for update;
  if not found then raise exception 'ENDORSEMENT_COPY_INVALID'; end if;
 elsif p_action='delete' then
  if current_action='delete' or p_path is not null or p_name is not null or p_size is not null then raise exception 'ENDORSEMENT_COPY_INVALID'; end if;
 else raise exception 'ENDORSEMENT_COPY_INVALID'; end if;
 insert into public.policy_endorsement_copy_revisions(policy_id,source_document_id,action,storage_path,file_name,file_size,actor_id)
 values(p_policy_id,p_source_id,p_action,p_path,p_name,p_size,p_actor) returning id into new_id;
 return new_id;
end;$$;
revoke all on function public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint) to service_role;
create function public.protect_endorsement_copy_revision_storage_v1() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.policy_endorsement_copy_revisions r where old.bucket_id='policy-documents' and r.storage_path=old.name) then raise exception 'ENDORSEMENT_STORAGE_IMMUTABLE'; end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;$$;
revoke all on function public.protect_endorsement_copy_revision_storage_v1() from public,anon,authenticated,service_role;
create trigger protect_endorsement_copy_revision_storage before update or delete on storage.objects for each row execute function public.protect_endorsement_copy_revision_storage_v1();
