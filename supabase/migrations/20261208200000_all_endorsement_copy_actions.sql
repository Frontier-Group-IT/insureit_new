-- Supersede latest-only display-copy restriction; retain immutable source evidence.
do $patch$
declare d text; anchor constant text:=' if p_source_id is distinct from (select e.document_id from public.policy_endorsements e where e.policy_id=p_policy_id order by e.created_at desc,e.id desc limit 1) then raise exception ''ENDORSEMENT_COPY_HISTORICAL''; end if;';
begin
 select pg_get_functiondef('public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint)'::regprocedure) into strict d;
 if length(d)-length(replace(d,anchor,''))<>length(anchor) then raise exception 'Unexpected historical-copy restriction'; end if;
 if position('e.original_document_id=source.id or e.document_id=source.id' in d)=0 or position('for update' in lower(d))=0 or position('ENDORSEMENT_COPY_CHANGED' in d)=0 then raise exception 'Missing copy isolation guards'; end if;
 execute replace(d,anchor,'');
end;$patch$;
