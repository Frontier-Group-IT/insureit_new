/**
 * Protected Policy Intake queue -> UI diagnostic sanitization.
 * Never turn a source hold into a successful/verified parser.
 * A DB error can contain arbitrary content: allowlist typed codes only.
 */
const allowedNonN8n=new Set([
 'existing_active_policy_overlap',
 'held_source_or_identity_unverified'
]);
export function displayProtectedIntakeHoldCode(code){
 if(typeof code!=='string'||code.length>240)return null;
 if(/^n8n_[a-z0-9_]{1,235}$/.test(code))return code;
 return allowedNonN8n.has(code)?code:null;
}
