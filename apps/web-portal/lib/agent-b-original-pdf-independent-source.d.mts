import type {SupabaseClient} from "@supabase/supabase-js";
export type AgentBOriginalPdfProof={
 ok:boolean;code:string;autoBookAllowed:false;
 intakeNumber?:string;documentId?:string;originalPdfSha256?:string;
 originalExecutionId?:string;originalPdfBytes?:number;parserId?:string|null;
 parserRevision?:string|null;processingFingerprint?:string|null;
 pageEvidence?:Array<{page:number;chars:number;textSha256:string}>;
 independentCurrentStorageShaVerified?:boolean;sourceAdmitted?:false;
};
export const AGENT_B_PRIOR_ORIGINAL_EXECUTIONS:Readonly<Record<string,{executionId:string;checks:number|null}>>;
export function certifyCurrentOriginalAgainstN8n(input:{
 intakeNumber:string;sourceDb:SupabaseClient;
 loadN8nExecution:(executionId:string)=>Promise<unknown>;
}):Promise<AgentBOriginalPdfProof>;
