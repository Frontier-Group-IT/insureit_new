// Run only the pinned, single-exclusion ICICI OD claim authorization patch
// in a synthetic PG test; no production incident update or trigger DDL here.
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../../../supabase/migrations/20261203091000_ai_parsed_policy_number_duplicate_routing.sql",import.meta.url),"utf8");
const i=s.lastIndexOf("CREATE OR REPLACE FUNCTION public.claim_ai_auto_booking_icici_od_second_stage_v1");
if(i<0)throw Error("claim patch not present");
process.stdout.write(s.slice(i));
