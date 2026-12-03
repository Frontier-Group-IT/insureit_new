export type AgentCNonMotorSourceCandidate={
 product_key:string;insured_name:string|null;policy_number:string|null;
 issuance_date:string|null;start_date:string|null;end_date:string|null;
 sum_insured_paise:number|null;net_paise:number|null;igst_paise:number|null;
 stamp_paise:number|null;rounding_paise:number|null;gross_paise:number|null;
 risk:Record<string,unknown>;source_evidence:Record<string,unknown>;
};
export function mapAgentCToAgentDNonMotorEvidence(
 intakeNumber:string,pages:string[],options?:{todayISO?:string}
):{
 ok:boolean;reason?:string;sourceEvidenceCandidate?:AgentCNonMotorSourceCandidate;
 moneySourceReconciled?:boolean;agentDSqlCompatibilityHolds?:string[];
 sourceFieldMissing?:string[];evidenceFieldKeys?:string[];
};
export function evaluateAgentDIssuanceWindow(
 issuanceISO:string,todayISO:string
):{compatible:boolean;reason:string|null};
