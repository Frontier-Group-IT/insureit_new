// Print only the isolated second-stage ledger/claim/finish SQL for a disposable
// PostgreSQL fixture. Excludes the production finalizer replacement and drift gate.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
const s=readFileSync(new URL("../../../supabase/migrations/20261203070000_ai_icici_od_second_stage_safe_recovery.sql",import.meta.url),"utf8");
const a=s.indexOf("create table public.policy_intake_ai_icici_od_second_stage_attempts");
const b=s.indexOf("-- Existing canonical policy creation",a);
assert.ok(a>=0&&b>a&&s.slice(a,b).includes("finish_ai_auto_booking_icici_od_second_stage_v1"));
process.stdout.write(s.slice(a,b)+"\n");
