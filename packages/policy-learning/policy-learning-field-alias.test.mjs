import {strict as assert} from "node:assert";
import {proposeFieldLabelAlias,resolveApprovedFieldLabel,normalizeApprovedFieldLabel} from "./policy-learning-field-alias.mjs";
const proposal=proposeFieldLabelAlias({
 insurer:"Fictional General Insurance",product:"Private Car Package",
 label:"Engine No.",fieldKey:"vehicle_engine_number",sourceCaseKind:"synthetic"
});
assert.equal(proposal.status,"candidate");
assert.equal(proposal.bookingAuthority,false);
assert.equal(JSON.stringify(proposal).includes("vehicle_engine_number"),true);
assert.equal(resolveApprovedFieldLabel({insurer:"Fictional General Insurance",product:"Private Car Package",label:"Engine No."},[proposal]).status,"review");
const approved={...proposal,status:"approved",version:1,approval:{regressionCases:["valid_label","wrong_insurer"]}};
const result=resolveApprovedFieldLabel({insurer:proposal.insurer,product:proposal.product,label:"engine no."},[approved]);
assert.equal(result.status,"mapped");
assert.equal(result.fieldKey,"vehicle_engine_number");
assert.equal(result.valueVerified,false);
assert.equal(result.bookingAuthority,false);
assert.equal(resolveApprovedFieldLabel({insurer:"Other Insurer",product:proposal.product,label:"Engine No."},[approved]).status,"review");
assert.equal(resolveApprovedFieldLabel({insurer:proposal.insurer,product:"Commercial Package",label:"Engine No."},[approved]).status,"review");
assert.equal(resolveApprovedFieldLabel({insurer:proposal.insurer,product:proposal.product,label:"Engine No."},
 [approved,{...approved,fieldKey:"vehicle_chassis_number"}]).reason,"ambiguous_field_alias");
assert.throws(()=>proposeFieldLabelAlias({insurer:proposal.insurer,product:proposal.product,label:"9876543210 Customer",fieldKey:"vehicle_engine_number",sourceCaseKind:"synthetic"}));
assert.throws(()=>proposeFieldLabelAlias({insurer:proposal.insurer,product:proposal.product,label:"Engine No.",fieldKey:"customer_mobile",sourceCaseKind:"synthetic"}));

assert.equal(normalizeApprovedFieldLabel("Engine No."),"ENGINE NUMBER");
assert.equal(normalizeApprovedFieldLabel("Engine Number:"),"ENGINE NUMBER");
for (const label of ["ENGINE NUMBER","Engine No:","engine no","Engine-Number"]) {
  const variation=resolveApprovedFieldLabel({insurer:proposal.insurer,product:proposal.product,label},[approved]);
  assert.equal(variation.status,"mapped",label);
  assert.equal(variation.valueVerified,false,label);
}
assert.equal(resolveApprovedFieldLabel({insurer:proposal.insurer,product:proposal.product,label:"Chassis Number"},[approved]).status,"review");
assert.equal(resolveApprovedFieldLabel({insurer:proposal.insurer,product:proposal.product,label:"Engine 9876543"},[approved]).reason,"invalid_label_or_scope");
console.log("policy learning approved field label aliases: PASS");
