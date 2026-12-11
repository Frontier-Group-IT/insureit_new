import { UserRound, CarFront, ShieldCheck } from "lucide-react";
import "./vehicle-onboarding.css";
import Link from "next/link";
import { VehicleSearchSelect } from "./vehicle-search-select";
import { listCustomerVehicleBrands, resolveCustomerVehicleManufacturer } from "@/lib/customer-vehicle-manufacturer-server";
import { redirect } from "next/navigation";
import { resolveCustomerWebScope } from "@/lib/customer-web-data";
import { createCustomerServerSupabaseClient } from "@/lib/auth-server";
import { CustomerAccountTabs } from "@/components/customer-portal/customer-phase1";
import { CustomerRcLookup } from "@/components/customer-portal/customer-rc-lookup";
import { CustomerVehicleForm, type SaveVehicleState } from "./customer-vehicle-form";

export const dynamic = "force-dynamic";

const vehicleClasses = [["PCP","Private Car"],["TWP","Two Wheeler"],["GCV","Goods Carrying"],["PCV","Passenger Carrying"],["MISD","Miscellaneous"],["CPM","Plant & Machinery"]];
export default async function AddCustomerVehicle({ searchParams }: { searchParams?: Promise<{ account?: string }> }) {
  const q=searchParams?await searchParams:{};
  const { account,accounts }=await resolveCustomerWebScope(q.account);
  const brands=await listCustomerVehicleBrands().catch(()=>[] as string[]);
  const years=Array.from({length:new Date().getFullYear()+1-1949},(_,i)=>String(new Date().getFullYear()+1-i));
  async function save(_state: SaveVehicleState, form: FormData): Promise<SaveVehicleState> {
    "use server";
    const accountId=String(form.get("account")||"");
    const { account: authorized }=await resolveCustomerWebScope(accountId);
    const reg=String(form.get("registration")||"").replace(/[^A-Za-z0-9]/g,"").toUpperCase();
    const klass=String(form.get("class")||"");
    const make=String(form.get("make")||"").trim();
    const model=String(form.get("model")||"").trim();
    const year=Number(form.get("year"));
    if(!/^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$/.test(reg)) return { error: "Enter a complete valid registration number." };
    if(!vehicleClasses.some(c=>c[0]===klass)||!make||!model||!Number.isInteger(year)||year<1950||year>new Date().getFullYear()+1) return { error: "Check vehicle class, manufacturer, model and manufacturing year." };
    const num=(key:string) => {const raw=String(form.get(key)||"");const value=raw?Number(raw):null;if(value!==null&&(!Number.isFinite(value)||value<=0))throw new Error("Enter a valid positive vehicle capacity.");return value;};
    let gvw: number | null;
    let seats: number | null;
    let engine: number | null;
    try {
      gvw=klass==="GCV"||klass==="CPM"?num("capacityGvw"):null;
      seats=klass==="PCV"?num("capacitySeating"):null;
      engine=klass!=="GCV"&&klass!=="CPM"&&klass!=="PCV"?num("capacityEngine"):null;
    } catch { return { error: "Enter a valid positive vehicle capacity." }; }
    const date=(key:string)=>{const v=String(form.get(key)||"");if(v&&!/^\d{4}-\d{2}-\d{2}$/.test(v))throw new Error("Enter a valid vehicle date.");return v||null;};
    let registrationDate: string | null;
    let fitnessDate: string | null;
    let pucDate: string | null;
    let roadTaxDate: string | null;
    let nationalPermitDate: string | null;
    let localPermitDate: string | null;
    try {
      registrationDate=date("registrationDate"); fitnessDate=date("fitnessDate");
      pucDate=date("pucDate"); roadTaxDate=date("roadTaxDate");
      nationalPermitDate=date("nationalPermitDate"); localPermitDate=date("localPermitDate");
    } catch { return { error: "Enter a valid date in the vehicle details." }; }
    let canonicalMake: string | null;
    try { canonicalMake=await resolveCustomerVehicleManufacturer(make); }
    catch { return { error: "Manufacturer master is temporarily unavailable. Please try again." }; }
    if(!canonicalMake) return { error: "Manufacturer could not be uniquely matched to the approved vehicle master. Please enter the correct brand or contact Support." };
    const db=await createCustomerServerSupabaseClient();
    const { error }=await (db.rpc as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)("create_customer_vehicle_v2",{
      p_customer_id:authorized.id,p_vehicle_no:reg,p_vehicle_type:klass,p_make:canonicalMake,p_model:model,p_year:year,
      p_chassis_no:String(form.get("chassis")||"").trim().toUpperCase()||null,
      p_engine_no:String(form.get("engine")||"").trim().toUpperCase()||null,
      p_permit_no:null,p_gvw_kg:gvw,p_engine_capacity_cc:engine,p_seating_capacity:seats,
      p_fuel_type:String(form.get("fuel")||"")||null,p_registration_date:registrationDate,p_fitness_expiry_date:fitnessDate,p_puc_expiry_date:pucDate,
      p_road_tax_expiry_date:roadTaxDate,p_national_permit_expiry_date:nationalPermitDate,p_local_permit_expiry_date:localPermitDate,
    });
    if (error) {
      const conflict = (error as { code?: string }).code === "23505" || /vehicles_vehicle_no_key|duplicate key/i.test(error.message);
      if (/Unknown vehicle manufacturer/i.test(error.message)) return { error: "Manufacturer is not accepted by the vehicle master. Please check the brand or contact Support." };
      if (/Authentication required|You do not have access/i.test(error.message)) return { error: "Your account is not authorized to add this vehicle. Please sign in again or contact Support." };
      return { error: conflict
        ? "This registration number is already registered. Please check the number or contact Support to link the existing vehicle."
        : "Vehicle could not be saved. Please check the details and try again. " };
    }
    redirect("/customer/vehicles?account="+encodeURIComponent(authorized.id)+"&added=1");
  }
  const field="mt-1 block h-9 w-full min-w-0 rounded-lg border border-[#D9E3F0] bg-white px-3 text-[12px] text-[#142746]";
  const label="min-w-0 text-[11px] font-semibold text-[#445670]";
  const sections=["Vehicle Specification","Compliance & Permit"];
  return <div className="customer-add-vehicle-page space-y-1.5">
    <CustomerAccountTabs accounts={accounts} selectedId={account.id} pathname="/customer/add-vehicle"/>
    <CustomerVehicleForm action={save}>
      <div className="vehicle-onboarding-unified-card">
      <CustomerRcLookup account={account.id} backHref={"/customer/vehicles?account="+encodeURIComponent(account.id)}>
      <input type="hidden" name="account" value={account.id}/>
      <section id="vehicle-onboarding-section-0" className="vehicle-onboarding-card vehicle-onboarding-ownership">
        <div className="vehicle-onboarding-card-header"><span><UserRound aria-hidden="true"/></span><div><h2>Vehicle Ownership</h2><p>Owner and registration details</p></div></div>
        <div className="vehicle-onboarding-fields">
          <label className={label}>Registration date<input name="registrationDate" type="date" className={field}/></label>
          <label className={label}>Class <span aria-hidden="true" className="text-[#DC2626]">*</span><VehicleSearchSelect name="class" required className={field} placeholder="Select class" searchPlaceholder="Search vehicle class" options={vehicleClasses.map(([value,name])=>({value,label:value+" · "+name}))}/></label>
          <label className={label}>Manufacturer <span aria-hidden="true" className="text-[#DC2626]">*</span><VehicleSearchSelect name="make" required custom className={field} placeholder="Select manufacturer" searchPlaceholder="Search manufacturer" options={brands.map(value=>({value,label:value}))}/></label>
          <label className={label}>MFG Year <span aria-hidden="true" className="text-[#DC2626]">*</span><VehicleSearchSelect name="year" required className={field} placeholder="Select year" searchPlaceholder="Search year" options={years.map(value=>({value,label:value}))}/></label>
          <label className={label}>Model <span aria-hidden="true" className="text-[#DC2626]">*</span><input name="model" required maxLength={100} className={field}/></label>
        </div>
      </section>
      </CustomerRcLookup>
      <div className="vehicle-onboarding-steps" aria-label="Vehicle onboarding sections">
        {sections.map((name,i)=><a href={"#vehicle-onboarding-section-"+(i+1)} key={name}><span>{i+1}</span>{name}</a>)}
      </div>
      <div className="vehicle-onboarding-cards">
      <section id="vehicle-onboarding-section-1" className="vehicle-onboarding-card vehicle-onboarding-specification">
        <div className="vehicle-onboarding-card-header"><span><CarFront aria-hidden="true"/></span><div><h2>Vehicle Specification</h2><p>Chassis, engine and capacity details</p></div></div>
        <div className="vehicle-onboarding-fields">
          <label className={label}>Chassis number<input name="chassis" maxLength={50} className={field}/></label>
          <label className={label}>Engine number<input name="engine" maxLength={50} className={field}/></label>
          <label className={label}>Fuel type<VehicleSearchSelect name="fuel" className={field} placeholder="Select fuel" searchPlaceholder="Search fuel" options={["Petrol","Diesel","CNG","Electric","Hybrid","Bi-Fuel","Other"].map(value=>({value,label:value}))}/></label>
          <label className={label}>GVW (GCV / CPM)<input name="capacityGvw" type="number" min="1" className={field}/></label>
          <label className={label}>Engine capacity (cc)<input name="capacityEngine" type="number" min="1" className={field}/></label>
          <label className={label}>Seating capacity (PCV)<input name="capacitySeating" type="number" min="1" className={field}/></label>
        </div>
      </section>
      <section id="vehicle-onboarding-section-2" className="vehicle-onboarding-card vehicle-onboarding-compliance">
        <div className="vehicle-onboarding-card-header"><span><ShieldCheck aria-hidden="true"/></span><div><h2>Compliance & Permit</h2><p>Regulatory and permit information</p></div></div>
        <div className="vehicle-onboarding-fields">
          {([["fitnessDate","Fitness expiry"],["pucDate","PUC expiry"],["roadTaxDate","Road tax expiry"],["nationalPermitDate","National permit expiry"],["localPermitDate","Local permit expiry"]] as const).map(([name,title])=><label key={name} className={label}>{title}<input name={name} type="date" className={field}/></label>)}
        </div>
      </section>
      </div>
      <section aria-label="Vehicle form actions" className="vehicle-onboarding-actions flex min-h-[68px] items-center justify-end gap-2 px-4 py-3">
        <Link href={{pathname:"/customer/vehicles",query:{account:account.id}}} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#CBD8E8] bg-white px-5 text-[12px] font-semibold text-[#17365F] transition hover:bg-[#F1F6FD]">Cancel</Link>
        <button type="submit" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#071D49] px-5 text-[12px] font-semibold text-white">Save Vehicle</button>
      </section>
      </div>
    </CustomerVehicleForm>
  </div>;
}
