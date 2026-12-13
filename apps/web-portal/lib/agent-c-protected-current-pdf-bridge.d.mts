export function readCurrentAgentCNonMotorDRequest(input:{
 intakeNumber:string;admin:unknown;
 loadTrustedInactiveN8nExecution:(input:{
  intakeNumber:string;documentId:string;currentPdfSha256:string;
  parserRevision:string|null
 })=>Promise<Record<string,unknown>>;
 extractCurrentPdfPages:(bytes:Uint8Array)=>Promise<string[]>;
 todayISO:string;
}):Promise<{
 ok:boolean;reason?:string;privateRpcRequest?:Record<string,unknown>;
 verifiedStorageAndN8nByteShaParity?:boolean;
 independentCurrentPageParity?:boolean;
 printedFinancialReconciliation?:boolean;
}>;
