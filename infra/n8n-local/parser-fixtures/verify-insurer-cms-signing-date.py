#!/usr/bin/env python3
"""Read-only original-PDF CMS signing-date validator.

Installed locally when pypdf, asn1crypto, PyMuPDF and openssl are available.
Signature date is evidence, not independent authorization to book a policy.
"""
import argparse
import datetime as dt
import hashlib
import json
import re
import subprocess
import tempfile
from pathlib import Path
from zoneinfo import ZoneInfo
from pypdf import PdfReader
from asn1crypto import cms
import fitz

IST=ZoneInfo("Asia/Kolkata")

def pdf_m_date(value):
    m=re.fullmatch(r"D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})([+-])(\d{2})'?(\d{2})'?",str(value))
    if not m:raise ValueError("invalid /M signature timestamp")
    nums=[int(n) for n in [*m.groups()[:6],*m.groups()[7:]]]
    year,month,day,hour,minute,second,off_h,off_m=nums
    offset=dt.timedelta(hours=off_h,minutes=off_m)
    if m.group(7)=="-":offset=-offset
    return dt.datetime(year,month,day,hour,minute,second,tzinfo=dt.timezone(offset)).astimezone(IST).date()

def verified_insurer_signing_date(path,organization,expected_sha256=None):
    file=Path(path)
    original=file.read_bytes()
    if len(original)>30_000_000:raise ValueError("oversized input PDF")
    original_hash=hashlib.sha256(original).hexdigest()
    if expected_sha256 is not None and original_hash!=expected_sha256.lower():
        raise ValueError("source PDF hash mismatch")
    fields=PdfReader(path,strict=False).get_fields() or {}
    evidence=[]
    for name,field in fields.items():
        if str(field.get("/FT"))!="/Sig":continue
        signature=field.get("/V")
        if not signature or str(signature.get("/SubFilter")) not in ("/ETSI.CAdES.detached","/adbe.pkcs7.detached"):continue
        positions=[int(x) for x in signature.get("/ByteRange",[])]
        if len(positions)!=4:continue
        a,b,c,d=positions
        if a!=0 or b<0 or c<=b or d<=0 or c+d>len(original):continue
        cms_obj=cms.ContentInfo.load(bytes(signature.get("/Contents",b"")),strict=False)
        if cms_obj["content_type"].native!="signed_data":continue
        body=cms_obj["content"]
        infos=body["signer_infos"]
        if len(infos)!=1:continue
        signer_sid=infos[0]["sid"]
        if signer_sid.name!="issuer_and_serial_number":continue
        signer_serial=signer_sid.chosen["serial_number"].native
        signer_issuer=signer_sid.chosen["issuer"].dump()
        certs=[x.chosen for x in body["certificates"] if x.name=="certificate"]
        expected=[c for c in certs
                  if c.serial_number==signer_serial
                  and c.issuer.dump()==signer_issuer
                  and str(c.subject.native.get("organization_name","")).strip().casefold()==organization.casefold()]
        if len(expected)!=1:continue
        times=[v for a in infos[0]["signed_attrs"] if a["type"].native=="signing_time" for v in a["values"].native]
        if len(times)!=1 or times[0].tzinfo is None:continue
        signed_date=times[0].astimezone(IST).date()
        if signed_date!=pdf_m_date(signature.get("/M")):continue
        signed=original[:b]+original[c:c+d]
        with tempfile.TemporaryDirectory() as dname:
            temp=Path(dname)
            (temp/"sig.der").write_bytes(cms_obj.dump())
            (temp/"signed.bin").write_bytes(signed)
            cmd=["openssl","cms","-verify","-binary","-inform","DER","-in",str(temp/"sig.der"),
                 "-content",str(temp/"signed.bin"),"-noverify","-out",str(temp/"verified.bin")]
            run=subprocess.run(cmd,capture_output=True,timeout=20)
            if run.returncode or (temp/"verified.bin").read_bytes()!=signed:continue
            if c+d<len(original):
                (temp/"revision.pdf").write_bytes(original[:c+d])
                current=fitz.open(stream=original,filetype="pdf")
                signed_revision=fitz.open(temp/"revision.pdf")
                if len(current)!=len(signed_revision):continue
                if any(page.get_pixmap(matrix=fitz.Matrix(1,1),alpha=False).samples!=signed_revision[i].get_pixmap(matrix=fitz.Matrix(1,1),alpha=False).samples for i,page in enumerate(current)):continue
        evidence.append({"date_ist":signed_date.isoformat(),"insurer_organization":organization,
                         "signed_pdf_revision_verified":True,"cms_signature_valid":True,
                         "certificate_chain_trust":"not_established",
                         "signed_revision_end":c+d,"uploaded_file_length":len(original),
                         "signed_revision_sha256":hashlib.sha256(original[:c+d]).hexdigest()})
    if not evidence or len({e["date_ist"] for e in evidence})!=1:
        raise ValueError("no consistent cryptographically verified insurer signature date")
    return {"issuance_date":evidence[0]["date_ist"],
            "evidence_code":"verified_insurer_pdf_cms_signing_date",
            "booking_authorized":False,"source_sha256":original_hash,"signatures":evidence}

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("pdf")
    p.add_argument("--insurer-organization",required=True)
    p.add_argument("--expected-sha256",help="Expected SHA-256 of the current stored original PDF")
    args=p.parse_args()
    try:
        if args.expected_sha256 and not re.fullmatch(r"[0-9a-fA-F]{64}",args.expected_sha256):
            raise ValueError("invalid expected source checksum")
        print(json.dumps(verified_insurer_signing_date(args.pdf,args.insurer_organization,args.expected_sha256)))
    except Exception as err:
        print(json.dumps({"error_code":"cms_source_not_verified","booking_authorized":False,"message":str(err)[:160]}))
        raise SystemExit(2)
