/**
 * Return the exact printed IMT 17 paid-driver PA premium for a Tata AIG
 * bundled two-wheeler schedule. Called ONLY for the two-wheeler layout.
 * Absence means 0; a present but ambiguous/malformed row returns null
 * so the main liability check fails CLOSED, never inventing a premium.
 */
export function extractTataAigTwoWheelerPaidDriverPa(premiumText) {
 if (typeof premiumText !== "string") return null;
 const rows=[...premiumText.matchAll(/\bPersonal Accident Cover to Paid Driver\s*\(IMT\s*17\)/gi)];
 if(rows.length===0)return 0;
 if(rows.length!==1)return null;
 const row=premiumText.slice(rows[0].index,rows[0].index+280).split(/Total Liability Premium/i)[0];
 const found=/Personal Accident Cover to Paid Driver\s*\(IMT\s*17\)\s*No\.?\s*Of Persons\s*:\s*[1-9]\d*\s*Sum Insured for Paid Driver\s*:\s*[\d,]+[ \t]*\n[ \t]*₹[ \t]*([\d,]+(?:\.\d{1,2})?)/i.exec(row);
 if(!found)return null;
 const amount=Number(found[1].replace(/,/g,""));
 return Number.isFinite(amount)&&amount>=0?amount:null;
}
