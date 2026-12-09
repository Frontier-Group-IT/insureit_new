"use client";

import { useRef, useState } from "react";
import { UploadCloud, X } from "lucide-react";
import styles from "./add-policy-reference.module.css";

export function OptionalPolicyAmount({ name, label }: { name: "idv" | "premium"; label: string }) {
  const [enabled, setEnabled] = useState(false);
  return <div className={styles.amount}>
    <label className={styles.check}><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)}/>{label} (Optional)</label>
    <input aria-label={label} type="number" min="0" step="0.01" name={name} disabled={!enabled} placeholder="₹ 0.00" className={styles.input}/>
  </div>;
}

export function PolicyCopyDropzone() {
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  function valid(file: File) {
    return file.size > 0 && file.size <= 5 * 1024 * 1024 && ["application/pdf","image/jpeg","image/png","image/webp"].includes(file.type);
  }
  function handleFile(file: File | undefined) {
    if (!file) { setFileName(""); setError(""); return; }
    if (!valid(file)) {
      if (input.current) input.current.value = "";
      setFileName(""); setError("Choose a PDF, JPG, PNG or WebP file up to 5 MB."); return;
    }
    setFileName(file.name); setError("");
  }
  return <div>
    <label className={`${styles.dropzone} ${dragging ? styles.dragging : ""}`} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{
      e.preventDefault();setDragging(false);
      const file=e.dataTransfer.files[0];
      if (!file || !input.current) return;
      if (!valid(file)) { setError("Choose a PDF, JPG, PNG or WebP file up to 5 MB."); return; }
      try { const transfer=new DataTransfer();transfer.items.add(file);input.current.files=transfer.files;handleFile(file); }
      catch { setError("Please use click to upload on this browser."); }
    }}>
      <UploadCloud size={24} aria-hidden="true" className="text-[#8138cc]"/>
      <span className="text-xs font-bold text-[#14213e]">Drag &amp; drop file here, or <span className="text-[#8138cc]">click to upload</span></span>
      <span className="text-[11px] text-[#657085]">PDF or image (JPG, PNG, WebP) · Up to 5 MB</span>
      <input ref={input} name="copy" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="sr-only" onChange={e=>handleFile(e.target.files?.[0])}/>
    </label>
    {fileName && <div className="mt-2 flex items-center justify-between gap-2 text-xs"><span className="min-w-0 break-all">{fileName}</span><button type="button" aria-label="Remove selected policy copy" onClick={()=>{if(input.current)input.current.value="";setFileName("");setError("");}} className="rounded p-1"><X size={16}/></button></div>}
    {error && <p role="alert" className="mt-2 text-xs text-[#b4233c]">{error}</p>}
  </div>;
}
