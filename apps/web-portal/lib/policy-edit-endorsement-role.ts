/** Additional role restriction for the Edit Policy header entry only. */
export function canStartPolicyEditEndorsementForRole(role:string|null|undefined):boolean {
  return role==="it_super_user"||role==="it_user"||role==="super_admin";
}
