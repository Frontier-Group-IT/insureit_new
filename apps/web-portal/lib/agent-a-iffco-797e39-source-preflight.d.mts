export type Iffco797e39Field = {readonly key:string; readonly value:string};
export type Iffco797e39Draft = {
 readonly insurerId:string;readonly policyNo:string;readonly insuredName:string;
 readonly policyProduct:string;readonly vehicleClass:string;
 readonly registrationMode:"registered"|"unregistered";readonly registrationNo:string;
 readonly rtoName:string;readonly remarks:string;readonly chassisNo:string;
 readonly engineNo:string;readonly make:string;readonly model:string;
 readonly manufacturingYear:string;readonly capacity:string;readonly fuelType:string;
 readonly rtoState:string;readonly issuanceDate:string;readonly validFrom:string;
 readonly validUpto:string;readonly tpValidUpto?:string;readonly od:string;
 readonly tp:string;readonly cpa:string;readonly idv:string;
};
export type Iffco797e39SourcePreflightInput = {
 intakeNumber:string;currentDocId:string;queuedDocId:string;
 queueFingerprint:string;previewFingerprint:string;pdfBytes:Uint8Array;
 pdfSha256:string;parserId:string;checksPassed:number;warnings:readonly string[];
 fields:readonly Iffco797e39Field[];insurerMappedId:string;
 draft:Iffco797e39Draft;expectedDraftRevision:number;currentDraftRevision:number;
};
export declare function verifyIffco797e39SourcePreflight(input:Iffco797e39SourcePreflightInput):
 | {readonly ok:true;readonly reason:"";readonly sourceSha256:string;
    readonly documentId:string;readonly fingerprint:string;readonly draftRevision:number}
 | {readonly ok:false;readonly reason:string};
