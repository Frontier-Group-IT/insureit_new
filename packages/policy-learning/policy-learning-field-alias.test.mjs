import {strict as assert} from "node:assert";
import {proposeFieldLabelAlias,resolveApprovedFieldLabel} from "./policy-learning-field-alias.mjs";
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
console.log("policy learning approved field label aliases: PASS");
