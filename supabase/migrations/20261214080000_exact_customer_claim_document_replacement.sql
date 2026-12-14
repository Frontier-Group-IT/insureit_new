-- Web replacement is one transaction. Keep the original document ID and audit history.
alter table public.claim_documents add column if not exists replacement_at timestamptz;

create or replace function public.replace_customer_claim_requested_document(
  p_request_id uuid, p_document_id uuid, p_claim_id uuid, p_customer_id uuid,
  p_uploaded_by uuid, p_file_name text, p_storage_path text, p_mime_type text, p_file_size bigint
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_old public.claim_documents%rowtype;
  v_new public.claim_documents%rowtype;
  v_request public.customer_activity_events%rowtype;
  v_claim public.claims%rowtype;
  v_now timestamptz;
begin
  -- Only the customer web server may execute this function; it has already
  -- authenticated the session and resolved the customer/claim/stage scope.
  if p_uploaded_by is null or p_file_size is null or p_file_size <= 0
    or nullif(btrim(p_file_name), '') is null
    or p_storage_path is null
    or p_storage_path not like p_customer_id::text || '/' || p_claim_id::text || '/%'
    or p_storage_path like '%..%'
  then raise exception 'Invalid replacement metadata'; end if;
  select * into strict v_claim from public.claims
    where id=p_claim_id and customer_id=p_customer_id;
  -- Lock the exact document first so concurrent replacements serialize.
  select * into strict v_old from public.claim_documents
    where id=p_document_id and claim_id=p_claim_id and customer_id=p_customer_id
    for update;
  if v_old.verification_status <> 'rejected' then
    raise exception 'Replacement is no longer required';
  end if;
  select * into strict v_request from public.customer_activity_events
    where id=p_request_id and claim_id=p_claim_id and customer_id=p_customer_id
      and event_type='claim_document_reuploaded'
      and title ilike '%reupload requested%'
      and source_table='claim_documents' and source_id=p_document_id
      and metadata->>'document_id'=p_document_id::text
      and lower(btrim(metadata->>'document_type'))=lower(btrim(v_old.document_type))
    for update;
  if exists (select 1 from public.customer_activity_events e
    where e.claim_id=p_claim_id and e.customer_id=p_customer_id
      and e.metadata->>'document_id'=p_document_id::text
      and e.title ilike '%reupload requested%' and e.created_at>v_request.created_at)
  then raise exception 'A newer replacement request exists'; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id='claim-documents'
    and o.name=p_storage_path and (o.metadata->>'size')::bigint=p_file_size)
  then raise exception 'Replacement storage object missing'; end if;
  if exists (select 1 from public.claim_documents d where d.storage_bucket='claim-documents'
    and d.storage_path=p_storage_path)
  then raise exception 'Replacement object is already registered'; end if;
  v_now := clock_timestamp();
  update public.claim_documents set
    file_name=p_file_name, storage_bucket='claim-documents', storage_path=p_storage_path,
    mime_type=p_mime_type, file_size=p_file_size, uploaded_by=p_uploaded_by,
    verification_status='pending', rejection_reason=null, verified_by=null, verified_at=null,
    replacement_at=v_now
    where id=p_document_id and claim_id=p_claim_id and customer_id=p_customer_id
    returning * into strict v_new;
  -- Keep the old file and the reason/verification audit; never delete the old
  -- object or mutate historical verification rows as part of replacement.
  update public.customer_activity_events set event_type='claim_document_reupload_resolved',
    metadata=metadata || jsonb_build_object('resolved_at',v_now,'resolved_by_document_id',p_document_id,
      'previous_storage_bucket',v_old.storage_bucket,'previous_storage_path',v_old.storage_path,
      'previous_file_name',v_old.file_name,'previous_rejection_reason',v_old.rejection_reason)
    where id=p_request_id;
  perform public.insert_customer_activity_event(p_customer_id,p_claim_id,v_claim.vehicle_id,v_claim.policy_id,
    null,'claim_documents',p_document_id,'claim_document_reupload_resolved','Replacement document received',
    concat(v_old.document_type,' replacement uploaded for control no. ',coalesce(v_claim.claim_no,'-')),'high',
    jsonb_build_object('document_id',p_document_id,'document_type',v_old.document_type,
      'request_id',p_request_id,'file_name',v_new.file_name,'was_reupload',true,'replacement_at',v_now));
  return jsonb_build_object('id',v_new.id,'document_type',v_new.document_type,'created_at',v_new.created_at,
    'file_name',v_new.file_name,'verification_status',v_new.verification_status);
end;
$$;
revoke all on function public.replace_customer_claim_requested_document(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint) from public, anon, authenticated;
grant execute on function public.replace_customer_claim_requested_document(uuid,uuid,uuid,uuid,uuid,text,text,text,bigint) to service_role;
