/** Compile-time contract for the GCV-only source verifier. No runtime code. */
export type GcvGvwSourceField = {
  key:string;
  value:string;
  label?:string;
  evidence?:string;
  page?:number|null;
};
export type GcvGvwSourceInput = {
  vehicleClass:string;
  parserId:string;
  checksPassed:number;
  warnings:readonly string[];
  fields:readonly GcvGvwSourceField[];
};
export type GcvGvwDecision =
  | {status:"not_gcv";reason:string}
  | {status:"review";reason:string}
  | {status:"certified";reason:string;gvwKg:number;engineCc:number|null};

export declare function isGcvVehicleClass(value:unknown):boolean;
export declare function gcvGvwGuardMode(input?:{
  mode?:string;
  intakeId?:string;
  canaryIntakeIds?:string;
  enforceAll?:boolean;
}):"off"|"shadow"|"enforce";
export declare function assessVerifiedGcvGvw(input:GcvGvwSourceInput):GcvGvwDecision;
export declare function assessSourceBoundUiicGcvSchedule(input:GcvGvwSourceInput & {pages:readonly string[]}):GcvGvwDecision;
export declare function draftMatchesCertifiedGcvSource(
  savedDraftCapacity:string,rawPdfCapacity:string,
  assessment:GcvGvwDecision|null,
):boolean;
