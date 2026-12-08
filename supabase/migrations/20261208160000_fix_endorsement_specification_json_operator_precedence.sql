-- Production hotfix applied 2026-12-08 as migration 20261208094841.
-- Idempotent forward correction; preserve the canonical function and grants.
DO $patch$
DECLARE
 d text;
 old_expr constant text := $old$(v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity'])$old$;
 new_expr constant text := $new$((v_master->'specification') - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']::text[])$new$;
BEGIN
 SELECT pg_get_functiondef('public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid)'::regprocedure) INTO STRICT d;
 IF strpos(d,old_expr)=0 AND strpos(d,new_expr)>0 THEN RETURN; END IF;
 IF length(d)-length(replace(d,old_expr,'')) <> length(old_expr) THEN
   RAISE EXCEPTION 'Unexpected endorsement specification validation definition';
 END IF;
 EXECUTE replace(d,old_expr,new_expr);
END
$patch$;
