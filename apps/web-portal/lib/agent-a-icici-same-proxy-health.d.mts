export declare const ICICI_ALLOWED_HEALTH_URL:"https://n8n.nishant.uk/healthz";
export type AgentAIciciHealthResponse={
 readonly route:"healthz";readonly status:number;readonly headersMs:number;
 readonly totalMs:number;readonly bodyBytes:number;readonly bodyCompleted:true;
 readonly reachable:boolean;readonly sameProxyHost:true;readonly webhookPostProven:false;
};
export declare function probeAgentAIciciSameHostHealth(input?:{
 fetchImpl?:typeof fetch;timeoutMs?:number;
}):Promise<AgentAIciciHealthResponse>;
