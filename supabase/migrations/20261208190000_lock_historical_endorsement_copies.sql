-- Serialize copy changes with endorsement saves using the existing policy row lock.
do $patch$
declare d text; anchor constant text:=' select * into source from public.policy_documents where id=p_source_id and policy_id=p_policy_id for update;';
begin
 select pg_get_functiondef('public.manage_endorsement_copy_v1(uuid,uuid,uuid,uuid,text,text,text,bigint)'::regprocedure) into strict d;
 if length(d)-length(replace(d,anchor,''))<>length(anchor) then raise exception 'Unexpected copy management definition'; end if;
 execute replace(d,anchor,$new$
 if p_source_id is distinct from (select e.document_id from public.policy_endorsements e where e.policy_id=p_policy_id order by e.created_at desc,e.id desc limit 1) then raise exception 'ENDORSEMENT_COPY_HISTORICAL'; end if;
 select * into source from public.policy_documents where id=p_source_id and policy_id=p_policy_id for update;$new$);
end;$patch$;
