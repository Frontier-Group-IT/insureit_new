import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ui=readFileSync('apps/partner-app/app/policy/[id].tsx','utf8');
const start=ui.indexOf('function HistoricalDetails(');
const end=ui.indexOf('\nfunction Card(',start);
assert.ok(start>=0&&end>start,'Historical screen component exists');
const historical=ui.slice(start,end);
assert.match(ui,/<HistoricalDetails\s+version=\{history\[historyIndex\]\}/,'Historical branch renders matching version');
for(const section of ['styles.summaryCard','styles.quickSection','styles.externalSection','styles.policyOverviewSection','styles.premiumSection','styles.salesSection','styles.historicalDocumentSection']) {
  assert.ok(historical.includes(section),'Missing historical reference layout section: '+section);
}
for(const label of ['Quick Actions','Policy Document','Renew Policy','Raise Claim','Customer Details','Customer & Vehicle Details','Policy Overview','Sales ownership','Documents','Endorsement Policy Details','View only']) {
  assert.ok(historical.includes(label),'Missing historical reference heading/action: '+label);
}
for(const key of ['v.policy_number','v.business_line','v.product','v.insured_name','v.registration','v.make','v.model','v.year','v.issuance_date','v.start_date','v.end_date','v.idv','v.net_premium','v.gross_premium']) {
  assert.ok(historical.includes(key)||key==='v.business_line'&&ui.includes(key),'Missing historical snapshot value: '+key);
}
assert.ok(historical.includes('const unavailable = \'Not available in historical snapshot\''),'Missing historical sales attribution must not use current mutable values');
assert.doesNotMatch(historical,/current\.commercial\.|current\.premium\.|current\.policy\.policy_no/,'Never pass current policy values off as historical');
assert.match(ui,/docs\.find\(item => item\.id === version\.document_id\)/,'Historical document identity remains version-specific');
assert.match(ui,/openPartnerPolicyDocument\(id, doc, download\)/,'View/download use existing scoped document URL');
assert.ok(historical.includes('v.document_id?'),'Only show document row for a historical document');
assert.ok(historical.includes('accessibilityRole="button"'),'Historical navigation and copy controls remain accessible');
assert.doesNotMatch(historical,/\.update\(|\.insert\(|\.upsert\(|\.delete\(/,'Historical view must not write policy data');
assert.match(ui,/PartnerCaseBottomNavigation activeTab="Policies"/,'Preserve bottom navigation');
console.log('Partner historical policy card layout parity, historical values and read-only documents verified.');

assert.match(historical,/\{!isOriginal \? <View style=\{styles\.quickSection\}>/,'Quick actions remain for endorsements but are hidden for the original');
assert.match(historical,/\{!isOriginal \? <View style=\{styles\.historyIdentity\}>/,'Original view omits the duplicate historical identity strip');
