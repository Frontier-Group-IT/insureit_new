// For disposable PostgreSQL only: run isolated claim/finish DDL, omitting
// the live finalizer checksum and its 11kB canonical function replacement.
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../../../supabase/migrations/20261203094500_icici_od_083dc5_http502_once_retry.sql",import.meta.url),"utf8");
const a=s.indexOf("create table public.policy_intake_ai_icici_od_http502_recovery");
const b=s.indexOf("-- Preserve the entire existing finalizer",a);
if(a<0||b<a)throw Error("HTTP502 fixture extraction anchor changed");
process.stdout.write(s.slice(a,b));
