"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

const pages = [
  { label: "Home", path: "/customer/home" },
  { label: "Vehicles", path: "/customer/vehicles" },
  { label: "Policies", path: "/customer/policies" },
  { label: "Renewals", path: "/customer/renewals" },
  { label: "Claims", path: "/customer/claims" },
  { label: "Start New Claim", path: "/customer/start-claim" },
  { label: "Add Vehicle", path: "/customer/add-vehicle" },
  { label: "Exchange", path: "/customer/exchange" },
  { label: "Insurance Quote", path: "/customer/insurance-quote" },
  { label: "E-Challan", path: "/customer/e-challan" },
  { label: "Support", path: "/customer/support" },
  { label: "Profile", path: "/customer/profile" },
  { label: "Documents", path: "/customer/documents" },
  { label: "Settings", path: "/customer/settings" },
] as const;
type Preferences = {
  density: "compact" | "comfortable" | "spacious";
  accent: "purple" | "blue" | "teal" | "slate";
  motion: "standard" | "reduced" | "off";
  text: "normal" | "large";
  contrast: boolean;
  shortcuts: boolean;
  welcome: boolean;
  quick: boolean;
  policies: boolean;
  claims: boolean;
  insights: boolean;
  recent: boolean;
  pinned: string[];
  visited: string[];
};
const defaults: Preferences = { density:"comfortable", accent:"purple", motion:"standard", text:"normal", contrast:false, shortcuts:true, welcome:true, quick:true, policies:true, claims:true, insights:false, recent:true, pinned:[], visited:[] };
const allowedPaths = new Set<string>(pages.map(p=>p.path));
function cleanPaths(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((p): p is string => typeof p === "string" && allowedPaths.has(p)))].slice(0,8) : [];
}
function normalize(value: unknown): Preferences {
  const x = value && typeof value === "object" ? value as Partial<Preferences> : {};
  return {
    density: x.density === "compact" || x.density === "spacious" ? x.density : defaults.density,
    accent: x.accent === "blue" || x.accent === "teal" || x.accent === "slate" ? x.accent : defaults.accent,
    motion: x.motion === "reduced" || x.motion === "off" ? x.motion : defaults.motion,
    text: x.text === "large" ? "large" : "normal",
    contrast: x.contrast === true,
    shortcuts: x.shortcuts !== false,
    welcome: x.welcome !== false, quick: x.quick !== false, policies: x.policies !== false, claims: x.claims !== false,
    insights: x.insights === true, recent: x.recent !== false,
    pinned: cleanPaths(x.pinned), visited: cleanPaths(x.visited),
  };
}
const Experience = createContext<{prefs:Preferences; update:(patch:Partial<Preferences>)=>void}>({prefs:defaults,update:()=>{}});
export function CustomerExperienceProvider({userId,children}:{userId:string;children:ReactNode}) {
  const key = "insureit:customer-experience:v1:"+userId;
  const pathname = usePathname();
  const [prefs,setPrefs] = useState(defaults);
  const [loadedKey,setLoadedKey] = useState("");
  useEffect(()=>{
    function load(){ try { setPrefs(normalize(JSON.parse(localStorage.getItem(key) || "{}"))); } catch { setPrefs(defaults); } setLoadedKey(key); }
    load();
    const sync=(e:StorageEvent)=>{if(e.key===key || e.key===null)load();};
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[key]);
  useEffect(()=>{
    if(loadedKey!==key || !allowedPaths.has(pathname))return;
    setPrefs(p=>p.visited[0]===pathname?p:{...p,visited:[pathname,...p.visited.filter(x=>x!==pathname)].slice(0,8)});
  },[key,loadedKey,pathname]);
  useEffect(()=>{
    if(loadedKey!==key)return;
    try {localStorage.setItem(key,JSON.stringify(prefs));}catch{/* device storage unavailable */}
  },[key,loadedKey,prefs]);
  function update(patch:Partial<Preferences>){setPrefs(p=>normalize({...p,...patch}));}
  return <Experience.Provider value={{prefs,update}}><div data-customer-experience data-experience-density={prefs.density} data-experience-accent={prefs.accent} data-experience-motion={prefs.motion} data-experience-text={prefs.text} data-experience-contrast={prefs.contrast?"high":"normal"} data-experience-welcome={prefs.welcome} data-experience-quick={prefs.quick} data-experience-policies={prefs.policies} data-experience-claims={prefs.claims}>{children}</div></Experience.Provider>;
}

export function CustomerExperienceSettings(){
  const {prefs,update}=useContext(Experience);
  return <section className="customer-experience-panel rounded-xl border bg-white p-4" aria-labelledby="customer-experience-title">
    <h2 id="customer-experience-title" className="font-bold">Personalize your experience</h2>
    <p className="text-xs opacity-80">Preferences are saved for this login on this browser. Your insurance records are not stored here.</p>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      <label className="customer-experience-field">Display density<select value={prefs.density} onChange={e=>update({density:e.target.value as Preferences["density"]})}><option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="spacious">Spacious</option></select></label>
      <label className="customer-experience-field">Accent color<select value={prefs.accent} onChange={e=>update({accent:e.target.value as Preferences["accent"]})}><option value="purple">Purple</option><option value="blue">Blue</option><option value="teal">Teal</option><option value="slate">Slate</option></select></label>
      <label className="customer-experience-field">Animations<select value={prefs.motion} onChange={e=>update({motion:e.target.value as Preferences["motion"]})}><option value="standard">Standard (respects system)</option><option value="reduced">Reduced</option><option value="off">Off</option></select></label>
      <label className="customer-experience-field">Reading size<select value={prefs.text} onChange={e=>update({text:e.target.value as Preferences["text"]})}><option value="normal">Normal</option><option value="large">Large</option></select></label>
      {([{key:"contrast",label:"Stronger focus outlines"},{key:"shortcuts",label:"Keyboard shortcuts (Ctrl / Cmd + K)"},{key:"recent",label:"Recently visited pages"}] as const).map(({key,label})=><label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={prefs[key]} onChange={e=>update({[key]:e.target.checked})}/>{label}</label>)}
    </div>
    <button type="button" className="customer-experience-button mt-4" onClick={()=>update(defaults)}>Reset personalization</button>
    <div className="mt-4"><CustomerHomePreferences /></div>
  </section>;
}
function accountHref(path:string,account:string|null){return account ? {pathname:path,query:{account}} : path;}
export function CustomerExperienceTools(){
  const {prefs,update}=useContext(Experience);
  const router=useRouter();
  const account=useSearchParams().get("account");
  const dialog=useRef<HTMLDialogElement>(null);
  const search=useRef<HTMLInputElement>(null);
  const errorDialog=useRef<HTMLDialogElement>(null);
  const [query,setQuery]=useState("");
  const [online,setOnline]=useState(true);
  const [full,setFull]=useState(false);
  const [fullscreenAvailable,setFullscreenAvailable]=useState(false);
  const [showTop,setShowTop]=useState(false);
  const [preview,setPreview]=useState(false);
  const [error,setError]=useState("");
  const [matches,setMatches]=useState<SearchResult[]>([]);
  const [loading,setLoading]=useState(false);
  const [open,setOpen]=useState(false);
  const [selected,setSelected]=useState(0);
  const pathname=usePathname();
  type SearchResult={label:string;detail:string;href:string};
  const local=pages.filter(p=>p.label.toLowerCase().includes(query.trim().toLowerCase()));
  const visible=[...local.map(p=>({label:p.label,detail:"Go to page",href:p.path})),...matches];
  function show(){if(errorDialog.current?.open||dialog.current?.open)return;setQuery("");setMatches([]);setSelected(0);setPreview(false);setOpen(true);dialog.current?.showModal();search.current?.focus();}
  function close(){dialog.current?.close();setOpen(false);setQuery("");setMatches([]);}
  useEffect(()=>{
    if(!prefs.shortcuts)return;
    const listener=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!e.repeat&&!e.isComposing){e.preventDefault();show();}};
    window.addEventListener("keydown",listener);return()=>window.removeEventListener("keydown",listener);
  },[prefs.shortcuts]);
  useEffect(()=>{close();errorDialog.current?.close();setError("");},[pathname,account]);
  useEffect(()=>{if(error && errorDialog.current && !errorDialog.current.open)errorDialog.current.showModal();},[error]);
  useEffect(()=>{
    const sync=()=>{setOnline(navigator.onLine);setFull(Boolean(document.fullscreenElement));setShowTop(window.scrollY>500);};
    setFullscreenAvailable(Boolean(document.fullscreenEnabled));sync();
    window.addEventListener("online",sync);window.addEventListener("offline",sync);window.addEventListener("scroll",sync,{passive:true});document.addEventListener("fullscreenchange",sync);
    return()=>{window.removeEventListener("online",sync);window.removeEventListener("offline",sync);window.removeEventListener("scroll",sync);document.removeEventListener("fullscreenchange",sync);};
  },[]);
  useEffect(()=>{
    const q=query.trim();
    setMatches([]);setSelected(0);setLoading(false);
    if(!open||q.length<3)return;
    const controller=new AbortController();
    const timer=window.setTimeout(async()=>{
      setLoading(true);
      try {
        const params=new URLSearchParams({q});if(account)params.set("account",account);
        const response=await fetch("/api/customer/experience-search?"+params,{signal:controller.signal,cache:"no-store"});
        if(!response.ok)throw Error("Search unavailable");
        const data=await response.json() as {results:SearchResult[]};
        if(!controller.signal.aborted)setMatches(data.results);
      }catch{if(!controller.signal.aborted)setError("Record search is temporarily unavailable. Please try again.");}
      finally{if(!controller.signal.aborted)setLoading(false);}
    },350);
    return()=>{clearTimeout(timer);controller.abort();};
  },[query,account,open]);
  function go(href:string){close();if(allowedPaths.has(href)){const target=account?href+"?"+new URLSearchParams({account}):href;router.push(target);}else if(href.startsWith("/customer/"))router.push(href);}
  async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();setError("");}catch{setError("Fullscreen is unavailable on this device.");}}
  return <>
    <button type="button" className="customer-experience-button" onClick={show} aria-label="Search customer portal">Search <kbd className="hidden md:inline">Ctrl K</kbd></button>
    {fullscreenAvailable&&<button type="button" className="customer-experience-button hidden xl:inline-flex" onClick={()=>void fullscreen()}>{full?"Exit fullscreen":"Fullscreen"}</button>}
    {!online&&<div role="status" className="customer-experience-offline">Offline — changes may not save. Reconnect before submitting.</div>}

    {showTop&&<button type="button" className="customer-experience-top" onClick={()=>window.scrollTo({top:0,behavior:prefs.motion==="standard"&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches?"smooth":"auto"})}>Back to top ↑</button>}
    <dialog ref={dialog} className="customer-experience-dialog" onClose={()=>{setOpen(false);setQuery("");setMatches([]);}} onCancel={()=>setOpen(false)} aria-labelledby="customer-command-title">
      <div className="flex items-center justify-between gap-3"><h2 id="customer-command-title" className="font-bold">Command center</h2><button type="button" className="customer-experience-button" onClick={close}>Close</button></div>
      <input ref={search} className="customer-experience-search" value={query} placeholder="Find a page or search vehicle, policy, claim..." aria-label="Search pages and records" onChange={e=>{setQuery(e.target.value);setSelected(0);}} onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();setSelected(i=>Math.min(i+1,Math.max(0,visible.length-1)));}if(e.key==="ArrowUp"){e.preventDefault();setSelected(i=>Math.max(0,i-1));}if(e.key==="Enter"&&visible[selected]){e.preventDefault();go(visible[selected].href);}}}/>
      {loading&&<p role="status" className="text-xs">Searching records…</p>}
      <div className="customer-experience-results">{visible.map((item,i)=><div key={item.href} className="flex items-center gap-2"><button type="button" className="customer-experience-result flex-1" data-selected={selected===i} onClick={()=>go(item.href)}><strong>{item.label}</strong><span>{item.detail}</span></button>{allowedPaths.has(item.href)&&<button type="button" className="customer-experience-button" aria-pressed={prefs.pinned.includes(item.href)} onClick={()=>update({pinned:prefs.pinned.includes(item.href)?prefs.pinned.filter(p=>p!==item.href):[item.href,...prefs.pinned].slice(0,8)})}>{prefs.pinned.includes(item.href)?"Unpin":"Pin"}</button>}</div>)}</div>
      {!loading&&!visible.length&&<p className="text-sm">No matches. Try a different search.</p>}
      <p className="mt-3 text-xs opacity-80">↑ ↓ Navigate · Enter Open · Esc Close. Record search uses the selected customer account.</p>
      <button type="button" className="customer-experience-button mt-2" onClick={()=>setPreview(!preview)}>{preview?"Hide tips":"How to use INSUREIT"}</button>
      {preview&&<p className="mt-2 text-sm">Find policies under Policies, view expiry dates in Renewals, and use Start New Claim to report an incident. Pin frequently used pages for faster access.</p>}
    </dialog>
    <dialog ref={errorDialog} role="alertdialog" aria-modal="true" aria-labelledby="customer-experience-error-title" aria-describedby="customer-experience-error-message" className="customer-experience-dialog" onClose={()=>setError("")}>
      <h2 id="customer-experience-error-title" className="font-bold">Unable to complete action</h2>
      <p id="customer-experience-error-message" className="mt-2 text-sm">{error}</p>
      <div className="mt-4 flex justify-end"><button type="button" autoFocus className="customer-experience-button" onClick={()=>errorDialog.current?.close()}>OK</button></div>
    </dialog>
  </>;
}
function CustomerHomePreferences(){
  const {prefs,update}=useContext(Experience);
  const account=useSearchParams().get("account");
  return <section className="customer-experience-panel rounded-xl border bg-white p-4">
    <details><summary className="cursor-pointer font-bold">Customize dashboard</summary><div className="mt-3 flex flex-wrap gap-4">{([{key:"welcome",label:"Welcome banner"},{key:"quick",label:"Quick actions"},{key:"policies",label:"Policy summary"},{key:"claims",label:"Claim summary"},{key:"insights",label:"Insurance insights"}] as const).map(({key,label})=><label className="flex items-center gap-2 text-sm" key={key}><input type="checkbox" checked={prefs[key]} onChange={e=>update({[key]:e.target.checked})}/>{label}</label>)}</div><p className="mt-2 text-xs opacity-80">Vehicle and urgent insurance alerts always remain visible.</p></details>
    {prefs.pinned.length>0&&<div className="mt-4"><h3 className="text-sm font-bold">Pinned pages</h3><div className="mt-2 flex flex-wrap gap-2">{prefs.pinned.map(path=><Link key={path} className="customer-experience-button" href={accountHref(path,account)}>{pages.find(p=>p.path===path)?.label}</Link>)}</div></div>}
    {prefs.recent&&prefs.visited.length>0&&<div className="mt-4"><h3 className="text-sm font-bold">Recently visited pages</h3><div className="mt-2 flex flex-wrap gap-2">{prefs.visited.map(path=><Link key={path} className="customer-experience-button" href={accountHref(path,account)}>{pages.find(p=>p.path===path)?.label}</Link>)}</div><button type="button" className="mt-2 text-xs underline" onClick={()=>update({visited:[]})}>Clear history</button></div>}
  </section>;
}
export function CustomerHomeInsights({covered,total,renewals,premiumTotal,premiumCount}:{covered:number;total:number;renewals:{date:string;source:string}[];premiumTotal:number;premiumCount:number}){
  const {prefs}=useContext(Experience);
  if(!prefs.insights)return null;
  const dates=[...renewals].filter(x=>/^\d{4}-\d{2}-\d{2}/.test(x.date)).sort((a,b)=>a.date.localeCompare(b.date));
  return <section className="customer-experience-panel rounded-xl border bg-white p-4"><h2 className="font-bold">Insurance insights</h2><div className="mt-3 grid gap-3 md:grid-cols-3">
    <div><h3 className="text-sm font-semibold">Vehicle coverage</h3><p className="text-xl font-bold">{covered} / {total}</p><progress aria-label="Vehicles with current policy records" max={Math.max(total,1)} value={covered}/><p className="text-xs">Based on portal policy records, not a guarantee of coverage.</p></div>
    <div><h3 className="text-sm font-semibold">Upcoming renewal dates</h3>{dates.length?dates.slice(0,8).map((r,i)=><p key={r.date+i} className="text-sm">{r.date.slice(0,10)}</p>):<p className="text-sm">No upcoming due dates in current records.</p>}</div>
    <div><h3 className="text-sm font-semibold">Recorded premiums</h3><p className="text-xl font-bold">{premiumCount?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(premiumTotal):"Not available"}</p><p className="text-xs">Sum of {premiumCount} policies with recorded premiums, not annual spending or amount paid.</p></div>
  </div></section>;
}
