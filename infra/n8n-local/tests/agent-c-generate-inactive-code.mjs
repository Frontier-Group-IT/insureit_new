#!/usr/bin/env node
/**
 * Generate a self-contained n8n Code node script for Agent B's INACTIVE flow.
 * Only prints JavaScript; never changes a workflow or accesses credentials.
 * Input: item.json.pages = ordered original PDF page texts, plus only
 * independently attested source identity fields when available.
 * Output: sanitized summary, NEVER PII, policy PDFs, or hashes.
 */
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname,join} from "node:path";
const root=join(dirname(fileURLToPath(import.meta.url)),"..","extensions");
function readModule(file){
 const source=readFileSync(join(root,file),"utf8");
 return source.replace(/^import\s+\{[^}]+\}\s+from\s+["'][^"']+["'];?\s*$/gm,"")
   .replace(/^export\s+(?=(?:const|function|class)\s)/gm,"");
}
export function compileAgentCInactiveN8nCode(){
 const parts=[
  "const enrichment = (() => {\n"+readModule("agent-c-canonical-source-enrichment.mjs")+
    "\nreturn {enrichAgentCSource};\n})();",
  "const native = (() => {\nconst {enrichAgentCSource}=enrichment;\n"+
    readModule("agent-c-five-layout-native-source.mjs")+
    "\nreturn {classifyAgentCNativePages,parseAgentCNativePages,parseAgentCCanonicalSourcePages};\n})();",
  "const gate = (() => {\nconst {classifyAgentCNativePages,parseAgentCCanonicalSourcePages}=native;\n"+
    readModule("agent-c-source-candidate.mjs")+
    "\nreturn {assessAgentCParsedOriginal};\n})();",
  "const preview = (() => {\nconst {parseAgentCCanonicalSourcePages}=native;\n"+
    "const {assessAgentCParsedOriginal}=gate;\n"+
    readModule("agent-c-inactive-replay-preview.mjs")+
    "\nreturn {previewAgentCInactiveOriginal};\n})();",
  "return $input.all().map((item)=>({json:preview.previewAgentCInactiveOriginal(item.json??{})}));"
 ];
 return "'use strict';\n"+parts.join("\n");
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])
 process.stdout.write(compileAgentCInactiveN8nCode());
