import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import ts from "typescript";

const dir=mkdtempSync(join(tmpdir(),"insureit-shriram-cms-"));
const lib=new URL("../lib/",import.meta.url);
const compiled=["policy-oriental-cms-issuance","policy-shriram-cms-revision"];
const saved=[];
try{
  for(const name of compiled){
    const raw=readFileSync(new URL(name+".ts",lib),"utf8")
      .replace('"./policy-oriental-cms-issuance"','"./policy-oriental-cms-issuance.mjs"');
    const js=ts.transpileModule(raw,{compilerOptions:{
      target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,
    }}).outputText;
    const dest=new URL(name+".mjs",lib);
    writeFileSync(dest,js);
    saved.push(dest);
  }
  const {verifyShriramSignedRevisionDate:verify}=await import(new URL("policy-shriram-cms-revision.mjs",lib).href);
  const {verifyOrientalCmsSigningDate:verifyCms}=await import(new URL("policy-oriental-cms-issuance.mjs",lib).href);

  function makePdf(){
    const pad="<"+"0".repeat(32768)+">";
    const num=()=> "0000000000";
    // Derive the printed PDF /M instant from today's UTC clock so this
    // regression remains valid after the original incident date.
    const utc=new Date();
    const padDate=v=>String(v).padStart(2,"0");
    const pdfM="D:"+utc.getUTCFullYear()
      +padDate(utc.getUTCMonth()+1)+padDate(utc.getUTCDate())
      +padDate(utc.getUTCHours())+padDate(utc.getUTCMinutes())
      +padDate(utc.getUTCSeconds())+"+00'00'";
    const objs=[
     "<< /Type /Catalog /Pages 2 0 R /AcroForm 5 0 R >>",
     "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
     "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R /Annots [6 0 R] >>",
     "<< /Length 0 >>\nstream\n\nendstream",
     "<< /Fields [6 0 R] /SigFlags 3 >>",
     "<< /Type /Annot /Subtype /Widget /FT /Sig /T (Signature) /Rect [0 0 0 0] /P 3 0 R /V 7 0 R >>",
     "<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /M ("+pdfM+") /ByteRange [0 "+num()+" "+num()+" "+num()+"] /Contents "+pad+" >>",
    ];
    let out="%PDF-1.7\n",offsets=[0];
    objs.forEach((o,i)=>{offsets.push(Buffer.byteLength(out));out+=(i+1)+" 0 obj\n"+o+"\nendobj\n";});
    const xref=Buffer.byteLength(out);
    out+="xref\n0 8\n0000000000 65535 f \n";
    offsets.slice(1).forEach(offset=>{out+=String(offset).padStart(10,"0")+" 00000 n \n";});
    out+="trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
    const gapStart=out.indexOf(pad,out.indexOf("7 0 obj"));
    const gapEnd=gapStart+pad.length;
    assert(gapStart>0);
    const range=/\/ByteRange \[0 0000000000 0000000000 0000000000\]/;
    const before=out.match(range)?.[0];
    assert(before);
    const replacement="/ByteRange [0 "+String(gapStart).padStart(10,"0")+" "+
      String(gapEnd).padStart(10,"0")+" "+
      String(Buffer.byteLength(out)-gapEnd).padStart(10,"0")+"]";
    assert.equal(replacement.length,before.length);
    out=out.replace(range,replacement);
    return {pdf:Buffer.from(out),first:gapStart,last:gapEnd};
  }

  const cert=join(dir,"cert.pem"),key=join(dir,"key.pem");
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1",
    "-subj","/O=Shriram General Insurance Company Limited/CN=Test Certificate",
    "-keyout",key,"-out",cert],{stdio:"ignore"});
  const {pdf,first,last}=makePdf();
  const unsigned=join(dir,"unsigned.bin"),signature=join(dir,"signature.der");
  writeFileSync(unsigned,Buffer.concat([pdf.subarray(0,first),pdf.subarray(last)]));
  execFileSync("openssl",["cms","-sign","-binary","-in",unsigned,
    "-signer",cert,"-inkey",key,"-outform","DER","-out",signature,
    "-md","sha256","-nosmimecap"],{stdio:"ignore"});
  const hex=readFileSync(signature).toString("hex");
  assert(hex.length<=32768);
  const final=Buffer.from(pdf);
  final.write("<"+hex.padEnd(32768,"0")+">",first,"ascii");
  // Correct-organization cryptographic signature is *not* chain trust or
  // automatic permission to book a policy.
  // The same valid detached CMS must fail when an unrelated insurer
  // claims it. Exact certificate organization + signer SID are mandatory.
  assert.equal((await verifyCms(final,"Shriram General Insurance Company Limited"))?.date?.length,10);
  assert.equal(await verifyCms(final,"The Oriental Insurance Company Limited"),null);
  const clean=await verify(final);
  assert.equal(clean?.bookingAuthorized,false);
  assert.equal(clean?.certificateChainTrusted,false);
  assert.equal(clean?.hasUnsignedTail,false);
  assert.equal(clean?.originalSha256,clean?.signedRevisionSha256);

  const withTail=Buffer.concat([final,Buffer.from("\n% appended unsigned non-visual metadata\n")]);
  const benign=await verify(withTail);
  assert.equal(benign?.hasUnsignedTail,true);
  assert.equal(benign?.signedRevisionSha256,clean?.signedRevisionSha256);
  assert.notEqual(benign?.originalSha256,clean?.originalSha256);

  const changed=Buffer.from(final);
  changed[20]^=1;
  assert.equal(await verify(changed),null);
  // Corrupt an authenticated CMS signature octet near the DER end, not
  // a certificate attribute or unrelated padded signature-slot byte.
  const brokenSig=Buffer.from(final);
  const signatureNibble=first+hex.length-3;
  brokenSig[signatureNibble]=brokenSig[signatureNibble]===0x30?0x31:0x30;
  assert.equal(await verify(brokenSig),null);
  assert.equal(await verify(Buffer.from("%PDF-1.7")),null);

  const fakeCert=join(dir,"fake.pem"),fakeKey=join(dir,"fake-key.pem"),fakeSign=join(dir,"fake.der");
  execFileSync("openssl",["req","-x509","-newkey","rsa:2048","-nodes","-days","1",
    "-subj","/O=Other General Insurance Company Limited/CN=Unrelated",
    "-keyout",fakeKey,"-out",fakeCert],{stdio:"ignore"});
  execFileSync("openssl",["cms","-sign","-binary","-in",unsigned,
    "-signer",fakeCert,"-inkey",fakeKey,"-outform","DER","-out",fakeSign,
    "-md","sha256","-nosmimecap"],{stdio:"ignore"});
  const fakeHex=readFileSync(fakeSign).toString("hex");
  const fake=Buffer.from(pdf);
  fake.write("<"+fakeHex.padEnd(32768,"0")+">",first,"ascii");
  assert.equal(await verify(fake),null);
  console.log("Shriram source CMS integrity, signer identity, signed revision and forgery holds passed");
}finally{
  for(const url of saved){try{rmSync(url);}catch{}}
  rmSync(dir,{recursive:true,force:true});
}
