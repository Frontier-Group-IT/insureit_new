import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {assessPrivateCarPlateFormat} from '../../../packages/policy-learning/policy-learning-registration-pattern.mjs';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
import {mockMagmaPrivateCar} from './fixtures/magma-private-car-synthetic-fixture.mjs';
const file=path.resolve(here,'../extensions/magma-private-car-package-source-candidate.js');
const module={exports:{}};
vm.runInNewContext(fs.readFileSync(file,'utf8'),{module,exports:module.exports});
const parse=module.exports.parseMagmaPrivateCar;

for(const kia of [false,true]){
 const text=mockMagmaPrivateCar({kia});
 const good=parse(text);
 assert.equal(good.ok,true,JSON.stringify(good.warnings));
 assert.equal(Object.keys(good.checks).length,18);
 assert.equal(Object.values(good.checks).filter(Boolean).length,18);
 assert.equal(good.fields.find(f=>f.key==='vehicle_fuel_type')?.value,'Petrol');
 assert.equal(good.fields.find(f=>f.key==='od_premium')?.value,String(good.premium_components.od));
 assert.equal(good.fields.find(f=>f.key==='tp_premium')?.value,String(good.premium_components.tp));
 assert.equal(good.fields.filter(f=>f.key==='od_premium').length,1);
 assert.equal(good.fields.filter(f=>f.key==='tp_premium').length,1);
 assert.equal(good.fields.find(f=>f.key==='vehicle_rto_name')?.value,kia?'GHAZIABAD':'PALWAL');
 assert.equal(good.premium_components.taxRegime,kia?'IGST':'CGST_SGST');
 for(const manipulated of [
   text.replace('Date of Issue : 20/11/2026','No separately printed issuance date'),
   text.replace('TOTAL '+(kia?'18,298.00':'8,547.00'),'TOTAL 99,999.00'),
   text.replace('LL to Paid Driver IMT 28 50.00','LL to Paid Driver IMT 28 500.00'),
   text.replace('Magma General Insurance Limited','Unknown General Insurance Limited'),
   text.replace('Vehicle Make/Model '+(kia?'KIA INDIA PRIVATE LIMITED / ':'RENAULT / '), 'Vehicle Make/Model UNKNOWN / '),
   text.replace(kia?'1497.00 5 0':'999 7 0','2010 5 0')
 ]) assert.equal(parse(manipulated).ok,false,'Manipulated source must fail');
 const absentRto=parse(text.replace(/^RTO .+$/m,''));
 assert.equal(absentRto.ok,true,'Missing optional RTO cannot block extraction');
 assert.equal(absentRto.fields.some(f=>f.key==='vehicle_rto_name'),false);
 const movedCity=parse(text.replace(/^RTO .+$/m,'RTO '+(kia?'PUNE, MAHARASHTRA':'JAIPUR')));
 assert.equal(movedCity.ok,true,'Other dynamically labelled RTO geography is optional');
 assert.equal(movedCity.fields.find(f=>f.key==='vehicle_rto_name')?.value,kia?'PUNE':'JAIPUR');
}

const delhiSingleDigit=mockMagmaPrivateCar().replace('Vehicle Registration No. HR30Z0885','Vehicle Registration No. DL9CBG1234');
const delhiVerified=parse(delhiSingleDigit);
assert.equal(delhiVerified.ok,true,'Verified Delhi class-C 1-digit RTO must pass without changing insurer premiums or fuel evidence');
assert.equal(assessPrivateCarPlateFormat('DL9CBG1234').status,'format_recognized','shared learning rule and insurer parser must agree');
assert.equal(delhiVerified.checks.vehicle_registration_verified,true);
assert.equal(delhiVerified.checks.vehicle_fuel_source_verified,true);
assert.equal(delhiVerified.fields.find(f=>f.key==='vehicle_registration_number')?.value,'DL9CBG1234');
for(const bad of ['DL0CBG1234','DL9SBG1234','MP9CBG1234','DL9C1234','DL9CBG12']){
 const wrong=parse(delhiSingleDigit.replace('DL9CBG1234',bad));
 assert.equal(wrong.ok,false,'Malformed or non-Delhi one-digit RTO cannot pass: '+bad);
 assert.equal(wrong.checks.vehicle_registration_verified,false,bad);
 assert.equal(assessPrivateCarPlateFormat(bad).status,'review','shared learning rule and Magma parser must reject same malformed plate');
}
const unknown=mockMagmaPrivateCar().replace('RENAULT / TRIBER RXE MT','RENAULT / UNKNOWN ELECTRIC MODEL');
assert.equal(parse(unknown).ok,false,'Never infer Petrol merely from Renault make');
console.log('Magma source parser: both tax layouts, 18 checks, optional RTO and negative source tests passed');
