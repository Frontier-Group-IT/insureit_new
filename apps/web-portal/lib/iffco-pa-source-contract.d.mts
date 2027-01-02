export const PA_PARSER_ID: "iffco_tokio_individual_pa_native_pdf";
export type IffcoPaSourceProof = {
 parserId: typeof PA_PARSER_ID; parserVersion: "iffco-pa-v2"; checksPassed: number;
 sourceSha256: string; fingerprint: string;
 fields: Record<string,string>;
 premium: {net:number;gst:number;gross:number;rounding:number};
 reviewRequired:true;autoFinalizeAllowed:false;
};
export function validateIffcoPaSource(value:unknown,ids:{intakeId:string;documentId:string;requestId:string},pdfBytes:Uint8Array):IffcoPaSourceProof;
