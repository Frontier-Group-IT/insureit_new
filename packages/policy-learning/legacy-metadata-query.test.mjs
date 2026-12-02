import {strict as assert} from "node:assert";
import {readFileSync} from "node:fs";
const query=readFileSync(new URL("./legacy-metadata-query.sql",import.meta.url),"utf8");
const body=query.replace(/--[^\n]*/g,"").toLowerCase();
assert.match(body,/^\s*select\s/);
assert.equal(body.includes(";"),true);
assert.equal(body.trim().replace(/;$/,"").includes(";"),false);
for (const forbidden of ["truth_fields","policy_document_id","training_label_id","candidate_payload","baseline_proposal","insured_name","storage_path","policy_number","delete from","update ","insert into","copy ","pg_read_file"]) {
 assert.equal(body.includes(forbidden),false,"forbidden field or operation: "+forbidden);
}
assert.match(body,/cohort_role/);
assert.match(body,/truth_verified_by is not null/);
console.log("legacy metadata query no raw policy fields: PASS");
