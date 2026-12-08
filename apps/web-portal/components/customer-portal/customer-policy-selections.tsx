"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { ShieldCheck, CarFront, ShieldPlus } from "lucide-react";
import type { CustomerVehicleRow } from "@/lib/customer-web-data";

type SelectionProps = { vehicles: CustomerVehicleRow[]; blocked: string[]; initial?: string; accountId: string };
type SelectionContext = {
  vehicles: CustomerVehicleRow[];
  blocked: string[];
  selected: string;
  setSelected: (value: string) => void;
  products: string[];
  vehicleType: string;
  product: string;
  setProduct: (value: string) => void;
  insurer: string;
  setInsurer: (value: string) => void;
};
const PolicySelectionContext = createContext<SelectionContext | null>(null);

export function CustomerPolicySelectionProvider({
  vehicles, blocked, initial, children,
}: Omit<SelectionProps, "accountId"> & { children: ReactNode }) {
  const [selected, setVehicle] = useState(
    initial && vehicles.some(v => v.id === initial && !blocked.includes(v.id)) ? initial : "",
  );
  const [product, setProduct] = useState("");
  const [insurer, setInsurer] = useState("");
  function setSelected(value: string) { setVehicle(value); setProduct(""); }
  const vehicle = useMemo(() => vehicles.find(v => v.id === selected), [vehicles, selected]);
  const vehicleType = vehicle?.vehicle_type ?? "";
  const products = (vehicleType === "PCP" || vehicleType === "TWP")
    ? ["Package", "Third Party", "SAOD", "Bundled", "Long Term Package", "Long Term Third Party"]
    : ["Package", "Third Party", "SAOD"];

  return <PolicySelectionContext.Provider value={{ vehicles, blocked, selected, setSelected, products, vehicleType, product, setProduct, insurer, setInsurer }}>
    {children}
  </PolicySelectionContext.Provider>;
}

export function usePolicySelection() {
  const value = useContext(PolicySelectionContext);
  if (!value) throw new Error("Policy selection fields require their provider.");
  return value;
}

export function CustomerPolicyVehicleField({ numberOnly = false }: { numberOnly?: boolean } = {}) {
  const { vehicles, blocked, selected, setSelected } = usePolicySelection();
  return <>
    <label className="text-sm font-bold sm:col-span-2">Vehicle number *
      <select name="vehicle" value={selected} onChange={e => setSelected(e.target.value)} required className="mt-2 block w-full rounded-xl border p-3 text-sm">
        <option value="">Select a vehicle</option>
        {vehicles.map(v => <option key={v.id} value={v.id} disabled={blocked.includes(v.id)}>{v.vehicle_no}{!numberOnly && [v.make,v.model].filter(Boolean).length ? " · " + [v.make,v.model].filter(Boolean).join(" ") : ""}{blocked.includes(v.id) ? " · Active policy exists" : ""}</option>)}
      </select>
    </label>
    {vehicles.length > 0 && blocked.length === vehicles.length ? <p role="status" className="sm:col-span-2 rounded-lg border border-[#F2D7DA] bg-[#FFF7F8] p-3 text-xs text-[#A43B49]">Every linked vehicle already has an active policy. You cannot add a duplicate active policy.</p> : null}
  </>;
}

// Coverage is a presentation of existing product values, never a second submitted field.
export function CustomerPolicyCoverageCards() {
  const { product, products, setProduct } = usePolicySelection();
  const plans = [
    { value: "Package", label: "Comprehensive", icon: ShieldCheck, matches: ["Package", "Bundled", "Long Term Package"] },
    { value: "Third Party", label: "Third Party", icon: CarFront, matches: ["Third Party", "Long Term Third Party"] },
    { value: "SAOD", label: "Standalone OD", icon: ShieldPlus, matches: ["SAOD"] },
  ];
  return <div role="group" aria-label="Coverage plan" className="grid grid-cols-3 gap-1.5">
    {plans.map(plan => {
      const active = plan.matches.includes(product);
      const Icon = plan.icon;
      return <button key={plan.value} type="button" aria-pressed={active} disabled={!products.includes(plan.value)} onClick={() => { if (!active) setProduct(plan.value); }} className={`flex min-w-0 min-h-[61px] flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-center transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c81035] ${active ? "border-[#c81035] bg-[#fff1f3]" : "border-[#dce1e9] bg-white"}`}>
        <Icon size={18} aria-hidden="true" className={active ? "text-[#c81035]" : "text-[#14213e]"}/>
        <span className={`block break-words text-[11px] leading-[13px] font-semibold ${active ? "text-[#c81035]" : "text-[#14213e]"}`}>{plan.label}</span>
      </button>;
    })}
  </div>;
}

export function CustomerPolicyProductField({ referenceStyle = false }: { referenceStyle?: boolean } = {}) {
  const { vehicleType, products, product, setProduct } = usePolicySelection();
  return <label className="text-[12px] font-bold text-[#1B3150]">{referenceStyle ? "Policy Type (Product) *" : "Policy Type *"}
    <select key={vehicleType} required name="type" value={product} onChange={e => setProduct(e.target.value)} className="mt-1.5 block w-full min-h-10 rounded-xl border border-[#D6E0EF] bg-[#FBFDFF] px-3 py-2 text-[12px] text-[#1B3150] outline-none transition focus:border-[#2C70C5] focus:ring-2 focus:ring-[#DDEBFC]">
      <option value="">Select product</option>{products.map(v => <option key={v} value={v}>{v}</option>)}
    </select>
  </label>;
}

// Keep the original combined interface for any other callers.
export function CustomerPolicySelections(props: SelectionProps) {
  return <CustomerPolicySelectionProvider {...props}>
    <CustomerPolicyVehicleField/>
    <CustomerPolicyProductField/>
  </CustomerPolicySelectionProvider>;
}
