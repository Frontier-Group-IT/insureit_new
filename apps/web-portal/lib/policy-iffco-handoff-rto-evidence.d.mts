/**
 * Source-qualified IFFCO RTO identity proof used during canonical conversion.
 *
 * This declaration belongs to policy-iffco-handoff-rto-evidence.mjs (NodeNext
 * .mjs/.d.mts pairing), not to arbitrary JavaScript modules.
 */
export interface IffcoRtoSourceField {
  readonly key: string;
  readonly value: string;
  readonly evidence?: string | null;
}

export interface IffcoRtoDraft {
  readonly rtoName?: string | null;
  readonly remarks?: string | null;
}

export type IffcoRtoHandoffDecision =
  | { readonly ok: true; readonly reason: "" }
  | { readonly ok: false; readonly reason: string };

export declare function verifyIffcoRtoHandoff(
  input: {
    readonly fields: readonly IffcoRtoSourceField[];
    readonly draft: IffcoRtoDraft;
  }
): IffcoRtoHandoffDecision;
