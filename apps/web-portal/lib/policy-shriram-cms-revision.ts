/**
 * Shriram original PDF signature verification where an incremental revision
 * follows a signed revision. Every result is EVIDENCE ONLY, not booking authority.
 * The cryptographic signature has no independent certificate-chain trust here.
 */
import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {fromBER} from "asn1js";
import {Certificate,ContentInfo,IssuerAndSerialNumber,SignedData} from "pkijs";
import {getDocumentProxy} from "unpdf";
import {verifyOrientalCmsSigningDate} from "./policy-oriental-cms-issuance";

const BYTE_RANGE=/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
const MAX_PDF_BYTES=15*1024*1024;
const EXPECTED_ORGANIZATION="shriram general insurance company limited";
const sha256=(data:Uint8Array)=>createHash("sha256").update(data).digest("hex");

export type ShriramSignedRevisionEvidence={
 date:string;
 originalSha256:string;
 signedRevisionSha256:string;
 signedRevisionEnd:number;
 hasUnsignedTail:boolean;
 source:"cms_signed_attribute_signing_time";
 verification:"detached_signature_and_visible_revision_integrity";
 certificateChainTrusted:false;
 bookingAuthorized:false;
};

/** Only an authenticated signer certificate for the expected organization. */
function signerOrganizationMatches(gap:string):boolean {
 try {
  if(!/^<[0-9A-Fa-f]{1024,65536}>$/.test(gap))return false;
  const padded=Buffer.from(gap.slice(1,-1),"hex");
  const parsed=fromBER(padded);
  if(parsed.offset<=0||parsed.offset>padded.length
    ||padded.subarray(parsed.offset).some(b=>b!==0))return false;
  const envelope=ContentInfo.fromBER(padded.subarray(0,parsed.offset));
  if(envelope.contentType!==ContentInfo.SIGNED_DATA)return false;
  const signed=new SignedData({schema:envelope.content});
  if(signed.signerInfos.length!==1||signed.encapContentInfo.eContent)return false;
  const sid=signed.signerInfos[0].sid;
  if(!(sid instanceof IssuerAndSerialNumber))return false;
  const matches=(signed.certificates??[]).filter((cert):cert is Certificate=>
    cert instanceof Certificate
    &&cert.serialNumber.isEqual(sid.serialNumber)
    &&cert.issuer.isEqual(sid.issuer)
    &&cert.subject.typesAndValues.some(attr=>
      attr.type==="2.5.4.10" // X.509 organizationName
      &&String((attr.value.valueBlock as {value?:unknown}).value??"")
        .trim().toLowerCase()===EXPECTED_ORGANIZATION));
  return matches.length===1;
 }catch{return false;}
}

/** Fails closed if an unsigned incremental update changes any visible page.
 * Compare PDF.js display operators AND annotations, rather than text alone:
 * an overlay can change a visible policy without changing extracted text.
 */
async function unchangedVisiblePages(current:Uint8Array,signed:Uint8Array):Promise<boolean>{
 let now:Awaited<ReturnType<typeof getDocumentProxy>>|null=null;
 let prior:Awaited<ReturnType<typeof getDocumentProxy>>|null=null;
 try {
  [now,prior]=await Promise.all([
    getDocumentProxy(Uint8Array.from(current),{disableFontFace:true}),
    getDocumentProxy(Uint8Array.from(signed),{disableFontFace:true}),
  ]);
  if(now.numPages<1||now.numPages>16||now.numPages!==prior.numPages)return false;
  for(let i=1;i<=now.numPages;i++){
   const [n,p]=await Promise.all([now.getPage(i),prior.getPage(i)]);
   try {
    if(n.rotate!==p.rotate||!isDeepStrictEqual(n.view,p.view)
      ||n.userUnit!==p.userUnit)return false;
    const [nOp,pOp,nAnnotations,pAnnotations]=await Promise.all([
      n.getOperatorList(),p.getOperatorList(),
      n.getAnnotations({intent:"display"}),p.getAnnotations({intent:"display"}),
    ]);
    if(!isDeepStrictEqual(nOp.fnArray,pOp.fnArray)
      ||!isDeepStrictEqual(nOp.argsArray,pOp.argsArray)
      ||!isDeepStrictEqual(nAnnotations,pAnnotations))return false;
   }finally{n.cleanup();p.cleanup();}
  }
  return true;
 }catch{return false;}
 finally{
  // unpdf's public proxy typings omit destroy(), though the underlying
  // PDF.js document implements it. Cleanup is optional and never affects
  // whether mismatched page evidence is rejected.
  const dispose=async(doc:unknown)=>{
   const fn=(doc as {destroy?:()=>void|Promise<void>}|null)?.destroy;
   if(typeof fn==="function")await fn.call(doc);
  };
  await Promise.allSettled([dispose(now),dispose(prior)]);
 }
}

/** Read only. Caller is responsible for minting the CURRENT private PDF URL. */
export async function verifyShriramSignedRevisionDate(
 bytes:Uint8Array,
):Promise<ShriramSignedRevisionEvidence|null>{
 if(!(bytes instanceof Uint8Array)||bytes.byteLength<1024||bytes.byteLength>MAX_PDF_BYTES)
  return null;
 const raw=Buffer.from(bytes).toString("latin1");
 if(!raw.startsWith("%PDF-"))return null;
 const ranges=[...raw.matchAll(BYTE_RANGE)];
 if(ranges.length!==1)return null;
 const [start,firstLen,secondStart,secondLen]=ranges[0].slice(1).map(Number);
 if(![start,firstLen,secondStart,secondLen].every(Number.isSafeInteger)
   ||start!==0||firstLen<=0||secondStart<=firstLen||secondLen<=0
   ||secondStart+secondLen>bytes.byteLength)return null;
 const gap=raw.slice(firstLen,secondStart);
 if(!signerOrganizationMatches(gap))return null;
 const end=secondStart+secondLen;
 const signedRevision=bytes.slice(0,end);
 // Reuse the cryptographic CMS, protected signingTime, and PDF /M equality
 // verifier on the signed revision; do not trust unprotected PDF metadata.
 const signedProof=await verifyOrientalCmsSigningDate(signedRevision);
 if(!signedProof)return null;
 if(end<bytes.byteLength
   &&!(await unchangedVisiblePages(bytes,signedRevision)))return null;
 return {
  date:signedProof.date,
  originalSha256:sha256(bytes),
  signedRevisionSha256:signedProof.documentSha256,
  signedRevisionEnd:end,
  hasUnsignedTail:end<bytes.byteLength,
  source:"cms_signed_attribute_signing_time",
  verification:"detached_signature_and_visible_revision_integrity",
  certificateChainTrusted:false,
  bookingAuthorized:false,
 };
}
