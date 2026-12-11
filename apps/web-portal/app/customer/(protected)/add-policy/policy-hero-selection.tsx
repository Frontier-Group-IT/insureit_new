"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CarFront, ShieldCheck, Search, ChevronDown, CalendarDays, Factory, CalendarRange } from "lucide-react";
import { usePolicySelection } from "@/components/customer-portal/customer-policy-selections";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import { getVehicleBrandLogo } from "@/lib/vehicle-brand-logo";
import { getInsurerLogo } from "@/lib/insurer-logo";
import styles from "./add-policy-reference.module.css";
import { FloatingPolicySelect } from "./policy-floating-select";

type Company = { id: string; name: string };
const defaultArtwork = "/assets/exchange-vehicles/pcp-car.webp";

function GreyVehicle() {
  return <FittedVehicleArtwork src={defaultArtwork} alt="Illustrative default vehicle" className={styles.vehicleImage} eager/>;
}

export function PolicyHeroVehicle({accountId}: {accountId: string}) {
  const {vehicles, selected} = usePolicySelection();
  const vehicle = vehicles.find(v=>v.id===selected);
  const make = vehicle?.make;
  const model = vehicle?.model;
  let src = "";
  if (make && model && vehicle) {
    const params = new URLSearchParams({account:accountId,make,model});
    if(vehicle.year) params.set("year",String(vehicle.year));
    if(vehicle.vehicle_type) params.set("type",vehicle.vehicle_type);
    src = "/api/customer/vehicle-image-preview?" + params;
  }
  return <div className={styles.heroVehicle}>
    {src ? <FittedVehicleArtwork key={selected + src} src={src} alt={make+" "+model} className={styles.vehicleImage} eager fallback={<><GreyVehicle/><span className={styles.artNotice}>Model artwork unavailable</span></>}/> : <GreyVehicle/>}
  </div>;
}

function HeaderLogo({src,name,kind}: {src:string|null;name:string;kind:"vehicle"|"insurer"}) {
  const [failed,setFailed] = useState(false);
  const Fallback = kind==="vehicle" ? CarFront : ShieldCheck;
  if(!src||failed) return <Fallback size={19} aria-hidden="true"/>;
  return <img src={src} alt={name} className={styles.headerLogo} onError={()=>setFailed(true)}/>;
}

export function PolicyManufacturerIcon() {
  const {vehicles,selected}=usePolicySelection();
  const make=vehicles.find(v=>v.id===selected)?.make??"";
  return <HeaderLogo key={make} src={getVehicleBrandLogo(make)} name={make} kind="vehicle"/>;
}

export function PolicyInsurerIcon({companies}: {companies:Company[]}) {
  const {insurer}=usePolicySelection();
  const name=companies.find(c=>c.id===insurer)?.name??"";
  return <HeaderLogo key={insurer} src={getInsurerLogo(name)} name={name} kind="insurer"/>;
}

export function PolicyInsurerField({companies}: {companies:Company[]}) {
  const {insurer,setInsurer}=usePolicySelection();
  return <FloatingPolicySelect label="Insurer *" name="insurer" value={insurer} onChange={setInsurer} options={companies.map(i=>({value:i.id,label:i.name}))} placeholder="Select insurer" className={styles.input}/>;
}

/** Account-scoped searchable selector; the original required select remains the submitted field. */
export function PolicyVehiclePicker() {
  const { vehicles, blocked, selected, setSelected } = usePolicySelection();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputId = useId();
  const listId = useId();
  const selectRef = useRef<HTMLSelectElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectorRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const [optionsPosition, setOptionsPosition] = useState<{top:number;left:number;width:number;maxHeight:number}|null>(null);
  const vehicle = vehicles.find(v => v.id === selected);
  const normalize = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const filtered = vehicles.filter(v => normalize(v.vehicle_no).includes(normalize(query)) || [v.make,v.model].filter(Boolean).join(" ").toLowerCase().includes(query.toLowerCase()));
  const positionOptions = useCallback(() => {
    const anchor = searchBoxRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const gap = 5;
    const below = window.innerHeight - rect.bottom - gap - 8;
    const above = rect.top - gap - 8;
    const flip = below < 150 && above > below;
    const maxHeight = Math.max(80, Math.min(260, flip ? above : below));
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8));
    setOptionsPosition({
      top: flip ? Math.max(8, rect.top - gap - maxHeight) : rect.bottom + gap,
      left,
      width: Math.min(rect.width, window.innerWidth - 16),
      maxHeight,
    });
  }, []);
  useEffect(() => {
    if (!open) return;
    positionOptions();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!selectorRef.current?.contains(target) && !optionsRef.current?.contains(target)) {
        setOpen(false); setQuery("");
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (!selectorRef.current?.contains(target) && !optionsRef.current?.contains(target)) {
        setOpen(false); setQuery("");
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("resize", positionOptions);
    window.addEventListener("scroll", positionOptions, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("resize", positionOptions);
      window.removeEventListener("scroll", positionOptions, true);
    };
  }, [open, positionOptions]);
  function choose(id: string) {
    if (blocked.includes(id)) return;
    setSelected(id); setQuery(""); setOpen(false); inputRef.current?.focus();
  }
  return <div ref={selectorRef} className={styles.selector}>
    <label htmlFor={inputId} className={styles.selectorLabel}><CarFront size={18}/> Select Vehicle <span aria-hidden="true">*</span></label>
    <p className={styles.selectorHint}>Choose your registered vehicle</p>
    <div ref={searchBoxRef} className={styles.searchBox}>
      <Search size={15} aria-hidden="true"/>
      <input ref={inputRef} id={inputId} role="combobox" autoComplete="off" aria-expanded={open} aria-controls={listId} aria-autocomplete="list" aria-required="true" placeholder="Search vehicle number" value={open ? query : vehicle?.vehicle_no ?? ""} onFocus={()=>setOpen(true)} onChange={e=>{setQuery(e.target.value);setOpen(true);}} onKeyDown={e=>{
        if(e.key==="Escape"){setOpen(false);setQuery("");}
        if(e.key==="ArrowDown"){e.preventDefault();setOpen(true);requestAnimationFrame(()=>document.getElementById(listId)?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus());}
        if(e.key==="Enter"&&open){e.preventDefault();const available=filtered.filter(v=>!blocked.includes(v.id));if(available.length===1)choose(available[0].id);}
      }}/>
      <button type="button" aria-label="Toggle registered vehicles" onClick={()=>{if(open){setOpen(false);setQuery("");}else{inputRef.current?.focus();setOpen(true);}}}><ChevronDown size={16}/></button>
    </div>
    <select ref={selectRef} className={styles.nativeSelection} aria-label="Selected vehicle" tabIndex={-1} name="vehicle" required value={selected} onChange={e=>setSelected(e.target.value)} onInvalid={()=>{setOpen(true);inputRef.current?.focus();}}>
      <option value="">Select a vehicle</option>{vehicles.map(v=><option key={v.id} value={v.id} disabled={blocked.includes(v.id)}>{v.vehicle_no}</option>)}
    </select>
    {open && optionsPosition && createPortal(<div ref={optionsRef} id={listId} role="listbox" aria-label="Registered vehicles" className={styles.vehicleOptions} style={{position:"fixed",top:optionsPosition.top,left:optionsPosition.left,width:optionsPosition.width,maxHeight:optionsPosition.maxHeight}} onKeyDown={e=>{
      if(e.key==="Escape"){e.preventDefault();setOpen(false);setQuery("");inputRef.current?.focus();}
      if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));const index=buttons.indexOf(document.activeElement as HTMLButtonElement);buttons[(index+(e.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length]?.focus();}
    }}>
      {filtered.length ? filtered.map(v=><button key={v.id} type="button" role="option" aria-selected={selected===v.id} disabled={blocked.includes(v.id)} onClick={()=>choose(v.id)}><strong>{v.vehicle_no}</strong><small>{blocked.includes(v.id)?"Active policy exists":[v.make,v.model].filter(Boolean).join(" ")}</small></button>) : <p role="status">No matching vehicles</p>}
    </div>, document.body)}
    {vehicles.length>0 && vehicles.every(v=>blocked.includes(v.id)) && <p role="status" className={styles.selectorHint}>All linked vehicles already have active policies.</p>}
  </div>;
}

export function PolicyVehicleDetails() {
  const { vehicles, selected } = usePolicySelection();
  const vehicle = vehicles.find(v=>v.id===selected);
  const date = vehicle?.registration_date;
  const displayDate = date ? date.slice(0,10).split("-").reverse().join("/") : "";
  const field = (label:string,value:string|number|null|undefined,icon:ReactNode) => <div className={styles.vehicleFieldRow}>
    <label className={styles.vehicleFieldLabel}>
      <span className={styles.vehicleFieldCaption}><span className={styles.vehicleFieldIcon} aria-hidden="true">{icon}</span><span>{label}</span></span>
      <input className={styles.input} readOnly value={value??""} placeholder="—"/>
    </label>
  </div>;
  return <div className={styles.vehicleRows} aria-live="polite">
    {field("Registration date",displayDate,<CalendarDays size={18}/>)}
    {field("Manufacturer",vehicle?.make,<Factory size={18}/>)}
    {field("MFG Year",vehicle?.year,<CalendarRange size={18}/>)}
    {field("Model",vehicle?.model,<CarFront size={18}/>)}
  </div>;
}
