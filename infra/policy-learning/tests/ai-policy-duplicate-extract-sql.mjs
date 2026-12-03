// Emit the generic rules for disposable PostgreSQL. Do not run the
// intentionally exact-two production incident repair in synthetic tests.
import {readFileSync} from "node:fs";
const s=readFileSync(new URL("../../../supabase/migrations/20261203091000_ai_parsed_policy_number_duplicate_routing.sql",import.meta.url),"utf8");
const index=s.indexOf("-- One-time repair:");
if(index<0)throw Error("incident migration boundary missing");
process.stdout.write(s.slice(0,index));
