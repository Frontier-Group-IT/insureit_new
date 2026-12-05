import { NextResponse } from "next/server";
import sharp from "sharp";
import { createSupabaseWithAccessToken } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadVehicleImageCatalog } from "@/lib/vehicle-image-catalog";
import { resolveVehicleImage } from "@/lib/vehicle-image-match";
import { resolveFamilyArtwork } from "@/lib/vehicle-image-family";
import { vehicleArtworkBounds } from "@/lib/vehicle-artwork-bounds";

export const dynamic = "force-dynamic";
const missing = () => new NextResponse(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const kind = params.get("kind"), record = params.get("record"), vehicleId = params.get("vehicle");
    const fit = params.get("fit");
    const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
    if (!token || !record || !vehicleId || !uuid.test(record) || !uuid.test(vehicleId) ||
        !["customer", "policy", "claim", "selector"].includes(kind ?? "") || !["thumb", "hero"].includes(fit ?? "")) return missing();
    const scoped = createSupabaseWithAccessToken(token);
    const { data: auth, error: authError } = await scoped.auth.getUser(token);
    if (authError || !auth.user) return missing();
    const [identity, access] = await Promise.all([
      scoped.rpc("partner_app_current_identity"),
      scoped.rpc("partner_app_effective_permissions"),
    ]);
    if (identity.error || access.error || !identity.data || !access.data ||
        identity.data.auth_user_id !== auth.user.id || identity.data.actor_kind !== access.data.actor_kind ||
        !["employee", "intermediary"].includes(identity.data.actor_kind)) return missing();
    const capability = kind === "customer" ? "view_customers" : kind === "policy" ? "view_policies" :
      kind === "selector" && identity.data.actor_kind === "employee" ? "manage_claims" : "view_claims";
    const level = access.data.capabilities?.[capability];
    if (!["view", "edit", "approve"].includes(level) ||
        (kind === "selector" && identity.data.actor_kind === "employee" && level === "view")) return missing();

    // Use the same actor-scoped record APIs as the four screens. Never accept
    // manufacturer/model/storage paths supplied by the client.
    let customerId: string | null = null;
    if (kind === "customer") {
      const { data, error } = await scoped.rpc("partner_app_customer_detail", { p_customer_id: record });
      if (error || data?.customer?.id !== record || !Array.isArray(data?.vehicles) ||
          !data.vehicles.some((v: { vehicle_id?: string }) => v.vehicle_id === vehicleId)) return missing();
      customerId = record;
    } else if (kind === "policy") {
      const { data, error } = await scoped.rpc("partner_app_policy_detail", { p_policy_id: record });
      if (error || data?.policy?.id !== record || data?.vehicle?.id !== vehicleId) return missing();
    } else if (kind === "claim") {
      const { data, error } = await scoped.rpc("partner_app_claim_detail", { p_claim_id: record });
      if (error || data?.claim?.id !== record || data?.vehicle?.id !== vehicleId) return missing();
    } else {
      // Same customer scope predicate as the existing paginated claim picker.
      const { data, error } = await scoped.rpc("partner_app_customer_in_scope", { p_customer_id: record });
      if (error || data !== true) return missing();
      customerId = record;
    }

    // Admin reads are strictly after the authenticated scope check, restricted
    // to the verified vehicle ID and customer association where applicable.
    const admin = createSupabaseAdminClient();
    let query = admin.from("vehicles").select("make,model,year,vehicle_type").eq("id", vehicleId);
    if (customerId) query = query.eq("customer_id", customerId);
    const { data: vehicle, error: vehicleError } = await query.maybeSingle();
    if (vehicleError || !vehicle?.model) return missing();
    const catalog = await loadVehicleImageCatalog();
    const match = catalog.resolve(vehicle);
    if (!match) return missing();
    const { data: rows, error } = await catalog.admin.from("vehicle_image_master")
      .select("manufacturer_id,model_key,variant_key,model_year,is_active,storage_path")
      .eq("manufacturer_id", match.manufacturerId).eq("is_active", true).order("id").limit(1000);
    if (error || !rows || rows.length === 1000) return missing();
    const candidates = rows.map(r => ({ manufacturerId: r.manufacturer_id, model: r.model_key, variant: r.variant_key, year: r.model_year, active: r.is_active, path: r.storage_path }));
    const path = match.family
      ? resolveFamilyArtwork(vehicle.model, candidates, match.family.make)
      : resolveVehicleImage({ manufacturerId: match.manufacturerId, model: vehicle.model, year: vehicle.year }, candidates);
    if (!path) return missing();
    const object = await catalog.admin.storage.from("vehicle-images").download(path);
    if (object.error || !object.data) return missing();
    const input = Buffer.from(await object.data.arrayBuffer());
    const decoder = sharp(input, { limitInputPixels: 1080000, failOn: "error" });
    const metadata = await decoder.metadata();
    if (metadata.format !== "webp" || (metadata.pages ?? 1) !== 1 || !metadata.width || !metadata.height) return missing();
    const sample = await decoder.clone().resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const bounds = vehicleArtworkBounds(new Uint8ClampedArray(sample.data), sample.info.width, sample.info.height);
    let output = decoder.clone();
    if (bounds) {
      const sx = metadata.width / sample.info.width, sy = metadata.height / sample.info.height;
      const left = Math.floor(bounds.left * sx), top = Math.floor(bounds.top * sy);
      const right = Math.min(metadata.width, Math.ceil((bounds.left + bounds.width) * sx));
      const bottom = Math.min(metadata.height, Math.ceil((bounds.top + bounds.height) * sy));
      output = output.extract({ left, top, width: right - left, height: bottom - top });
    }
    const size = fit === "hero" ? 900 : 240;
    const image = await output.resize({ width: size, height: size, fit: "inside", withoutEnlargement: true }).webp({ quality: fit === "hero" ? 90 : 82 }).toBuffer();
    return new NextResponse(Uint8Array.from(image).buffer, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return missing();
  }
}
