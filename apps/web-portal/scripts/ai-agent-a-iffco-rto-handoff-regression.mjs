import assert from "node:assert/strict";
import { verifyIffcoRtoHandoff } from "../lib/policy-iffco-handoff-rto-evidence.mjs";
const status = value => ({key:"vehicle_registration_status",value});
const plate = value => ({key:"vehicle_registration_number",value});
const rto = (value,evidence) => ({key:"vehicle_rto_name",value,evidence});
const check = (fields,draft) => verifyIffcoRtoHandoff({fields,draft});
const good = (fields,draft) => assert.deepEqual(check(fields,draft),{ok:true,reason:""});

// Regression: the source-qualified IFFCO assessor explicitly makes geography
// optional. PIR-261202-797E39 is pending registration, lacks RTO city field,
// and has an empty derived RTO city: it MUST NOT need a fictional note.
good([status("registration_pending"),plate("MP/NEW/1234")],
  {rtoName:"",remarks:" IFFCO_FUEL_FROM_JCB_MODEL: source-certified diesel"});
assert.equal(check([status("registration_pending")],
  {rtoName:"",remarks:" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Fictional, MP"}).ok,false);
assert.equal(check([status("registration_pending")],
  {rtoName:"Invented city",remarks:""}).ok,false);
// Registered source without an independently verified RTO-city field must
// also reject an arbitrary derived city (fixes earlier permissive branch).
assert.equal(check([status("registered"),plate("MP09AB1234")],
  {rtoName:"Invented city",remarks:""}).ok,false);

const provisional=[status("registration_pending"),rto("Indore",
  "IFFCO policyholder address city only; NOT registration authority")];
good(provisional,{rtoName:"Indore",remarks:" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Indore, MP."});
assert.equal(check(provisional,{rtoName:"Indore",remarks:""}).ok,false);
assert.equal(check(provisional,{rtoName:"Bhopal",remarks:" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Indore, MP."}).ok,false);

const registered=[status("registered"),plate("MP09AB1234"),
  rto("Indore","Registered plate MP09AB1234 (MP RTO registry); source certified")];
good(registered,{rtoName:"Indore",remarks:" IFFCO_REGISTERED_RTO_FROM_PLATE: Registered plate MP09AB1234 (MP RTO registry); source certified."});
assert.equal(check(registered,{rtoName:"Indore",remarks:""}).ok,false);
assert.equal(check([status("registered"),plate("MP10AB1234"),registered[2]],
  {rtoName:"Indore",remarks:" IFFCO_REGISTERED_RTO_FROM_PLATE: Registered plate MP09AB1234 (MP RTO registry); source certified."}).ok,false);
assert.equal(check([status("registered"),registered[2]],{rtoName:"Indore",remarks:""}).ok,false);
assert.equal(check([status("registration_pending"),rto("Indore","Untrusted OCR")],
 {rtoName:"Indore",remarks:" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Indore, MP."}).ok,false);
assert.equal(check([status("registration_pending"),rto("Indore","Good"),rto("Indore","Good")],
 {rtoName:"Indore",remarks:""}).ok,false);
assert.equal(check([status("registration_pending")],
 {rtoName:"",remarks:" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Indore, MP. IFFCO_REGISTERED_RTO_FROM_PLATE: Registered plate MP09AB1234"}).ok,false);
console.log("PASS: IFFCO RTO provenance regression, 14 positive/negative cases");
