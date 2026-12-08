\set ON_ERROR_STOP on
create schema storage;
create table public.policies(id uuid primary key);
create table public.policy_documents(id uuid primary key default gen_random_uuid(),policy_id uuid references public.policies(id),document_type text,file_name text,storage_bucket text,storage_path text,mime_type text,file_size bigint,uploaded_by uuid,created_at timestamptz default now(),updated_at timestamptz default now(),source_intake_id uuid,source_intake_document_id uuid);
create table public.policy_endorsements(policy_id uuid);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
\ir ../migrations/20261208154500_missing_original_policy_copy_recovery.sql
insert into public.policies values ('00000000-0000-4000-8000-000000000001');
insert into public.policy_documents(id,policy_id,document_type,file_name,storage_bucket,storage_path) values('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','policy_copy','missing.pdf','policy-documents','missing.pdf');
insert into storage.objects values('policy-documents','original-recovery/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000003/00000000-0000-4000-8000-000000000004');
do $$
declare p uuid:='00000000-0000-4000-8000-000000000001'; d uuid:='00000000-0000-4000-8000-000000000002'; u uuid:='00000000-0000-4000-8000-000000000003'; path text:='original-recovery/'||p||'/'||u||'/00000000-0000-4000-8000-000000000004';
begin
 if exists(select 1 from public.available_policy_copy_ids_v1(array[d])) then raise exception 'false available'; end if;
 if public.recover_missing_original_policy_copy_v1(p,u,d,'missing.pdf',path,'restored.pdf','application/pdf',10)<>d then raise exception 'wrong document'; end if;
 if not exists(select 1 from public.available_policy_copy_ids_v1(array[d])) then raise exception 'not recovered'; end if;
 if not exists(select 1 from public.policy_original_copy_recoveries where document_id=d and previous_metadata->>'storage_path'='missing.pdf') then raise exception 'missing audit'; end if;
 begin
  perform public.recover_missing_original_policy_copy_v1(p,u,d,path,path,'restored.pdf','application/pdf',10);
  raise exception 'unexpected success';
 exception when others then if sqlerrm<>'ORIGINAL_RECOVERY_ALREADY_AVAILABLE' then raise; end if; end;
 insert into public.policy_endorsements values(p);
 begin
  perform public.recover_missing_original_policy_copy_v1(p,u,d,path,path,'restored.pdf','application/pdf',10);
  raise exception 'unexpected success';
 exception when others then if sqlerrm<>'ORIGINAL_RECOVERY_HISTORY_PROTECTED' then raise; end if; end;
 if has_function_privilege('authenticated','public.available_policy_copy_ids_v1(uuid[])','EXECUTE') then raise exception 'availability leaked'; end if;
 if has_function_privilege('authenticated','public.recover_missing_original_policy_copy_v1(uuid,uuid,uuid,text,text,text,text,bigint)','EXECUTE') then raise exception 'recovery leaked'; end if;
end $$;
