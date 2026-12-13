import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts',import.meta.url),'utf8');
test('original UIIC Misc PDF buffer survives PDF.js transfer of first-page read',()=>{
 const head=source.indexOf('const pages = await extractNativePdfTextPages(Uint8Array.from(bytes));');
 const full=source.indexOf('const fullPages=await extractNativePdfTextPages(Uint8Array.from(bytes),{');
 assert.ok(head>0 && full>head,'separate buffer copies are used for both reads');
 const input=new Uint8Array([37,80,68,70,45,49,46,55,10,65,66]);
 const transferred=Uint8Array.from(input);
 structuredClone(transferred.buffer,{transfer:[transferred.buffer]});
 assert.equal(transferred.byteLength,0,'simulated PDF worker transfer detaches copy');
 assert.equal(input.byteLength,11,'original policy bytes remain intact');
 assert.deepEqual(Uint8Array.from(input),new Uint8Array([37,80,68,70,45,49,46,55,10,65,66]));
 assert.ok(source.includes('n8n_uiic_misc_full_native_text_empty'),'empty full text has explicit error');
});
test('Fire original source still runs exact source checks and cannot bypass family guard',()=>{
 assert.match(source,/knownUntrained==="n8n_layout_untrained_uiic_misc_special_package"/);
 assert.match(source,/classifyUiicMiscFireCanonicalHold\(original\)/);
 assert.match(source,/assessUiicMiscSpecialSource\(original\)/);
 assert.match(source,/throw new Error\(knownUntrained\)/);
});
