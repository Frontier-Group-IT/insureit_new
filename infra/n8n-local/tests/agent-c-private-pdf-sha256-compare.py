#!/usr/bin/env python3
"""Read-only private SHA-256 comparator. No Storage networking or credentials.
Never commit a populated manifest, original PDF, downloaded object or hashes.
Run after an authorized operator privately downloads each exact CURRENT object.
"""
import argparse, hashlib, json
from pathlib import Path
EXPECTED={"PIR-261202-41FF80","PIR-261202-9A7F7D","PIR-261202-26A988",
          "PIR-261202-D95E82","PIR-261202-C18AE5"}
def digest(path):
    h=hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda:fh.read(1048576),b""): h.update(chunk)
    return h.hexdigest()
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--manifest",type=Path,required=True)
    ap.add_argument("--uploaded-dir",type=Path,required=True)
    ap.add_argument("--production-dir",type=Path,required=True)
    a=ap.parse_args()
    rows=json.loads(a.manifest.read_text("utf8"))["records"]
    if len(rows)!=5 or {r["intake_number"] for r in rows}!=EXPECTED:
        raise SystemExit("BLOCKED: exact five-intake manifest required")
    seen=set();fail=False
    for r in rows:
        for key in ("uploaded_basename","production_basename"):
            v=r.get(key)
            if not isinstance(v,str) or Path(v).name!=v or v in ("",".",".."):
                raise SystemExit("BLOCKED: unsafe filename")
        for key in ("document_id","storage_bucket","storage_path","uploaded_sha256"):
            if not isinstance(r.get(key),str) or not r[key]:
                raise SystemExit("BLOCKED: missing source identity")
        k=(r["storage_bucket"],r["storage_path"])
        if k in seen: raise SystemExit("BLOCKED: duplicate storage path")
        seen.add(k)
        u=a.uploaded_dir/r["uploaded_basename"]
        p=a.production_dir/r["production_basename"]
        if not u.is_file() or not p.is_file(): reason="missing_file"
        elif min(u.stat().st_size,p.stat().st_size)!=r["recorded_size"] or max(u.stat().st_size,p.stat().st_size)!=r["recorded_size"]:
            reason="size_differs"
        elif digest(u)!=r["uploaded_sha256"]: reason="uploaded_sample_changed"
        elif digest(u)!=digest(p): reason="sha256_differs"
        else: reason="identical"
        print(r["intake_number"]+": "+("MATCH" if reason=="identical" else "BLOCKED")+" ("+reason+")")
        fail|=reason!="identical"
    if fail: raise SystemExit(2)
    print("Offline bytes match. Re-check actual live document_id/path/version before any authorized booking.")
if __name__=="__main__": main()
