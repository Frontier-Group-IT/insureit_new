export type VehicleManufacturerResolution = {
  value: string;
  method: "exact" | "normalized" | "contained";
};

export function normalizeFetchedVehicleManufacturer(value: string | null | undefined) {
  const raw = value?.replace(/\\s+/g, " ").trim();
  if (!raw) return null;

  const key = raw
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "");

  if (key === "dicv" || (key.startsWith("daimler") && !key.includes("mercedes"))) {
    return "Bharat Benz";
  }

  return raw;
}

const LEGAL_SUFFIXES = new Set([
  "CO",
  "COMPANY",
  "CORPORATION",
  "CORP",
  "INDIA",
  "LLP",
  "LTD",
  "LIMITED",
  "PVT",
  "PRIVATE",
]);

function normalizedWords(value: string) {
  return value
    .toUpperCase()
    .replace(/&/g, " AND ")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function canonicalWords(value: string) {
  const words = normalizedWords(value).filter((word) => !LEGAL_SUFFIXES.has(word));
  return words.length ? words : normalizedWords(value);
}

function normalizedKey(value: string) {
  return canonicalWords(value).join(" ");
}

function uniqueWords(value: string) {
  return Array.from(new Set(canonicalWords(value)));
}

function isSubset(smaller: string[], larger: string[]) {
  const largeSet = new Set(larger);
  return smaller.every((word) => largeSet.has(word));
}

export function resolveVehicleManufacturer(
  rawValue: string | null | undefined,
  options: string[],
): VehicleManufacturerResolution | null {
  const raw = rawValue?.trim();
  if (!raw) return null;

  const uniqueOptions = Array.from(new Set(options.map((option) => option.trim()).filter(Boolean)));
  const exact = uniqueOptions.find((option) => option.localeCompare(raw, undefined, { sensitivity: "accent" }) === 0);
  if (exact) return { value: exact, method: "exact" };

  const rawKey = normalizedKey(raw);
  if (!rawKey) return null;

  const normalizedMatches = uniqueOptions.filter((option) => normalizedKey(option) === rawKey);
  if (normalizedMatches.length === 1) return { value: normalizedMatches[0], method: "normalized" };

  const rawWords = uniqueWords(raw);
  const containedMatches = uniqueOptions.filter((option) => {
    const optionWords = uniqueWords(option);
    if (!optionWords.length || !rawWords.length) return false;
    if (optionWords.length === 1) return rawWords.includes(optionWords[0]);
    return isSubset(optionWords, rawWords) || isSubset(rawWords, optionWords);
  });

  if (containedMatches.length === 1) return { value: containedMatches[0], method: "contained" };
  return null;
}

export type ActiveManufacturerIdentity = {
  name: string;
  displayName: string | null;
  aliases: string[];
  brands: { name: string; primary: boolean }[];
};

/** Resolve only a unique approved master identity; never guess a brand from a substring. */
export function resolveActiveManufacturerBrand(rawValue: string | null | undefined, master: ActiveManufacturerIdentity[]): string | null {
  const raw = normalizeFetchedVehicleManufacturer(rawValue);
  if (!raw) return null;
  const exactKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const candidates = master.flatMap(item => [
    ...item.brands.map(brand => ({ item, label: brand.name, brand: brand.name })),
    ...[item.name, item.displayName, ...item.aliases].filter((name): name is string => Boolean(name)).map(label => ({ item, label, brand: null })),
  ]);
  const exact = candidates.filter(candidate => exactKey(candidate.label) === exactKey(raw));
  const matches = exact.length ? exact : candidates.filter(candidate => normalizedKey(candidate.label) === normalizedKey(raw));
  const owners = new Set(matches.map(match => match.item));
  if (owners.size !== 1) return null;
  const item = matches[0].item;
  const direct = [...new Set(matches.flatMap(match => match.brand ? [match.brand] : []))];
  if (direct.length === 1) return direct[0];
  if (direct.length > 1) return null;
  const primary = item.brands.filter(brand => brand.primary);
  if (primary.length === 1) return primary[0].name;
  if (item.brands.length === 1) return item.brands[0].name;
  return null;
}

/**
 * Strict approved-master resolver for policy intake automation.
 * A make may map only to one active OEM after source aliases and vehicle
 * segment are considered. No fuzzy guessing, inserts, or PDF field rewriting.
 */
export type PolicyManufacturerMasterRow = {
  id: string;
  name: string;
  display_name: string | null;
  is_active: boolean;
};
export type PolicyManufacturerAliasRow = {
  manufacturer_id: string;
  alias: string;
  is_active: boolean;
};
export type PolicyManufacturerBrandRow = {
  manufacturer_id: string;
  brand_name: string;
  is_primary: boolean;
  is_active: boolean;
};
export type PolicyManufacturerSegmentRow = {
  manufacturer_id: string;
  segment_code: string;
};
export function resolveApprovedPolicyManufacturer(input: {
  make: string;
  vehicleClass: string;
  manufacturers: PolicyManufacturerMasterRow[];
  aliases: PolicyManufacturerAliasRow[];
  brands: PolicyManufacturerBrandRow[];
  segments: PolicyManufacturerSegmentRow[];
}): string | null {
  const raw = input.make.trim();
  if (!raw) return null;
  const exactKey = (v: string) => v.normalize("NFKC").toUpperCase().replace(/&/g,"AND").replace(/[^A-Z0-9]/g,"");
  const key = exactKey(raw);
  // Passenger-carrying *commercial* vehicles are not private passenger cars.
  const vehicleClass = input.vehicleClass.toUpperCase();
  const segment = /\\b(PCV|GCV|GOODS CARRYING|PASSENGER CARRYING|TAXI|BUS|COMMERCIAL|SCHOOL VAN)\\b/.test(vehicleClass)
    ? "COMMERCIAL_VEHICLE"
    : /\\b(TWO WHEELER|TWP|MOTORCYCLE|SCOOTER)\\b/.test(vehicleClass)
      ? "TWO_WHEELER"
      : /\\b(CONSTRUCTION|EXCAVATOR|BACKHOE|EARTHMOVING)\\b/.test(vehicleClass)
        ? "CONSTRUCTION_EQUIPMENT"
        : /\\b(PRIVATE CAR|PASSENGER VEHICLE)\\b/.test(vehicleClass)
          ? "PASSENGER_VEHICLE" : null;
  const eligible = input.manufacturers.filter(m => m.is_active
    && (!segment || input.segments.some(s => s.manufacturer_id === m.id && s.segment_code === segment)));
  const candidates = eligible.filter(m => [m.name, m.display_name,
    ...input.aliases.filter(a => a.is_active && a.manufacturer_id === m.id).map(a => a.alias),
    ...input.brands.filter(b => b.is_active && b.manufacturer_id === m.id).map(b => b.brand_name),
  ].some(v => v && exactKey(v) === key));
  // Duplicate brand labels (e.g. TATA on two OEMs) are not sufficient evidence.
  if (candidates.length !== 1) return null;
  const owner = candidates[0];
  const ownerBrands = input.brands.filter(b => b.is_active && b.manufacturer_id === owner.id);
  const exactBrand = ownerBrands.filter(b => exactKey(b.brand_name) === key);
  if (exactBrand.length === 1) return exactBrand[0].brand_name;
  const primary = ownerBrands.filter(b => b.is_primary);
  if (primary.length === 1) return primary[0].brand_name;
  return ownerBrands.length === 1 ? ownerBrands[0].brand_name : null;
}
