import test from "node:test";
import assert from "node:assert/strict";
import {extractTataAigTwoWheelerPaidDriverPa as paidDriverPa} from "./tata-aig-two-wheeler-imt17.mjs";
const label="Personal Accident Cover to Paid Driver (IMT 17)\n";
const evidence="No. Of Persons :1\nSum Insured for Paid Driver :10000\n";
const valid="Section - II Liability to Third-Parties (B):\n"+
  "Basic TP Premium ₹ 3,273.00\n"+
  "Compulsory Personal Accident Cover for Owner Driver\n₹ 1,500,000\n₹ 375.00\n"+
  label+evidence+"₹ 35.00\nTotal Liability Premium (B) ₹ 3,683.00\n";
test("printed 35 rupees IMT17 explains two-wheeler liability exactly",()=>{
 const amount=paidDriverPa(valid);
 assert.equal(amount,35);
 assert.equal(3273+375+amount,3683);
});
test("no IMT17 charge returns zero; unrelated owner CPA cannot be imported",()=>{
 assert.equal(paidDriverPa("Basic TP Premium ₹ 3273\nCompulsory PA for Owner Driver ₹ 375"),0);
 assert.equal(paidDriverPa("Legal liability to paid driver ₹ 35.00"),0);
});
test("row printed without rate fails closed instead of borrowing liability total",()=>{
 assert.equal(paidDriverPa(valid.replace("₹ 35.00\n","")),null);
 assert.equal(paidDriverPa(label+"No. Of Persons :1\nSum Insured for Paid Driver :10000\n"+
   "Total Liability Premium (B) ₹ 3,683.00"),null);
 assert.equal(paidDriverPa(label+"No. Of Persons :0\nSum Insured for Paid Driver :10000\n₹ 35.00"),null);
});
test("different or duplicated IMT17 entries cannot silently select one charge",()=>{
 assert.equal(paidDriverPa(valid+label+evidence+"₹ 35.00"),null);
 assert.equal(paidDriverPa(label+"No. Of Persons :1\n"+
   "Sum Insured for Paid Driver :10000\n₹ 35.00\n"+label+evidence+"₹ 45.00"),null);
});
test("missing or foreign text is never treated as verified source",()=>{
 assert.equal(paidDriverPa(null),null);
 assert.equal(paidDriverPa({}),null);
});
