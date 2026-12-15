-- Proven exact-document replacements only. Preserve old rows, audit events, and original file storage.
alter table public.claim_documents add column if not exists superseded_by_document_id uuid references public.claim_documents(id) on delete set null;
create index if not exists claim_documents_superseded_link_idx on public.claim_documents(superseded_by_document_id) where superseded_by_document_id is not null;

CREATE OR REPLACE FUNCTION public.mark_exact_claim_document_superseded()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update public.claim_documents as old_document
     set superseded_by_document_id = new.id
    from public.customer_activity_events as event
   where old_document.claim_id = new.claim_id
     and old_document.customer_id = new.customer_id
     and old_document.id <> new.id
     and old_document.superseded_by_document_id is null
     and old_document.verification_status = 'rejected'
     and event.claim_id = old_document.claim_id
     and event.customer_id = old_document.customer_id
     and event.source_table = 'claim_documents'
     and event.source_id = old_document.id
     and event.metadata->>'document_id' = old_document.id::text
     and event.metadata->>'resolved_by_document_id' = new.id::text
     and event.event_type = 'claim_document_reupload_resolved'
     and event.title ilike '%reupload requested%'
     and lower(btrim(event.metadata->>'document_type')) = lower(btrim(old_document.document_type))
     and lower(btrim(old_document.document_type)) = lower(btrim(new.document_type))
     and event.metadata->>'requested_by' = old_document.verified_by::text
     and old_document.verified_at <= event.created_at
     and new.created_at > event.created_at
     and exists (
       select 1 from public.claim_document_verifications as verification
       where verification.claim_id=old_document.claim_id
         and verification.document_id=old_document.id
         and verification.verified_by=old_document.verified_by
         and verification.is_valid=false
         and verification.details->>'verification_type'='reupload_requested'
         and verification.created_at >= old_document.verified_at
         and verification.created_at <= event.created_at
     );
  return new;
end;
$function$
;
revoke all on function public.mark_exact_claim_document_superseded() from public, anon, authenticated;
drop trigger if exists trg_z_mark_exact_claim_document_superseded on public.claim_documents;
create trigger trg_z_mark_exact_claim_document_superseded after insert on public.claim_documents for each row execute function public.mark_exact_claim_document_superseded();

-- Idempotent backfill; corroborate each event with its original rejection audit.
update public.claim_documents as old_document
set superseded_by_document_id = replacement.id
from public.customer_activity_events as event
join public.claim_documents as replacement
  on replacement.id::text=event.metadata->>'resolved_by_document_id'
 and replacement.claim_id=event.claim_id and replacement.customer_id=event.customer_id
where old_document.id=event.source_id
 and old_document.id::text=event.metadata->>'document_id'
 and old_document.claim_id=event.claim_id and old_document.customer_id=event.customer_id
 and event.source_table='claim_documents'
 and event.event_type='claim_document_reupload_resolved'
 and event.title ilike '%reupload requested%'
 and old_document.verification_status='rejected'
 and old_document.superseded_by_document_id is null
 and old_document.id<>replacement.id
 and lower(btrim(old_document.document_type))=lower(btrim(replacement.document_type))
 and lower(btrim(event.metadata->>'document_type'))=lower(btrim(old_document.document_type))
 and event.metadata->>'requested_by'=old_document.verified_by::text
 and old_document.verified_at<=event.created_at and replacement.created_at>event.created_at
 and exists(select 1 from public.claim_document_verifications verification
    where verification.claim_id=old_document.claim_id and verification.document_id=old_document.id
      and verification.verified_by=old_document.verified_by
      and verification.is_valid=false
      and verification.details->>'verification_type'='reupload_requested'
      and verification.created_at>=old_document.verified_at and verification.created_at<=event.created_at);
