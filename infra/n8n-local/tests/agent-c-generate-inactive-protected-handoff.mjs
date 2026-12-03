import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
const dir=dirname(fileURLToPath(import.meta.url));
const file=join(dir,"../extensions/agent-c-inactive-protected-handoff.mjs");
const body=readFileSync(file,"utf8").replace(/\bexport function\b/g,"function");
const wrapper="\nconst preview=$input.first()?.json??{};\n"+
 "const trigger=$('Manual Only - No Production').first()?.json??{};\n"+
 "const originalHash=$('Agent B Original Binary SHA256 (INACTIVE ONLY)').first()?.json??{};\n"+
 "const collector=$('Agent C Collect Real Pages (INACTIVE)').first()?.json??{};\n"+
 "return [{json:buildAgentCInactiveProtectedHandoff({trigger,originalHash,collector,preview})}];\n";
const code="'use strict';\n// Generated from Agent C source module; no writes or network.\n"+
 body+wrapper;
if(process.argv.includes("--out"))process.stdout.write(code);
else process.stdout.write(JSON.stringify({
 generator:"agent-c-inactive-protected-handoff",
 nodeName:"Agent C Protected Source Handoff (INACTIVE)",
 sourceModule:"agent-c-inactive-protected-handoff.mjs",
 codeCharacters:code.length,noBooking:true
})+"\n");
