/** Agent B candidate only: typed source-verification contract; no direct booking authorization. */
export type UiicSourceField={key:string;label:string;value:string;confidence:null;page:number|null;evidence:string};
export type UiicReviewPremium={od:number;tp:number;net:number;gst:number;gross:number;cpa:number};
export type UiicCanonicalSplit={od:string;tp:string;addOnPremium:string;cpa:string;cpaOpted:"Yes"|"No"};
export type UiicVerifiedResult={
 verified:true;reason:"verified_source_review_only";reviewRequired:true;bookingAuthorized:false;
 sourceParserId:string;checksPassed:number;fields:UiicSourceField[];premium:UiicReviewPremium;
 candidateCanonicalPremium:UiicCanonicalSplit;
 vehicleRegistration:{status:string;plate:string|null;chassis:string;engine:string};
 coverage:{odStart:string;odEnd:string;tpStart:string;tpEnd:string;cpaStart:string|null;cpaEnd:string|null};
 blockers:string[];
};
export type UiicHeldResult={
 verified:false;reason:string;reviewRequired:true;bookingAuthorized:false;canonicalCandidate:null;
 fields?:never;premium?:never;candidateCanonicalPremium?:never;checksPassed?:never;
};
export declare function assessUiicVerifiedSourceForCanonicalReview(
 payload:unknown,
 requestIds:{intake_id:string;document_id:string;request_id:string},
):UiicVerifiedResult|UiicHeldResult;
