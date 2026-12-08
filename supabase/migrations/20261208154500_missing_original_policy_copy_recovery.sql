-- Read-only bulk availability and an isolated missing-original recovery transaction.
create table public.policy_original_copy_recoveries (
 id uuid primary key default gen_random_uuid(),
 policy_id uuid not null,
 document_id uuid not null,
 recovered_by uuid not null,
 previous_metadata jsonb,
 recovered_at timestamptz not null default now()
);
alter table public.policy_original_copy_recoveries enable row level security;
revoke all on public.policy_original_copy_recoveries from public,anon,authenticated;
grant select,insert on public.policy_original_copy_recoveries to service_role;

create function public.available_policy_copy_ids_v1(p_document_ids uuid[])
returns table(document_id uuid) language sql stable security invoker set search_path='' as $$
 select d.id from public.policy_documents d
 where d.id=any(p_document_ids) and d.document_type='policy_copy'
 and exists(select 1 from storage.objects o where o.bucket_id=d.storage_bucket and o.name=d.storage_path);
$$;
revoke all on function public.available_policy_copy_ids_v1(uuid[]) from public,anon,authenticated;
grant execute on function public.available_policy_copy_ids_v1(uuid[]) to service_role;

create function public.recover_missing_original_policy_copy_v1(
 p_policy_id uuid,p_requester uuid,p_expected_document_id uuid,p_expected_storage_path text,
 p_new_path text,p_file_name text,p_mime_type text,p_file_size bigint
) returns uuid language plpgsql security invoker set search_path='' as $$
declare
 original public.policy_documents%rowtype;
 previous jsonb;
 recovered uuid;
 prefix text := p_policy_id::text||'/original-recovery-'||p_requester::text||'-';
begin
 if p_requester is null or p_new_path is null or left(p_new_path,length(prefix))<>prefix
 or substring(p_new_path from length(prefix)+1) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}
 or p_file_name is null or length(trim(p_file_name)) not between 1 and 250
 or p_file_size is null or p_file_size not between 5 and 15728640
 or p_mime_type is null or p_mime_type not in ('application/pdf','image/jpeg','image/png','image/webp')
 then raise exception 'ORIGINAL_RECOVERY_INVALID'; end if;
 perform 1 from public.policies where id=p_policy_id for update;
 if not found then raise exception 'ORIGINAL_RECOVERY_POLICY_MISSING'; end if;
 if exists(select 1 from public.policy_endorsements where policy_id=p_policy_id) then raise exception 'ORIGINAL_RECOVERY_HISTORY_PROTECTED'; end if;
 select * into original from public.policy_documents where policy_id=p_policy_id and document_type='policy_copy' order by created_at,id limit 1 for update;
 if original.id is distinct from p_expected_document_id or original.storage_path is distinct from p_expected_storage_path then raise exception 'ORIGINAL_RECOVERY_STALE'; end if;
 if original.id is not null and (original.source_intake_id is not null or original.source_intake_document_id is not null) then raise exception 'ORIGINAL_RECOVERY_SOURCE_PROTECTED'; end if;
 if original.id is not null and exists(select 1 from storage.objects where bucket_id=original.storage_bucket and name=original.storage_path) then raise exception 'ORIGINAL_RECOVERY_ALREADY_AVAILABLE'; end if;
 if exists(select 1 from public.policy_documents where storage_bucket='policy-documents' and storage_path=p_new_path) then raise exception 'ORIGINAL_RECOVERY_ALREADY_LINKED'; end if;
 perform 1 from storage.objects where bucket_id='policy-documents' and name=p_new_path;
 if not found then raise exception 'ORIGINAL_RECOVERY_UPLOAD_MISSING'; end if;
 if original.id is null then
   insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by)
   values(p_policy_id,'policy_copy',p_file_name,'policy-documents',p_new_path,p_mime_type,p_file_size,p_requester) returning id into recovered;
 else
   previous:=to_jsonb(original);
   update public.policy_documents set file_name=p_file_name,storage_bucket='policy-documents',storage_path=p_new_path,mime_type=p_mime_type,file_size=p_file_size,uploaded_by=p_requester,updated_at=now() where id=original.id returning id into recovered;
 end if;
 insert into public.policy_original_copy_recoveries(policy_id,document_id,recovered_by,previous_metadata) values(p_policy_id,recovered,p_requester,previous);
 return recovered;
end;$$;
revoke all on function public.recover_missing_original_policy_copy_v1(uuid,uuid,uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.recover_missing_original_policy_copy_v1(uuid,uuid,uuid,text,text,text,text,bigint) to service_role;

 or p_file_name is null or length(trim(p_file_name)) not between 1 and 250
 or p_file_size is null or p_file_size not between 5 and 15728640
 or p_mime_type is null or p_mime_type not in ('application/pdf','image/jpeg','image/png','image/webp')
 then raise exception 'ORIGINAL_RECOVERY_INVALID'; end if;
 perform 1 from public.policies where id=p_policy_id for update;
 if not found then raise exception 'ORIGINAL_RECOVERY_POLICY_MISSING'; end if;
 if exists(select 1 from public.policy_endorsements where policy_id=p_policy_id) then raise exception 'ORIGINAL_RECOVERY_HISTORY_PROTECTED'; end if;
 select * into original from public.policy_documents where policy_id=p_policy_id and document_type='policy_copy' order by created_at,id limit 1 for update;
 if original.id is distinct from p_expected_document_id or original.storage_path is distinct from p_expected_storage_path then raise exception 'ORIGINAL_RECOVERY_STALE'; end if;
 if original.id is not null and (original.source_intake_id is not null or original.source_intake_document_id is not null) then raise exception 'ORIGINAL_RECOVERY_SOURCE_PROTECTED'; end if;
 if original.id is not null and exists(select 1 from storage.objects where bucket_id=original.storage_bucket and name=original.storage_path) then raise exception 'ORIGINAL_RECOVERY_ALREADY_AVAILABLE'; end if;
 if exists(select 1 from public.policy_documents where storage_bucket='policy-documents' and storage_path=p_new_path) then raise exception 'ORIGINAL_RECOVERY_ALREADY_LINKED'; end if;
 perform 1 from storage.objects where bucket_id='policy-documents' and name=p_new_path;
 if not found then raise exception 'ORIGINAL_RECOVERY_UPLOAD_MISSING'; end if;
 if original.id is null then
   insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by)
   values(p_policy_id,'policy_copy',p_file_name,'policy-documents',p_new_path,p_mime_type,p_file_size,p_requester) returning id into recovered;
 else
   previous:=to_jsonb(original);
   update public.policy_documents set file_name=p_file_name,storage_bucket='policy-documents',storage_path=p_new_path,mime_type=p_mime_type,file_size=p_file_size,uploaded_by=p_requester,updated_at=now() where id=original.id returning id into recovered;
 end if;
 insert into public.policy_original_copy_recoveries(policy_id,document_id,recovered_by,previous_metadata) values(p_policy_id,recovered,p_requester,previous);
 return recovered;
end;$$;
revoke all on function public.recover_missing_original_policy_copy_v1(uuid,uuid,uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.recover_missing_original_policy_copy_v1(uuid,uuid,uuid,text,text,text,text,bigint) to service_role;
