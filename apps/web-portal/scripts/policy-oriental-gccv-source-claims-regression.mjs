import assert from "node:assert/strict";
import test from "node:test";
import {evidenceBoundOrientalGccvVehicleClaims as extract} from "../../../infra/n8n-local/parser-fixtures/oriental-gccv-source-claims.mjs";

test("legacy Oriental GCCV model/year/fuel do not appear without printed evidence",()=>{
 assert.deepEqual(extract("THE ORIENTAL INSURANCE COMPANY LIMITED\nGCCV-PUBLIC CARRIERS OTHER THAN THREE WHEELERS PACKAGE"),
  {model:null,year:null,fuel:null});
 assert.deepEqual(extract("UNRELATED MODEL\nISSUE 2013\nDIESEL"),
  {model:null,year:null,fuel:null});
});
test("printed trained model may support nearby fuel/year but cannot infer missing values",()=>{
 assert.deepEqual(extract("Vehicle make/model 2523C TIPPER\nDIESEL\n2013"),
  {model:"2523C TIPPER",year:"2013",fuel:"Diesel"});
 assert.deepEqual(extract("Vehicle make/model 2523C TIPPER\nNo fuel or year printed"),
  {model:"2523C TIPPER",year:null,fuel:null});
});
test("unrelated later pages cannot provide vehicle year or fuel",()=>{
 const text="Vehicle make/model 2523C TIPPER\n"+" ".repeat(325)+"DIESEL 2013";
 assert.deepEqual(extract(text),{model:"2523C TIPPER",year:null,fuel:null});
});
