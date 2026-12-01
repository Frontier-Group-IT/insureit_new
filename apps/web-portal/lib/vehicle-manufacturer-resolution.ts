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
