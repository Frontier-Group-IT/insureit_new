import { readDriverInjury } from "./customer-spot-driver-injury";

export type InternalSpotIntimationDetails = {
  incident_at: string | null;
  spot_intimation_at: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  driver_injured: boolean | null;
  driver_deceased: boolean | null;
  driver_injury_remarks: string | null;
  location: string | null;
  accident_description: string | null;
};

type StageDetailLike = {
  details: Record<string, unknown> | null;
};

function boolValue(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function storedOrFallback(details: Record<string, unknown>, key: string, fallback: string | null) {
  return Object.prototype.hasOwnProperty.call(details, key) ? stringValue(details[key]) : fallback;
}

function legacyDriverName(description: string | null) {
  if (!description) return null;
  const match = description.match(/(?:^|\n)\s*driver(?:\s*name)?\s*[:\-]\s*([^,;\n]+)/i);
  return match?.[1]?.trim() || null;
}

function legacyDriverPhone(description: string | null) {
  if (!description) return null;
  const match = description.match(/(?:mobile|phone|contact)\s*[:\-]\s*(\+?\d[\d\s-]{7,})/i) ?? description.match(/\b(\+?91[-\s]?)?[6-9]\d{9}\b/);
  return match?.[0]?.replace(/^(mobile|phone|contact)\s*[:\-]\s*/i, "").trim() || null;
}

export function readInternalSpotIntimationDetails(rows: StageDetailLike[], claim: {
  accident_at?: string | null;
  spot_intimation_at?: string | null;
  accident_location?: string | null;
  accident_description?: string | null;
  customer_driver_injury?: unknown;
}) {
  const row = rows.find((item) => item.details?.milestone_key === "spot_intimation" || typeof item.details?.spot_intimation_at === "string" || typeof item.details?.incident_at === "string");
  const details = row?.details ?? {};
  const injuryRow = rows.find((item) => item === row || item.details?.milestone_key === "spot_intimation_remarks");
  const injury = injuryRow?.details ?? details;
  const customerInjury = readDriverInjury(claim.customer_driver_injury);
  const description = claim.accident_description ?? stringValue(details.accident_description) ?? null;
  return {
    incident_at: claim.accident_at ?? stringValue(details.incident_at) ?? stringValue(details.accident_at) ?? null,
    spot_intimation_at: claim.spot_intimation_at ?? stringValue(details.spot_intimation_at),
    driver_name: storedOrFallback(details, "driver_name", legacyDriverName(description)),
    driver_phone: storedOrFallback(details, "driver_phone", legacyDriverPhone(description)),
    driver_injured: boolValue(injury.driver_injured) ?? customerInjury?.driver_injured ?? null,
    driver_deceased: boolValue(injury.driver_deceased) ?? customerInjury?.driver_deceased ?? null,
    driver_injury_remarks: typeof injury.driver_injured === "boolean" ? stringValue(injury.driver_injury_remarks) : customerInjury?.driver_injury_remarks ?? stringValue(injury.driver_injury_remarks),
    location: claim.accident_location ?? storedOrFallback(details, "location", storedOrFallback(details, "accident_location", null)),
    accident_description: description
  } satisfies InternalSpotIntimationDetails;
}

export function validateInternalSpotIntimation(incidentAt: string | null, spotIntimationAt: string | null, now = Date.now()) {
  if (!incidentAt || !spotIntimationAt) {
    throw new Error("Accident date/time and Spot Intimation date/time are required.");
  }
  const incident = parseInternalDateTime(incidentAt);
  const intimation = parseInternalDateTime(spotIntimationAt);
  if (Number.isNaN(incident.getTime()) || Number.isNaN(intimation.getTime())) {
    throw new Error("Enter valid accident and Spot Intimation date/time values.");
  }
  if (incident.getTime() > now || intimation.getTime() > now) {
    throw new Error("Accident and Spot Intimation date/time cannot be in the future.");
  }
  if (intimation.getTime() < incident.getTime()) {
    throw new Error("Spot Intimation cannot be earlier than the accident.");
  }
  return { incidentAt: incident.toISOString(), spotIntimationAt: intimation.toISOString() };
}

function parseInternalDateTime(value: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? new Date(`${value}:00+05:30`) : new Date(value);
}
