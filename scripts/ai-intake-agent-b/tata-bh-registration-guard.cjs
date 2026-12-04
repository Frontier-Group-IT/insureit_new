'use strict';
// Evidence guard mirrors existing Tata AIG BH policy date business rule.
// Do not permit mismatched year merely to clear review; do not change signature handling.
function validateBhRegistration(rawPlate, rawDate, asOf='2026-12-03') {
 const plate=String(rawPlate||'').toUpperCase().replace(/[\s-]/g,'');
 const format=/^\d{2}BH(?!0000)\d{4}[A-HJ-NP-Z]{1,2}$/.test(plate);
 const date=String(rawDate||'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
 const actual=date?date[3]+'-'+date[2]+'-'+date[1]:null;
 const parsed=actual&&new Date(actual+'T00:00:00Z');
 const validDate=!!parsed&&!Number.isNaN(parsed.getTime())&&parsed.toISOString().slice(0,10)===actual;
 const plateYear=format?2000+Number(plate.slice(0,2)):null;
 const dateConsistent=Boolean(format&&validDate&&plateYear>=2021&&plateYear<=Number(asOf.slice(0,4))
  &&actual.slice(0,4)===String(plateYear)&&actual<=asOf);
 return {verified:dateConsistent,reason:!format?'bh_format_invalid':!validDate?'date_invalid':!dateConsistent?'bh_registration_year_or_date_conflict':'bh_source_year_date_agree'};
}
module.exports={validateBhRegistration};
