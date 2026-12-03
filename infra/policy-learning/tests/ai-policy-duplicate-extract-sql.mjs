// Print only the generic queue/parsed-intake duplicate rules for disposable
// PostgreSQL, omitting the production claim-definition checksum preflight,
// exact-two incident data repair and existing claim RPC replacement.
import {readFileSync} from "node:fs";
const input=readFileSync(new URL("../../../supabase/migrations/20261203091000_ai_parsed_policy_number_duplicate_routing.sql",import.meta.url),"utf8");
const start=input.indexOf("-- Route later Policy Intakes");
const end=input.indexOf("-- One-time repair:",start);
if(start<0||end<=start)throw Error("duplicate migration extraction boundary changed");
process.stdout.write(input.slice(start,end));
