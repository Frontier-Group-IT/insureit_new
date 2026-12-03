'use strict';
const assert=require('node:assert/strict');
const {classifyUnitedIndiaSource: classify}=require('./uiic-layout-guard.cjs');
const issuer='UNITED INDIA INSURANCE COMPANY LIMITED\nCERTIFICATE OF INSURANCE\n';
const tests=[
 ['existing GCV',issuer+'GCV PUBLIC CARRIER OTHER THAN 3 WHEELER','gcv_package',true],
 ['existing private car',issuer+'PRIVATE CAR - PACKAGE POLICY','private_car_package',true],
 ['new bundled heading',issuer+'PRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER','private_car_bundled',true],
 ['two wheeler TP',issuer+'MOTORCYCLE / SCOOTER - LIABILITY ONLY','two_wheeler_liability',true],
 ['endorsement priority',issuer+'ENDORSEMENT SCHEDULE\nCOMMERCIAL PACKAGE POLICY\nGCV PUBLIC CARRIER OTHER THAN 3 WHEELER','commercial_endorsement',false],
 ['unknown layout',issuer+'SOME OTHER POLICY','unknown',false],
 ['wrong insurer','OTHER GENERAL INSURANCE COMPANY LIMITED\nGCV PUBLIC CARRIER OTHER THAN 3 WHEELER','issuer_mismatch',false],
 ['negative truncated heading',issuer+'MOTORCYCLE / SCOOTER','unknown',false],
 ['negative bundled absence',issuer+'PRIVATE CAR - 1 YEAR OWN DAMAGE','unknown',false],
 ['negative misleading trailer',issuer+'ENDORSEMENT SCHEDULE\nCOMMERCIAL PACKAGE POLICY\nPRIVATE CAR - PACKAGE POLICY','commercial_endorsement',false]
];
for(const [name,source,expected,verified] of tests){const actual=classify(source);assert.equal(actual.kind,expected,name);assert.equal(actual.verified,verified,name);}
console.log('PASS '+tests.length+'/'+tests.length+' synthetic positive/negative classification assertions');
