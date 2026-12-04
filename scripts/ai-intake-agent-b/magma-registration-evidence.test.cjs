'use strict';
const assert=require('node:assert/strict');
const {magmaRegistrationEvidence:extract}=require('./magma-registration-evidence.cjs');
const make=(a,b)=>'Insured & Vehicle Details\nVehicle Registration No. '+a+'\nPrevious Policy Details\nCERTIFICATE OF INSURANCE CUM SCHEDULE\nRegistration No. & RTA Location\n'+b+' / WAZIR PUR\nIDV (INSURED DECLARED VALUE)';
const cases=[
 ['spaces same',make('DL 8 CAV 9750','DL 8 CAV 9750'),true,'DL8CAV9750'],
 ['collapsed and spaces',make('DL8CAV9750','DL 8 CAV 9750'),true,'DL8CAV9750'],
 ['mismatch',make('DL 8 CAV 9750','DL 8 CAV 9751'),false,null],
 ['missing letter',make('','DL 8 CAV 9750'),false,null],
 ['missing certificate',make('DL 8 CAV 9750',''),false,null],
 ['unrelated number',make('NOT A NUMBER','DL 8 CAV 9750'),false,null]
];
for(const [name,source,verified,registration] of cases){const actual=extract(source);assert.equal(actual.verified,verified,name);assert.equal(actual.registration,registration,name);}
console.log('PASS '+cases.length+'/'+cases.length+' Magma source agreement synthetic cases');
