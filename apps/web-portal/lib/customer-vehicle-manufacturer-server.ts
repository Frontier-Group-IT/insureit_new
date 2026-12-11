import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { resolveActiveManufacturerBrand, type ActiveManufacturerIdentity } from "@/lib/vehicle-manufacturer-resolution";

type Manufacturer = { id: string; name: string; display_name: string | null };
type Brand = { id: string; manufacturer_id: string; brand_name: string; is_primary: boolean };
type Alias = { id: string; manufacturer_id: string; alias: string };

/** Server-only master lookup; no customer records or privileged credentials returned. */
export async function resolveCustomerVehicleManufacturer(raw: string | null): Promise<string | null> {
  if (!raw?.trim()) return null;
  const db = createSupabaseAdminClient();
  const [makes, brands, aliases] = await Promise.all([
    fetchAllPages<Manufacturer, unknown>((from,to) => db.from("vehicle_manufacturers").select("id,name,display_name").eq("is_active",true).order("id").range(from,to)),
    fetchAllPages<Brand, unknown>((from,to) => db.from("vehicle_manufacturer_brands").select("id,manufacturer_id,brand_name,is_primary").eq("is_active",true).order("id").range(from,to)),
    fetchAllPages<Alias, unknown>((from,to) => db.from("vehicle_manufacturer_aliases").select("id,manufacturer_id,alias").eq("is_active",true).order("id").range(from,to)),
  ]);
  if (makes.error || brands.error || aliases.error) throw new Error("Vehicle manufacturer master unavailable.");
  const master: ActiveManufacturerIdentity[] = (makes.data ?? []).map(make => ({
    name: make.name, displayName: make.display_name,
    aliases: (aliases.data ?? []).filter(alias => alias.manufacturer_id === make.id).map(alias => alias.alias),
    brands: (brands.data ?? []).filter(brand => brand.manufacturer_id === make.id).map(brand => ({ name: brand.brand_name, primary: brand.is_primary })),
  }));
  return resolveActiveManufacturerBrand(raw, master);
}

/** Active public-facing brand labels only; called after customer scope authorization. */
export async function listCustomerVehicleBrands(): Promise<string[]> {
  const db=createSupabaseAdminClient();
  const result=await fetchAllPages<{id:string;brand_name:string},unknown>((from,to)=>db.from("vehicle_manufacturer_brands").select("id,brand_name").eq("is_active",true).order("id").range(from,to));
  if(result.error)throw new Error("Vehicle manufacturer master unavailable.");
  return Array.from(new Set((result.data??[]).map(row=>row.brand_name).filter(Boolean))).sort((a,b)=>a.localeCompare(b));
}
