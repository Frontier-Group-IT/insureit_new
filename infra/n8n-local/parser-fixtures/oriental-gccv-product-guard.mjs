// Source-exact isolated prefix of the UNPUBLISHED Oriental GCCV n8n code node.
// No real PDF/sample identifiers or credentials. The positive branch remains in n8n.
function orientalInsurance(t){
 const heading=t.slice(0,10000).replace(/\s+/g,' ');
 const issuerVerified=/THE ORIENTAL INSURANCE COMPANY LIMITED/i.test(heading);
 const exactGccv=/GCCV-PUBLIC CARRIERS OTHER THAN THREE WHEELERS PACKAGE/i.test(heading);
 if(!issuerVerified||!exactGccv){
  // Never apply legacy GCCV source-specific values to an unrelated Oriental product.
  const classD=/MISC(?:ELANEOUS|ELLANEOUS) CLASS D VEHICLES PACKAGE POLICY\s*-\s*ZONE [A-C]/i.test(heading);
  const twoWheeler=/MOTORISED-TWO WHEELERS PACKAGE POLICY\s*-\s*ZONE [A-C]/i.test(heading);
  const reason=!issuerVerified?'oriental_issuer_not_verified':classD
   ?'n8n_layout_untrained_oriental_misc_class_d_package'
   :twoWheeler?'n8n_layout_untrained_oriental_two_wheeler_package'
   :'oriental_gccv_product_layout_mismatch';
  return {contract_version:'1',parser_id:'oriental_gccv_native_pdf',parser_version:'non-tata-cv-v2',
   extraction_method:'native_pdf_text',ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
   checks:{insurer_verified:issuerVerified,trained_gccv_product_verified:false},
   fields:[],warnings:['Unsupported Oriental insurer/product PDF layout: '+reason],
   premium_components:{},error_code:reason};
 }

 return {matchedTrainedGccv:true};
}
export {orientalInsurance};
