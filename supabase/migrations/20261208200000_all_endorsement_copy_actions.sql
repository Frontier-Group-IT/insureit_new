-- Supersede latest-only display-copy restriction; retain immutable source evidence.
do $patch$
declare d text; anchor constant text:=' if p_source_id is distinct from (select e.document_id from public.policy_endorsements e where e.policy_id=p_policy_id order by e.created_at desc,e.id desc limit 1) then raise exception ''ENDORSEMENT_COPY_HISTORICAL''; end if;';
begin
 select pg_get_functiondef('public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint)'::regprocedure) into strict d;
 if length(d)-length(replace(d,anchor,''))<>length(anchor) then raise exception 'Unexpected historical-copy restriction'; end if;
 if position('e.original_document_id=source.id or e.document_id=source.id' in d)=0 or position('for update' in lower(d))=0 or position('ENDORSEMENT_COPY_CHANGED' in d)=0 then raise exception 'Missing copy isolation guards'; end if;
 -- The policy row lock serializes changes, but now() is transaction-start time.
 -- Ensure each new revision sorts after the current revision even in one transaction.
 d:=replace(d,anchor,'');
 if position('insert into public.policy_endorsement_copy_revisions(policy_id,source_document_id,action,storage_path,file_name,file_size,actor_id)' in d)=0 or position('values(p_policy_id,p_source_id,p_action,p_path,p_name,p_size,p_actor) returning id into new_id;' in d)=0 then raise exception 'Unexpected revision insertion'; end if;
 d:=replace(d,'insert into public.policy_endorsement_copy_revisions(policy_id,source_document_id,action,storage_path,file_name,file_size,actor_id)','insert into public.policy_endorsement_copy_revisions(policy_id,source_document_id,action,storage_path,file_name,file_size,actor_id,created_at)');
 d:=replace(d,'values(p_policy_id,p_source_id,p_action,p_path,p_name,p_size,p_actor) returning id into new_id;',$values$values(p_policy_id,p_source_id,p_action,p_path,p_name,p_size,p_actor,greatest(clock_timestamp(),(select r.created_at+interval '1 microsecond' from public.policy_endorsement_copy_revisions r where r.id=current_id))) returning id into new_id;$values$);
 execute d;
end;$patch$;
