import "server-only";
import {createHash} from "node:crypto";
import {fromBER} from "asn1js";
import {ContentInfo,SignedData} from "pkijs";

const RANGE=/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
const parseIndiaDate=(s:string):string|null=>{
  const m=/^D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})([+-])(\d{2})'?(\d{2})'?$/.exec(s);
  if(!m)return null;
  const [,y,month,day,hour,minute,sec,sign,zh,zm]=m;
  const a=[y,month,day,hour,minute,sec,zh,zm].map(Number);
  if(a[1]<1||a[1]>12||a[2]<1||a[2]>31||a[3]>23||a[4]>59||a[5]>59||a[6]>14||a[7]>59)return null;
  const utc=Date.UTC(a[0],a[1]-1,a[2],a[3],a[4],a[5]);
  const d=new Date(utc);
  if(d.getUTCFullYear()!==a[0]||d.getUTCMonth()!==a[1]-1||d.getUTCDate()!==a[2])return null;
  const offset=(a[6]*60+a[7])*60000*(sign==="+"?1:-1);
  const parts=new Intl.DateTimeFormat("en-GB",{
    timeZone:"Asia/Kolkata",day:"2-digit",month:"2-digit",year:"numeric"
  }).formatToParts(new Date(utc-offset));
  const at=(k:string)=>parts.find(p=>p.type===k)?.value??"";
  const iso=`${at("year")}-${at("month")}-${at("day")}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(iso)?iso:null;
};
export type AgentDIffcoSignature={
  verified:true;date:string;sha256:string;cmsIntegrity:"detached_signature_integrity_verified";
};
/**
 * Verify cryptographic integrity of the actual IFFCO ORIGINAL PDF's one
 * full-document detached CMS signature. Does not assert CA-chain trust.
 * Rejects unsigned incremental revisions, partial signatures, misleading
 * printed "Signature Not Verified" annotations and unrecognized signers.
 */
export async function verifyAgentDIffcoOriginalCms(
  bytes:Uint8Array,printedIssuanceISO:string
):Promise<AgentDIffcoSignature|null>{
  if(bytes.byteLength<1024||bytes.byteLength>15*1024*1024||
      !/^\d{4}-\d{2}-\d{2}$/.test(printedIssuanceISO))return null;
  const text=Buffer.from(bytes).toString("latin1");
  if(!text.startsWith("%PDF-"))return null;
  const hits=[...text.matchAll(RANGE)];
  if(hits.length!==1)return null;
  const [start,len1,start2,len2]=hits[0].slice(1).map(Number);
  if(![start,len1,start2,len2].every(Number.isSafeInteger)||
     start!==0||len1<=0||len2<=0||start2<=len1||
     start2+len2!==bytes.byteLength)return null;
  const excluded=text.slice(len1,start2);
  if(!/^<[0-9a-fA-F]{1024,65536}>$/.test(excluded))return null;
  // Locate the actual signing dictionary around the verified /ByteRange;
  // never take a generic /M from the policy's printed page text.
  const window=text.slice(Math.max(0,hits[0].index!-4096),
    Math.min(text.length,hits[0].index!+4096));
  if(!/\/SubFilter\s*\/(?:adbe\.pkcs7\.detached|ETSI\.CAdES\.detached)\b/i.test(window)||
     !/MOHINDRA\s+SINGH\s+INDOLIA/i.test(window))return null;
  const dates=[...window.matchAll(/\/M\s*\((D:[^)]{14,28})\)/g)];
  if(dates.length!==1)return null;
  const date=parseIndiaDate(dates[0][1]);
  if(!date||date!==printedIssuanceISO)return null;
  try{
    const container=Buffer.from(excluded.slice(1,-1),"hex");
    const decoded=fromBER(container);
    if(decoded.offset<=0||decoded.offset>container.length||
       container.subarray(decoded.offset).some(x=>x!==0))return null;
    const cms=ContentInfo.fromBER(container.subarray(0,decoded.offset));
    if(cms.contentType!==ContentInfo.SIGNED_DATA)return null;
    const signed=new SignedData({schema:cms.content});
    if(signed.signerInfos.length!==1||signed.encapContentInfo.eContent)return null;
    const data=Buffer.concat([Buffer.from(bytes.subarray(0,len1)),
                              Buffer.from(bytes.subarray(start2,start2+len2))]);
    const valid=await signed.verify({signer:0,data:Uint8Array.from(data).buffer,checkChain:false});
    if(!valid)return null;
    return {verified:true,date,sha256:createHash("sha256").update(bytes).digest("hex"),
      cmsIntegrity:"detached_signature_integrity_verified"};
  }catch{return null;}
}
