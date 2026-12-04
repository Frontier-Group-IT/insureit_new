/** Asset paths for the approved 12-image INSUREIT Non-Motor/Life/Health pack. */
const ROOT = "/assets/policy-category-icons/";
const ICON = {
  life: "Life.png",
  health: "Health.png",
  personalAccident: "Personal_Accident.png",
  fireProperty: "Fire_and_Property.png",
  employeeCompensation: "Employee_Compensation.png",
  burglary: "Burglary.png",
  travel: "Travel.png",
  marine: "Marine.png",
  engineering: "Engineering.png",
  liability: "Liability.png",
  package: "Package_Policy.png",
  other: "Other.png",
} as const;

function normalized(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function policyCategoryArtwork(businessLine: string | null | undefined, category: string | null | undefined): string | null {
  const line=normalized(businessLine);
  const type=normalized(category);
  if (line==="life" || line==="life insurance") return ROOT+ICON.life;
  if (line==="health" || line==="health insurance") return ROOT+ICON.health;
  if (line!=="non motor" && line!=="nonmotor") return null;
  if (/personal accident|^pa$/.test(type)) return ROOT+ICON.personalAccident;
  if (/fire|property/.test(type)) return ROOT+ICON.fireProperty;
  if (/employee compensation|workmen compensation|workers compensation/.test(type)) return ROOT+ICON.employeeCompensation;
  if (/burglary|theft/.test(type)) return ROOT+ICON.burglary;
  if (/travel/.test(type)) return ROOT+ICON.travel;
  if (/marine|cargo|transit/.test(type)) return ROOT+ICON.marine;
  if (/engineering|construction|machinery breakdown/.test(type)) return ROOT+ICON.engineering;
  if (/liability|indemnity/.test(type)) return ROOT+ICON.liability;
  if (/package|shopkeeper/.test(type)) return ROOT+ICON.package;
  return ROOT+ICON.other;
}

/** Legacy external policies do not have business_line or non-motor_details.
 * Never infer Non-Motor from a missing vehicle or generic motor policy type.
 * Render category imagery only for an explicit life/health/non-motor label.
 */
export function externalPolicyCategoryArtwork(policyType: string | null | undefined): string | null {
  const kind=normalized(policyType);
  if (/^(life|life insurance|term life|term insurance|endowment|annuity|pension)$/.test(kind)) return ROOT+ICON.life;
  if (/^(health|health insurance|mediclaim|family floater|critical illness)$/.test(kind)) return ROOT+ICON.health;
  if (/^(personal accident|fire|fire and property|property|employee compensation|workmen compensation|burglary|travel|marine|marine cargo|engineering|liability|package policy|non motor|non motor insurance|other non motor)$/.test(kind)) return policyCategoryArtwork("Non Motor",kind);
  return null;
}
