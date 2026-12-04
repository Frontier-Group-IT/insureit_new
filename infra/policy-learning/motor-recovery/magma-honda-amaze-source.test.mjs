import test from "node:test";
import assert from "node:assert/strict";
import {magmaHondaAmazeSourceRecovery as extract} from "./magma-honda-amaze-source.mjs";
const insurer="Magma General Insurance Limited\nPRIVATE CAR PACKAGE POLICY\n";
const vehicle="Vehicle Make/Model HONDA / AMAZE 1.2 S MT PETROL SPECIAL EDITION\nRTO PALWAL\n";
const waiver="Reason for not opting PA Cover of Owner Driver :\n1) Own multiple vehicles and have opted for PA to Owner Driver cover in the another vehicle insurance policy\n";
const liability="LIABILITY(B)\nBasic - TP 3,416.00\nPA Paid Drivers, Cleaners and Conductors 50.00\n"+
 "Sub Total 3,466.00\nTotal Liability Premium(B) 3,466.00\n";
const filler="Printed terms of policy. ".repeat(30);
const policy=insurer+vehicle+waiver+filler+liability;
const args=["HONDA","AMAZE 1.2 S MT PETROL SPECIAL EDITION","1199"];
test("source-backed Honda Petrol, CPA waiver and printed PA paid-driver value",()=>{
 const result=extract(policy,...args);
 assert.deepEqual(result,{petrolVerified:true,ownerDriverWaived:true,paidDriverPa:50});
 assert.equal(3416+(result.ownerDriverWaived?0:NaN)+result.paidDriverPa,3466);
});
test("generic unselected fuel proposals never certify another vehicle",()=>{
 assert.equal(extract(policy.replace(vehicle,"Fuel Used: Petrol Diesel Electric Hybrid\n"),...args),null);
 assert.equal(extract(policy,"HONDA","AMAZE 1.2 S MT DIESEL SPECIAL EDITION","1199"),null);
 assert.equal(extract(policy,"HONDA","AMAZE 1.2 S MT PETROL SPECIAL EDITION","1497"),null);
 assert.equal(extract(policy.replace("Magma General","OTHER GENERAL"),...args),null);
});
test("CPA waiver must be separately stated; do not invent it",()=>{
 const result=extract(policy.replace(waiver,""),...args);
 assert.equal(result?.ownerDriverWaived,false);
 const contradictory=extract(policy.replace("Sub Total 3,466.00","PA Owner Driver -SI Rs.1500000 450.00\nSub Total 3,466.00"),...args);
 assert.equal(contradictory?.ownerDriverWaived,false);
});
test("missing or duplicate paid-driver PA rows do not borrow another premium",()=>{
 assert.equal(extract(policy.replace("PA Paid Drivers, Cleaners and Conductors 50.00",""),...args)?.paidDriverPa,null);
 assert.equal(extract(policy.replace("Sub Total 3,466.00","PA Paid Drivers, Cleaners and Conductors 50.00\nSub Total 3,466.00"),...args)?.paidDriverPa,null);
});
test("ambiguous vehicle headings or missing text are held",()=>{
 assert.equal(extract(policy+vehicle,...args)?.petrolVerified,true); // header bound: distant text does not overwrite the policy's source header
 assert.equal(extract(insurer+vehicle+vehicle+waiver+filler+liability,...args),null);
 assert.equal(extract(null,...args),null);
});
