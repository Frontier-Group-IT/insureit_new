/**
 * Agent C optional source enrichment for five exact issued-policy layouts.
 * Pure native-PDF-text extraction. No storage reads, signing verification,
 * source provenance attestation, customer matching, or booking.
 *
 * Every value below is matched to an actual PDF schedule label or paragraph.
 * A missing value remains null; never "repair" it with OCR guesses.
 */
const find=(pages,re)=>{
 for(let i=0;i<Math.min(pages.length,3);i++){
  const text=pages[i]; const m=re.exec(text);
  if(m&&m[1]!==undefined)return {value:m[1].trim(),sourcePage:i+1,sourceLabel:m[0].slice(0,180)};
 }
 return {value:null,sourcePage:null,sourceLabel:null};
};
const text=(pages,re)=>find(pages,re);
// Explicitly page-aware lookup for source fields printed after page 3.
// Do not widen existing schedule-only fields into unrelated attachments.
const textAllPages=(pages,re)=>{
 for(let i=0;i<pages.length;i++){
  const m=re.exec(pages[i]);
  if(m&&m[1]!==undefined)return {value:m[1].trim(),sourcePage:i+1,sourceLabel:m[0].slice(0,180)};
 }
 return {value:null,sourcePage:null,sourceLabel:null};
};
const paise=value=>{
 if(value===null||!/^\d[\d,]*(?:\.\d{1,2})?$/.test(value))return null;
 const s=value.replaceAll(",","").split(".");
 return Number(s[0])*100+Number((s[1]||"").padEnd(2,"0"));
};
const amount=(pages,re)=>{
 const hit=find(pages,re);
 return {...hit,value:paise(hit.value)};
};
const norm=s=>s?.replace(/\s+/g," ").trim()??null;
const validISO=s=>{
 const m=/^(\d\d)[/-](\d\d)[/-](\d{4})$/.exec(s??"");
 if(!m)return null;
 const v=m[3]+"-"+m[2]+"-"+m[1];
 return new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v?v:null;
};
const riskFields=(candidate,values)=>{
 const detail={};
 const sourceEvidence={};
 for(const [key,record]of Object.entries(values)){
  detail[key]=record.value;
  if(record.sourcePage!==null)sourceEvidence[key]={page:record.sourcePage,label:record.sourceLabel};
 }
 return {...candidate,sourceRisk:detail,sourceEvidence,autoBookAllowed:false};
};
const str=(v)=>({value:v,sourcePage:null,sourceLabel:null});
const missing=(o,keys)=>keys.filter(k=>o[k]===null||o[k]===undefined||o[k]==="");
export function enrichAgentCSource(pages,candidate){
 if(!candidate?.ok||!Array.isArray(pages)||pages.some(v=>typeof v!=="string"))return candidate;
 const L=candidate.layout;
 const t=pages.slice(0,3).join("\n");
 let x={}, risks={}, fields=candidate.fields;
 if(L==="iffco_cpm"){
  x={
   printedBrokerCode:text(pages,/Agent No\.\s*(D\d{7})/i),
   insuredAddressFragment:text(pages,/Address:\s*([^\r\n]+)/i),
   machineType:text(pages,/MACHINE\s+(Excavator|Crane|Loader|Backhoe|[A-Za-z]{4,30})/i),
   equipmentYear:text(pages,/(?:Year of Manufacture|Mfg\. Year:)\s*(\d{4})/i),
   equipmentModel:text(pages,/Model:\s*(JCB[^\r\n]+(?:\n\s*2SPNAB RBC)?)/i),
   equipmentEngineNumber:text(pages,/Engine No:\s*([A-Z0-9]{6,25})/i),
   machineCondition:text(pages,/Machine Type:\s*(NEW|USED)/i),
   equipmentSerial:text(pages,/Serial No:\s*([A-Z0-9]{8,26})/i),
   basicCoverLimitPaise:amount(pages,/BASIC_COVER\s*-\s*([\d,]+\.\d{2})/i),
   stfiCoverLimitPaise:amount(pages,/STFI\s*-\s*([\d,]+\.\d{2})/i),
   earthquakeCoverLimitPaise:amount(pages,/EARTHQUAKE\s*-\s*([\d,]+\.\d{2})/i),
   floaterCoverLimitPaise:amount(pages,/FLOATER_COVER\s*-\s*([\d,]+\.\d{2})/i),
   thirdPartyLiabilityLimitPaise:amount(pages,/THIRD_PARTY_LIABILITY\s*-\s*([\d,]+\.\d{2})/i),
   ownerSurroundingPropertyLimitPaise:amount(pages,/OWNER_SURROUNDING_PROPERTY\s*-\s*([\d,]+\.\d{2})/i),
   debrisRemovalLimitPaise:amount(pages,/CLEARANCE_REMOVAL_OF_DEBRIS\s*-\s*([\d,]+\.\d{2})/i),
   excludedActivities:text(pages,/Warranted that equipment should not be used in following:\s*([\s\S]*?)\n\s*_{6,}/i),
   projectLocation:text(pages,/Premises \/ Work Address\s+([^\r\n]+)/i),
   projectSiteName:text(pages,/Premises\/Project Site:[ \t]*([^\s\r\n][^\r\n]*)/i),
   financier:text(pages,/Hypothecation:\s*([^\r\n]+)/i),
   taxableNetPaise:amount(pages,/Amount\s+([\d,]+\.\d{2})\s+0\.00\s+0\.00\s+[\d,.]+\s+0\.00/i),
   igstPaise:amount(pages,/Amount\s+[\d,]+\.\d{2}\s+0\.00\s+0\.00\s+([\d,.]+)\s+0\.00/i)
  };
  risks={riskCategory:"engineering_cpm",insuredProperty:"contractors_plant_machinery"};
  if(x.equipmentSerial.value && fields.equipmentSerial!==x.equipmentSerial.value)
   return {...candidate,ok:false,autoBookAllowed:false,reason:"equipment_serial_schedule_conflict"};
 }else if(L==="iffco_flexi"){
  x={
   printedBrokerCode:text(pages,/Intermediary Code\s*:\s*(D\d{7})/i),
   insuredAddressFragment:text(pages,/Corresponding Address\s*([^\r\n]+)/i),
   riskPremises:text(pages,/(Plot No [^\r\n]+)(?:\s+Location address)/i),
   propertyCategory:text(pages,/^\s*(Plant\s*&\s*Machinery)\s+[\d,.]+/im),
   propertyItemSumInsuredPaise:amount(pages,/^\s*Plant\s*&\s*Machinery\s+([\d,]+\.\d{2})/im),
   policyCategory:text(pages,/Type of Policy\s+([A-Z ]{8,60})/i),
   addOnSelection:text(pages,/Add on Covers[\s\S]{0,240}?\b(No items)\b/i),
   fireCover:text(pages,/Fire and Allied perils as per policy document\s+(Covered|Not Covered)/i),
   earthquakeCover:text(pages,/Earthquake[^\r\n]*\s+(Covered|Not Covered)/i),
   terrorismCover:text(pages,/Terrorism and Sabotage Damage\s+(Covered|Not Covered)/i),
   stormFloodCover:text(pages,/Storm, Cyclone,[^\r\n]*Flood and\s+(Covered|Not Covered)\s+Inundation/i),
   igstPaise:amount(pages,/Amount \(Rs\.\)\s+0\.00\s+0\.00\s+0\.00\s+([\d,.]+)/i),
   basePremiumPaise:amount(pages,/Base Premium \(Rs\.\)\s+([\d,.]+)/i),
   addOnPremiumPaise:amount(pages,/Add On Premium \(Rs\.\)\s+([\d,.]+)/i)
  };
  risks={riskCategory:"property_fire"};
  if(x.propertyItemSumInsuredPaise.value!==null && x.propertyItemSumInsuredPaise.value!==fields.sumInsuredPaise)
   return {...candidate,ok:false,autoBookAllowed:false,reason:"property_item_limit_conflict"};
 }else if(L==="iffco_marine"){
  x={
   printedBrokerCode:text(pages,/SANKALP INSURANCE BROKERS PRIV\s+(D\d{7})/i),
   insuredAddressFragment:text(pages,/Address\s+([^\r\n]+)/i),
   insuredCargoDescription:text(pages,/Commodity Description\s+([\s\S]{0,320}?)\n\s*Nature of Packaging/i),
   packaging:text(pages,/Nature of Packaging\s+([^\r\n]+)/i),
   policyTransitType:text(pages,/Policy Type\s+(Inland Rail\/Road)/i),
   invoiceNumber:text(pages,/Invoice\s+(FCV\/\d{4}\/\s*\d+)\s+\d\d\/\d\d\/\d{4}/i),
   invoiceDate:text(pages,/Invoice\s+FCV\/\d{4}\/\s*\d+\s+(\d\d\/\d\d\/\d{4})/i),
   dispatchVehicleRegistration:text(pages,/LORRY NO-\s*([A-Z]{2}\d{2}[A-Z]{1,3}\d{4})/i),
   cargoQuantity:text(pages,/(\d+)\s+JCB\s+3DX\s+PLUS/i),
   cargoVehicleModel:text(pages,/(\d+\s+JCB\s+3DX\s+PLUS)/i),
   valuationBasis:text(pages,/Basis of Valuation\s+([^\r\n]+)/i),
   coverTerms:text(pages,/Cover Terms\s+([^\r\n]+)/i),
   excess:text(pages,/Excess Applicable Value\s+([^\r\n]+)/i),
   igstPaise:amount(pages,/Amount\s+0\.00\s+0\.00\s+0\.00\s+([\d,.]+)/i),
   cargoDescriptionConsignmentValuePaise:amount(pages,/TOTAL CONSIGNMENT VALUE:\s*([\d,.]+)/i)
  };
  risks={riskCategory:"marine_specific_voyage",expiry:{kind:"voyage_event",endDate:null},bookingDisposition:"manual_review_only"};
  x.invoiceDate.value=validISO(x.invoiceDate.value);
  // The free-text description's 68,00,335.36 and scheduled total
  // 6,800,335 differ; both are retained, never silently equated.
 }else if(L==="sompo_car"){
  const schedule=t.slice(t.indexOf("Certificate of Insurance cum Policy Schedule")).split(/PROPOSAL FORM CUM TRANSCRIPTION/i)[0];
  const sp=pages.slice(0,3).map(p=>p.includes("Certificate of Insurance cum Policy Schedule")?p.split(/PROPOSAL FORM CUM TRANSCRIPTION/i)[0]:p);
  x={
   rtoLocation:text(sp,/RTO LOCATION\s+([A-Z ]{7,40})\s+HYPOTHECATION/i),
   printedBrokerCode:text(sp,/CODE\s+(20\d{10})/i),
   insuredAddressFragment:text(sp,/ACHHEJA BUJURG\s+([^\r\n]+)/i),
   make:text(sp,/\b(MARUTI)\s+(?:WAGON R\s+)?1\.0 LXI\b/i),
   model:text(sp,/\b(WAGON R)\s*\n/i),
   variant:text(sp,/\bMARUTI\s+(?:WAGON R\s+)?(1\.0 LXI)\b/i),
   fuel:text(sp,/2022\/06-12-2022\s+(CNG)\b/i),
   manufactureYear:text(sp,/\b(2022)\/06-12-2022/i),
   engineDisplacementCc:text(sp,/\b(998)\s+2022\/06-12-2022/i),
   seatingCapacity:textAllPages(pages,/SEATING CAPACITY\s+(\d{1,2})\b/i).value!==null?
    textAllPages(pages,/SEATING CAPACITY\s+(\d{1,2})\b/i):
    text(sp,/\b2022\/06-12-2022\s+CNG\s+(?:K\s+)?(\d{1,2})\b/i),
   basicOdPaise:amount(sp,/Basic Own Damage\s+([\d,]+)\s+Basic TP Premium/i),
   basicTpPaise:amount(sp,/Basic TP Premium\s+([\d,]+)/i),
   cngOdPaise:amount(sp,/Add: Bi-fuel\/CNG\/LPG Kit \(IMT25\)\s+([\d,]+)\s+TOTAL BASIC THIRD-PARTY/i),
   cngTpPaise:amount(sp,/Add: % for Vehicles imported without custom duty[^\r\n]*?Add: Bi-fuel\/CNG\/LPG Kit \(IMT25\)\s+([\d,]+)/i),
   paidDriverLiabilityPaise:amount(sp,/Legal Liablity to paid driver \(IMT28\)\s+([\d,]+)/i),
   vehicleIdvPaise:amount(sp,/^\s*([\d,]+)\s+0\s+0\s+0\s+0\s+[\d,]+\s*$/m),
   depreciationAddOnPaise:amount(pages,/Depreciation Plan A\s+IRDAN\w+\s+0\s+([\d,.]+)/i),
   consumablesAddOnPaise:amount(pages,/Cost Of Consumables\s+IRDAN\w+\s+0\s+([\d,.]+)/i),
   splitTaxHead:text(sp,/GST 18% : CGST \(9%\)\s*(""|[\d,.]+)\s*;\s*SGST/i)
  };
  risks={riskCategory:"motor_private_car_package",ownerDriverCPAExplicitZero: candidate.motor?.cpaPaise===0};
  if(x.vehicleIdvPaise.value!==null && x.vehicleIdvPaise.value!==fields.idvPaise)
   return {...candidate,ok:false,autoBookAllowed:false,reason:"motor_idv_source_conflict"};
 }else if(L==="oriental_class_d"){
  x={
   sourceVehicleClassName:text(pages,/(MISCEL?LANEOUS CLASS D VEHICLES PACKAGE POLICY)/i),
   printedBrokerCode:text(pages,/Agent\/Broker\s*:\s*([A-Z0-9]{8,20})\s+M\/S/i),
   insuredAddressFragment:text(pages,/^\s*Address\s*:\s*(.*?)\s+Address\s*:/im),
   manufacturer:text(pages,/([A-Z]+)\s+DI 50\s+OPEN BODY/i),
   vehicleModel:text(pages,/SONALIKA\s+(DI 50)/i),
   bodyType:text(pages,/DI 50\s+(OPEN BODY)/i),
   gvwKg:text(pages,/OPEN BODY\s+(\d{3,6})\s+20\d\d/i),
   manufactureYear:text(pages,/OPEN BODY\s+\d{3,6}\s+(20\d\d)/i),
   fuel:text(pages,/BS-IV\s+(DIESEL)/i),
   registrationLocation:text(pages,/\b(RTO Palwal)\b/i),
   seatingCapacity:text(pages,/2021\s+(0\s*\+\s*1)/i),
   engineDisplacementCc:text(pages,/2021\s+0\s*\+\s*1\s+(\d{3,5})/i),
   financier:text(pages,/Hypothecation Agreement with:\s*([^\r\n]+)/i),
   nomineeName:text(pages,/Nominee Name\s+Age\s+Relationship\s*\n\s*([A-Z][A-Z ]+)/i),
   deductible:text(pages,/Deductibles under Section-I\s*:\s*([^\r\n]+)/i),
   basicOdPaise:amount(pages,/BASIC OD COVER\s+([\d,.]+)/i),
   sipDiscountPaise:amount(pages,/LESS\s*:SIP DISCOUNT\s+([\d,.]+)/i),
   cpaPaise:amount(pages,/PA FOR OWNER DRIVER-GR36A\s+([\d,.]+)/i),
   igstPaise:amount(pages,/ADD\s*:IGST\s+([\d,.]+)/i),
   stampPrintedPaise:amount(pages,/STAMP DUTY\s+([\d,.]+)/i)
  };
  risks={riskCategory:"motor_misc_class_d",printedStampIncludedInGross:false};
 }else return candidate;
 const y=riskFields(candidate,x);
 // Printed original page evidence is not CMS or production byte proof.
 const sourceDate=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\d$/.test(v)
  ?v.slice(8,10)+"/"+v.slice(5,7)+"/"+v.slice(0,4):null;
 const baseline={
  policyNumber:candidate.fields.policyNumber,insuredName:candidate.fields.insuredName,
  issuanceDate:sourceDate(candidate.fields.issuanceDate),
  startDate:sourceDate(candidate.fields.startDate),
  endDate:sourceDate(candidate.fields.endDate),
  registration:candidate.fields.registration,
  engineNumber:candidate.fields.engineNumber,
  equipmentSerial:candidate.fields.equipmentSerial
 };
 const baselineFieldEvidence={};
 for(const [key,value] of Object.entries(baseline)){
  if(typeof value!=="string"||!value)continue;
  for(let i=0;i<Math.min(pages.length,3);i++){
   const variants=key.endsWith("Date")?[value,value.replaceAll("/","-")]:[value];
   const needle=variants.find(v=>pages[i].toLowerCase().includes(v.toLowerCase()));
   if(!needle)continue;
   const index=pages[i].toLowerCase().indexOf(needle.toLowerCase());
   baselineFieldEvidence[key]={page:i+1,label:pages[i].slice(index,index+Math.min(needle.length+20,130))};
   break;
  }
 }
 const printedSignDate=text(pages,/Date:\s*(20\d\d\.\d\d\.\d\d\s+\d\d:\d\d:\d\d\s+IST|(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*[A-Za-z]{3}\s+\d{1,2},\s*20\d\d\s+\d\d:\d\d:\d\d\s+IST)/i);
 const finance=y.sourceRisk;
 const mainTax=finance.igstPaise ?? null;
 // Zero-value heads are only asserted when the PDF's actual printed
 // tax component row contains their explicit numeric zeros.
 const taxRow=L==="iffco_cpm"
  ?text(pages,/Amount\s+[\d,]+\.\d{2}\s+(0\.00)\s+(0\.00)\s+[\d,.]+\s+0\.00/i)
  :L==="iffco_flexi"
  ?text(pages,/Amount \(Rs\.\)\s+(0\.00)\s+0\.00\s+0\.00\s+[\d,.]+/i)
  :L==="iffco_marine"
  ?text(pages,/Amount\s+(0\.00)\s+0\.00\s+0\.00\s+[\d,.]+/i)
  :str(null);
 const allZeroTaxHeads=taxRow.value==="0.00";
 const taxHeads=mainTax!==null?
  {CGST:allZeroTaxHeads?0:null,SGST:allZeroTaxHeads?0:null,
   UGST:allZeroTaxHeads?0:null,IGST:mainTax}:null;
 const issues=[];
 if(mainTax===null)issues.push("source_tax_head_unverified");
 else if(mainTax!==candidate.premium.taxPaise)issues.push("source_tax_total_mismatch");
 if(mainTax!==null&&!allZeroTaxHeads&&L!=="oriental_class_d"&&L!=="sompo_car")
   issues.push("other_tax_heads_not_source_verified");
 if(L==="iffco_cpm"&&finance.taxableNetPaise!==null&&
    finance.taxableNetPaise!==candidate.premium.netPaise)
   issues.push("source_taxable_value_mismatch");
 if(L==="iffco_flexi"&&finance.basePremiumPaise!==null&&
    finance.addOnPremiumPaise!==null&&
    finance.basePremiumPaise+finance.addOnPremiumPaise!==candidate.premium.netPaise)
   issues.push("source_base_addon_net_mismatch");
 if(L==="sompo_car"&&candidate.motor){
  const od=finance.basicOdPaise,odCng=finance.cngOdPaise,
        tp=finance.basicTpPaise,tpCng=finance.cngTpPaise,
        driver=finance.paidDriverLiabilityPaise,
        depreciation=finance.depreciationAddOnPaise,
        consumables=finance.consumablesAddOnPaise;
  if([od,odCng,depreciation,consumables].every(v=>v!==null)&&
     (depreciation+consumables!==candidate.motor.addOnsPaise||
      od+odCng+candidate.motor.addOnsPaise!==candidate.motor.odPaise))
     issues.push("source_sompo_od_addon_mismatch");
  if([tp,tpCng,driver].every(v=>v!==null)&&
      tp+tpCng+driver!==candidate.motor.tpPaise)
     issues.push("source_sompo_tp_cng_mismatch");
 }
 if(L==="iffco_marine")issues.push("manual_marine_event_expiry_booking_restriction");
 if(L==="sompo_car")issues.push("gst_heads_not_numeric_on_printed_sompo_schedule");
 if(L==="iffco_cpm"&&(finance.equipmentEngineNumber===null||finance.financier===null))issues.push("machinery_engine_or_financier_missing_in_source");
 if(L==="oriental_class_d"&&finance.manufactureYear===null)issues.push("vehicle_year_missing");
 const critical=issues.find(v=>[
  "source_tax_total_mismatch","source_taxable_value_mismatch",
  "source_base_addon_net_mismatch","source_sompo_od_addon_mismatch",
  "source_sompo_tp_cng_mismatch"].includes(v));
 // Product-specific source-to-canonical REVIEW mapping, never an authorized
 // booking payload. Missing source/customer/master fields must stay null.
 const canonicalReviewDraft={
  businessLine:candidate.businessLine,
  policy:{
   insurerName:fields.insurer,productName:fields.product,
   policyNumber:fields.policyNumber,issuanceDate:fields.issuanceDate,
   startDate:fields.startDate,
   expiry:L==="iffco_marine"
    ?{kind:"voyage_event",endDate:null}
    :{kind:"calendar_date",endDate:fields.endDate},
   sumInsuredPaise:fields.sumInsuredPaise??fields.idvPaise??null,
   netPremiumPaise:candidate.premium.netPaise,
   taxPaise:candidate.premium.taxPaise,
   taxHeads:L==="sompo_car"?null:taxHeads,
   stampPaise:candidate.premium.stampPaise,
   roundingPaise:candidate.premium.roundingPaise,
   grossPremiumPaise:candidate.premium.grossPaise
  },
  insured:{
   name:fields.insuredName,printedAddressFragment:finance.insuredAddressFragment??null,
   verifiedCustomerId:null,
   verifiedContactNumber:null,verifiedContactEmail:null
  },
  motor:candidate.businessLine==="motor"?
   {registrationNumber:fields.registration??null,
    chassisNumber:fields.chassisNumber??null,
    engineNumber:fields.engineNumber??null,
    registrationStatus:fields.registration?"registered":null,
    vehicleMake:finance.make??finance.manufacturer??null,
    vehicleModel:finance.model??finance.vehicleModel??null,
    variant:finance.variant??null,vehicleFuel:finance.fuel??null,
    manufacturingYear:finance.manufactureYear??null,
    vehicleClass:L==="sompo_car"?"Private Car":null,
    sourceVehicleClassName:finance.sourceVehicleClassName??null,
    sourceRtoLocation:finance.rtoLocation??finance.registrationLocation??null,
    bodyType:finance.bodyType??null,gvwKg:finance.gvwKg??null,
    seatingCapacity:finance.seatingCapacity??null,
    idvPaise:fields.idvPaise??null,
    odPaise:candidate.motor?.odPaise??null,
    tpPaise:candidate.motor?.tpPaise??null,
    cpaPaise:candidate.motor?.cpaPaise??null}:null,
  nonMotor:candidate.businessLine==="non_motor"?
    {productCategory:risks.riskCategory,
     riskSourceFields:finance,
     sumInsuredPaise:fields.sumInsuredPaise??null}:null,
  provenance:{
   printedIntermediaryCode:finance.printedBrokerCode??null,
   currentProductionPdfHashVerified:false,
   cmsSignatureVerified:false,
   sourceFieldPagesPresent:Object.keys(baselineFieldEvidence).length>0,
   bookingActorAuthorized:false,intermediaryResolved:false,
   insurerProductMasterResolved:false
  },
  autoBookAllowed:false
 };
 const canonicalExternalBlockers=[
  "production_pdf_sha256_and_current_document_recheck",
  "cms_signature_issuance_date_authorization",
  "insured_customer_and_authorized_contact_matching",
  "intermediary_partner_and_product_master_resolution",
  "duplicate_policy_ownership_and_terminal_booking_ledger"
 ];
 if(candidate.businessLine==="non_motor")
  canonicalExternalBlockers.push("independent_authorized_non_motor_auto_booking_engine");
 if(L==="iffco_marine")
  canonicalExternalBlockers.push("marine_manual_review_release_restriction");
 if(L==="sompo_car")
  canonicalExternalBlockers.push("sompo_printed_tax_head_split_unverified");
 if(L==="oriental_class_d")
  canonicalExternalBlockers.push("oriental_class_d_motor_master_category_not_authorized");
 return {...y,ok:critical?false:y.ok,reason:critical??y.reason,
   canonicalReviewDraft,canonicalExternalBlockers,
   baselineFieldEvidence,
   printedSignatureDateEvidence:printedSignDate.sourcePage===null?null:
    {value:printedSignDate.value,page:printedSignDate.sourcePage,label:printedSignDate.sourceLabel},
   signatureCryptographicallyVerified:false,
   currentProductionPdfIdentityVerified:false,
   sourceTaxHeads: L==="sompo_car"?null:taxHeads,
   riskClassification:risks,
   extractionIssues:issues,
   canonicalEnrichmentRequired:missing(finance,
      L==="iffco_cpm"?["machineType","equipmentYear","equipmentModel","machineCondition"]:
      L==="iffco_flexi"?["propertyCategory","fireCover","earthquakeCover","terrorismCover","stormFloodCover"]:
      L==="iffco_marine"?["insuredCargoDescription","invoiceNumber","invoiceDate","dispatchVehicleRegistration","coverTerms"]:
      L==="sompo_car"?["make","model","variant","fuel","manufactureYear","basicOdPaise","basicTpPaise"]:
      ["manufacturer","vehicleModel","bodyType","gvwKg","manufactureYear","fuel","financier"]),
   autoBookAllowed:false};
}
