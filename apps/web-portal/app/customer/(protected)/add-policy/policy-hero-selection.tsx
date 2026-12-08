"use client";

import { useState } from "react";
import { CarFront, ShieldCheck } from "lucide-react";
import { usePolicySelection } from "@/components/customer-portal/customer-policy-selections";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import { getVehicleBrandLogo } from "@/lib/vehicle-brand-logo";
import { getInsurerLogo } from "@/lib/insurer-logo";
import styles from "./add-policy-reference.module.css";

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
  return <label>Insurer *<select name="insurer" required value={insurer} onChange={e=>setInsurer(e.target.value)} className={styles.input}><option value="">Select insurer</option>{companies.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>;
}
