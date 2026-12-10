-- Manual, document-bound evidence is separate from OCR and is never written into OCR fields.
begin;
create table public.policy_endorsement_manual_verifications (
 id uuid primary key default gen_random_uuid(),
 policy_id uuid not null references public.policies(id),
 intake_id uuid not null references public.policy_intake_requests(id),
 document_id uuid not null references public.policy_intake_documents(id),
 verified_by uuid not null references public.profiles(id),
 verified_at timestamptz not null default clock_timestamp(),
 policy_revision timestamptz not null,
 vehicle_revision timestamptz,
 storage_object_id uuid not null,
 storage_object_updated_at timestamptz not null,
 policy_number text not null check (length(policy_number) between 1 and 100),
 printed_policy_number text not null check (length(printed_policy_number) between 1 and 100),
 registration text not null check (length(registration)<=30),
 chassis text not null check (length(chassis)<=80)
);
alter table public.policy_endorsement_manual_verifications enable row level security;
revoke all on public.policy_endorsement_manual_verifications from public,anon,authenticated,service_role;
grant select,insert on public.policy_endorsement_manual_verifications to service_role;
alter table public.policy_endorsements add column manual_verification_id uuid references public.policy_endorsement_manual_verifications(id);
create index policy_endorsement_manual_lookup_idx on public.policy_endorsement_manual_verifications(policy_id,intake_id,document_id,verified_by,verified_at desc);

-- Server-only lookup. The same selection is used by the locked save transaction.
create function public.get_manual_endorsement_verification_v1(p_policy_id uuid,p_intake_id uuid,p_document_id uuid,p_actor uuid)
returns setof public.policy_endorsement_manual_verifications
language sql stable security invoker set search_path='' as $$
 select e.* from public.policy_endorsement_manual_verifications e
 join public.policies p on p.id=e.policy_id and p.updated_at=e.policy_revision
 join public.policy_intake_requests i on i.id=e.intake_id
 join public.policy_intake_documents d on d.id=e.document_id and d.intake_id=i.id and d.is_current
 join storage.objects o on o.id=e.storage_object_id and o.updated_at=e.storage_object_updated_at and o.bucket_id=d.storage_bucket and o.name=d.storage_path
 join public.profiles pr on pr.id=e.verified_by and pr.is_active and pr.role in ('it_super_user','it_user','super_admin')
 left join public.vehicles v on v.id=p.vehicle_id
 where current_user='service_role' and e.policy_id=p_policy_id and e.intake_id=p_intake_id and e.document_id=p_document_id and e.verified_by=p_actor
 and e.vehicle_revision is not distinct from v.updated_at
 and i.processing_lane='manual' and i.final_policy_id is null and i.status in ('processing','ready_for_review','in_review','needs_attention')
 and (i.assigned_to_profile_id is null or i.assigned_to_profile_id=p_actor)
 and i.policy_type::text=case p.business_line when 'Non Motor' then 'non_motor' else lower(p.business_line) end
 and i.storage_path=d.storage_path and i.storage_bucket=d.storage_bucket
 and not exists(select 1 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='policy_number' and regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')<>'')
 and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 and not exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed'))
 order by e.verified_at desc,e.id desc limit 1;
$$;
revoke all on function public.get_manual_endorsement_verification_v1(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_manual_endorsement_verification_v1(uuid,uuid,uuid,uuid) to service_role;

-- Bind the confirmation screen to the exact current storage object version.
create function public.get_manual_endorsement_document_version_v1(p_intake_id uuid,p_document_id uuid,p_actor uuid)
returns table(object_id uuid,object_updated_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select o.id,o.updated_at from public.policy_intake_requests i
 join public.policy_intake_documents d on d.intake_id=i.id and d.id=p_document_id and d.is_current
 join storage.objects o on o.bucket_id=d.storage_bucket and o.name=d.storage_path
 join public.profiles pr on pr.id=p_actor and pr.is_active and pr.role in ('it_super_user','it_user','super_admin')
 where current_user='service_role' and i.id=p_intake_id and i.processing_lane='manual'
 and i.final_policy_id is null and i.status in ('processing','ready_for_review','in_review','needs_attention')
 and (i.assigned_to_profile_id is null or i.assigned_to_profile_id=p_actor)
 and d.mime_type='application/pdf' and i.storage_bucket=d.storage_bucket and i.storage_path=d.storage_path
 and o.updated_at is not null
 and not exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 and not exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed'));
$$;
revoke all on function public.get_manual_endorsement_document_version_v1(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_manual_endorsement_document_version_v1(uuid,uuid,uuid) to service_role;

create function public.record_manual_endorsement_verification_v1(p_policy_id uuid,p_intake_id uuid,p_document_id uuid,p_actor uuid,p_number text,p_registration text,p_chassis text,p_confirmed boolean,p_object_id uuid,p_object_updated_at timestamptz)
returns uuid language plpgsql security invoker set search_path='' as $$
declare
 p public.policies%rowtype; i public.policy_intake_requests%rowtype; d public.policy_intake_documents%rowtype;
 v public.vehicles%rowtype; o storage.objects%rowtype; evidence_id uuid;
 n text:=upper(regexp_replace(coalesce(p_number,''),'[^A-Za-z0-9]','','g'));
 r text:=upper(regexp_replace(coalesce(p_registration,''),'[^A-Za-z0-9]','','g'));
 c text:=upper(regexp_replace(coalesce(p_chassis,''),'[^A-Za-z0-9]','','g'));
 number_match boolean; registration_match boolean; chassis_match boolean;
begin
 if current_user<>'service_role' or p_confirmed is distinct from true or not exists(select 1 from public.profiles pr where pr.id=p_actor and pr.is_active and pr.role in ('it_super_user','it_user','super_admin')) then raise exception 'MANUAL_ENDORSEMENT_DENIED'; end if;
 if length(n) not between 1 and 100 or length(coalesce(p_number,''))>100 or length(coalesce(p_registration,''))>30 or length(coalesce(p_chassis,''))>80 or length(r)>30 or length(c)>80 then raise exception 'MANUAL_ENDORSEMENT_INVALID'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line not in ('Motor','Non Motor','Life','Health') or nullif(p.policy_no_normalized,'') is null then raise exception 'MANUAL_ENDORSEMENT_INVALID'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.processing_lane<>'manual' or i.final_policy_id is not null or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_actor)
 or i.policy_type::text is distinct from (case p.business_line when 'Non Motor' then 'non_motor' else lower(p.business_line) end)
 or exists(select 1 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='policy_number' and regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')<>'')
 or exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'MANUAL_ENDORSEMENT_INTAKE_CHANGED'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket or d.mime_type is distinct from 'application/pdf' then raise exception 'MANUAL_ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 if p.vehicle_id is not null then select * into v from public.vehicles where id=p.vehicle_id for update; end if;
 number_match:=n=p.policy_no_normalized or exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=n and a.policy_id=p.id);
 registration_match:=r<>'' and r=upper(regexp_replace(coalesce(v.vehicle_no,''),'[^A-Za-z0-9]','','g'));
 chassis_match:=c<>'' and c=upper(regexp_replace(coalesce(v.chassis_no,''),'[^A-Za-z0-9]','','g'));
 if p.business_line='Motor' then
   if v.id is null or not ((number_match and (registration_match or chassis_match)) or (registration_match and chassis_match)) then raise exception 'MANUAL_ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
 elsif not number_match then raise exception 'MANUAL_ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
 if exists(select 1 from public.policies x where x.id<>p.id and x.policy_no_normalized=n)
 or exists(select 1 from public.policy_endorsement_numbers a where a.policy_id<>p.id and a.normalized_number=n) then raise exception 'MANUAL_ENDORSEMENT_NUMBER_USED'; end if;
 select * into o from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
 if not found or o.updated_at is null or o.id is distinct from p_object_id or o.updated_at is distinct from p_object_updated_at then raise exception 'MANUAL_ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 insert into public.policy_endorsement_manual_verifications(policy_id,intake_id,document_id,verified_by,policy_revision,vehicle_revision,storage_object_id,storage_object_updated_at,policy_number,printed_policy_number,registration,chassis)
 values(p.id,i.id,d.id,p_actor,p.updated_at,v.updated_at,o.id,o.updated_at,n,btrim(p_number),r,c) returning id into evidence_id;
 return evidence_id;
end;
$$;
revoke all on function public.record_manual_endorsement_verification_v1(uuid,uuid,uuid,uuid,text,text,text,boolean,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.record_manual_endorsement_verification_v1(uuid,uuid,uuid,uuid,text,text,text,boolean,uuid,timestamptz) to service_role;

-- Change only the relationship-evidence block in the current canonical function.
-- Abort migration if its expected source anchor has drifted; never overwrite later fixes.
do $patch$
declare
 source text:=pg_get_functiondef('public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid)'::regprocedure);
 anchor text:=$anchor$ end if;
 v_number:=upper(regexp_replace(coalesce(p_payload #>> '{policy,policyNumber}',''),'[^A-Za-z0-9]','','g'));
 if coalesce(v_input_number,'')='' or nullif(v_number,'') is null$anchor$;
 replacement text:=$replacement$ end if;
 v_number:=upper(regexp_replace(coalesce(p_payload #>> '{policy,policyNumber}',''),'[^A-Za-z0-9]','','g'));
 if not v_direct and coalesce(v_input_number,'')='' then
   -- Lock the verified source object before consulting its version-bound evidence.
   perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
   if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   select e.id,e.policy_number,e.registration,e.chassis into v_manual_verification_id,v_input_number,v_registration,v_chassis
   from public.get_manual_endorsement_verification_v1(p.id,i.id,d.id,p_requester) e;
   if not found or v_number is distinct from v_input_number or jsonb_typeof(p_payload #> '{endorsement,uploadedCopy}')='object'
   or jsonb_typeof(v_conversion)='object' then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
 end if;
 if coalesce(v_input_number,'')='' or nullif(v_number,'') is null$replacement$;
begin
 if (length(source)-length(replace(source,anchor,'')))/length(anchor)<>1 then raise exception 'MANUAL_ENDORSEMENT_CANONICAL_SOURCE_DRIFT'; end if;
 source:=replace(source,anchor,replacement);
 anchor:=' v_number text; v_input_number text; v_registration text; v_chassis text;';
 if (length(source)-length(replace(source,anchor,'')))/length(anchor)<>1 then raise exception 'MANUAL_ENDORSEMENT_CANONICAL_DECLARATION_DRIFT'; end if;
 source:=replace(source,anchor,anchor||' v_manual_verification_id uuid;');
 anchor:=$history$ insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester) returning id into v_endorsement_id;$history$;
 replacement:=$history$ insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by,manual_verification_id)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester,v_manual_verification_id) returning id into v_endorsement_id;$history$;
 if (length(source)-length(replace(source,anchor,'')))/length(anchor)<>1 then raise exception 'MANUAL_ENDORSEMENT_CANONICAL_HISTORY_DRIFT'; end if;
 execute replace(source,anchor,replacement);
end;
$patch$;
commit;
