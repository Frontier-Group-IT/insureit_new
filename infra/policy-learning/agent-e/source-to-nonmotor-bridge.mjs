// Independent bridge: Agent C's executable source-page contract -> Agent D's actual SQL.
// The pages are C's representative test text, NOT authenticated original PDF bytes.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=process.cwd();
const cRoot=path.join(root,'agent-c/infra/n8n-local');
const dRoot=path.join(root,'agent-d/infra/policy-learning/agent-d');
const testText=fs.readFileSync(path.join(cRoot,'tests/agent-c-agent-d-nonmotor-evidence.test.mjs'),'utf8');
const sourcePages={};
for(const key of ['cpm','flexi']){
 const match=testText.match(new RegExp('const '+key+'=(\\[[\\s\\S]*?\\])\\.join\\("\\\\n"\\);'));
 assert(match, 'Missing exact Agent C '+key+' source-page fixture');
 sourcePages[key]=vm.runInNewContext(match[1]+'.join("\\n")',Object.create(null),{timeout:1000});
}
const {mapAgentCToAgentDNonMotorEvidence:map}=await import(pathToFileURL(path.join(cRoot,'extensions/agent-c-agent-d-nonmotor-evidence.mjs')).href);
const config=[
 {key:'cpm',id:'PIR-261202-41FF80',issuance:'2026-11-25',sum:685000000,net:1483000,tax:266940,rounding:0,gross:1749940},
 {key:'flexi',id:'PIR-261202-9A7F7D',issuance:'2026-11-20',sum:78470000,net:81649,tax:14697,rounding:-46,gross:96300}
];
const rows=config.map(x=>{
 const result=map(x.id,[sourcePages[x.key]],{todayISO:'2026-12-03'});
 assert.equal(result.ok,true,JSON.stringify({id:x.id,reason:result.reason,missing:result.sourceFieldMissing}));
 assert.deepEqual(result.agentDSqlCompatibilityHolds,[]);
 assert.equal(result.autoBookAllowed,false);
 assert.equal(result.certifiedForDatabaseInsert,false);
 const p=result.sourceEvidenceCandidate;
 for(const [k,v] of Object.entries({issuance_date:x.issuance,sum_insured_paise:x.sum,net_paise:x.net,igst_paise:x.tax,rounding_paise:x.rounding,gross_paise:x.gross}))assert.equal(p[k],v,x.id+' '+k);
 assert(p.policy_number&&p.insured_name&&p.start_date&&p.end_date&&p.risk&&p.source_evidence);
 return {...x,...p};
});
const sqlEsc=x=>String(x).replaceAll("'","''");
const lit=x=>"'"+sqlEsc(x)+"'";
const jsonLit=x=>lit(JSON.stringify(x))+'::jsonb';
const choose=(field,formatter=lit)=>'case when i.intake_number like '+lit('%41FF80')+' then '+formatter(rows[0][field])+' else '+formatter(rows[1][field])+' end';
const chooseSql=(a,b)=>'case when i.intake_number like '+lit('%41FF80')+' then '+a+' else '+b+' end';
let sql=fs.readFileSync(path.join(dRoot,'atomic-nonmotor-test.sql'),'utf8');
function replaceExactly(oldValue,newValue){const count=sql.split(oldValue).length-1;assert.equal(count,1,'Expected one original D fixture expression: '+oldValue.slice(0,110));sql=sql.replace(oldValue,newValue);}
const customerSql="insert into public.customers(id,contact_name,phone) values ('00000000-0000-4000-8000-000000000002','Synthetic Customer','9876543210');";
replaceExactly(customerSql,"insert into public.customers(id,contact_name,phone) values ('00000000-0000-4000-8000-000000000002',"+lit(rows[0].insured_name)+",'9876543210'),('00000000-0000-4000-8000-000000000006',"+lit(rows[1].insured_name)+",'9876543210');");
const start=sql.indexOf('select public.certify_agent_d_nonmotor_source_v1(');
const end=sql.indexOf('from public.policy_intake_ai_processing_queue q join public.policy_intake_requests i on i.id=q.intake_id;',start);
assert(start>0&&end>start);
let q=sql.slice(start,end);
const originalCustomer="'00000000-0000-4000-8000-000000000002'";
assert.equal(q.split(originalCustomer).length-1,1);
q=q.replace(originalCustomer,chooseSql("'00000000-0000-4000-8000-000000000002'::uuid","'00000000-0000-4000-8000-000000000006'::uuid"));
q=q.replace("'Synthetic Customer',",choose('insured_name')+',');
q=q.replace("'SYNTH-'||i.intake_number,",choose('policy_number')+',');
q=q.replace("(now() at time zone 'Asia/Kolkata')::date,'verified_printed_issue_date',(now() at time zone 'Asia/Kolkata')::date,(now() at time zone 'Asia/Kolkata')::date+365,",choose('issuance_date',v=>lit(v)+'::date')+",'verified_printed_issue_date',"+choose('start_date',v=>lit(v)+'::date')+','+choose('end_date',v=>lit(v)+'::date')+',');
q=q.replace('10000000,case when i.intake_number',choose('sum_insured_paise',String)+',case when i.intake_number');
const riskStart=q.indexOf('case when i.intake_number like \'%41FF80\' then \'{"machineType"');
const evidenceEnd=q.indexOf('from public.policy_intake_ai_processing_queue',0);
assert(riskStart>0);
q=q.slice(0,riskStart)+choose('risk',jsonLit)+',\n'+choose('source_evidence',jsonLit)+')\n';
sql=sql.slice(0,start)+q+sql.slice(end);
for(const [oldValue,field] of [
 ["case when i.intake_number like '%41FF80' then 1483000 else 81649 end",'net_paise'],
 ["case when i.intake_number like '%41FF80' then 266940 else 14697 end",'igst_paise'],
 ["case when i.intake_number like '%41FF80' then 0 else -46 end",'rounding_paise'],
 ["case when i.intake_number like '%41FF80' then 1749940 else 96300 end",'gross_paise']])replaceExactly(oldValue,choose(field,String));
fs.writeFileSync('/tmp/agent-e-c-to-d-booking.sql',sql);
fs.writeFileSync('/tmp/agent-e-c-source-contract.json',JSON.stringify(rows.map(({id,product_key,issuance_date,start_date,end_date,sum_insured_paise,net_paise,igst_paise,rounding_paise,gross_paise})=>({id,product_key,issuance_date,start_date,end_date,sum_insured_paise,net_paise,igst_paise,rounding_paise,gross_paise})),null,2));
console.log('SOURCE CONTRACT PASS: C parser outputs fed without amount/date overrides to D certification: '+rows.map(x=>x.id).join(', '));
console.log('NOT PROVEN: private PDF bytes, production fingerprint, inactive n8n, authenticated customer/actor');
