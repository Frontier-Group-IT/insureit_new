'use strict';
const assert=require('node:assert/strict');
const {validateBhRegistration:v}=require('./tata-bh-registration-guard.cjs');
const cases=[
 ['source conflict: 26BH but Dec 2025','26 BH 1117 B','29/12/2025',false],
 ['valid 2026 BH example','26 BH 1117 B','29/11/2026',true],
 ['valid 2025 BH example','25 BH 1117 B','29/12/2025',true],
 ['future registration forbidden','26 BH 1117 B','29/12/2026',false],
 ['invalid BH number','26 BH 0000 B','29/11/2026',false],
 ['invalid day','26 BH 1117 B','31/02/2026',false],
 ['state plate not BH','MP20AB1234','29/11/2026',false],
 ['year mismatch backwards','25 BH 1117 B','29/11/2026',false]
];
for(const [name,plate,date,expected] of cases)assert.equal(v(plate,date).verified,expected,name);
console.log('PASS 8/8 BH exact source conflict/positive/negative cases');
