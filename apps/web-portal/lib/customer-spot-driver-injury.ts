export type DriverInjury = {
  driver_injured: boolean;
  driver_deceased: boolean;
  driver_injury_remarks: string | null;
};

export function parseDriverInjury(form: FormData): DriverInjury {
  const injured = form.get("driverInjured") === "true";
  const deceased = injured && form.get("driverDeceased") === "true";
  const remarks = injured ? String(form.get("driverInjuryRemarks") ?? "").trim() : "";
  if (injured && (!remarks || remarks.length > 2000)) {
    throw new Error("Enter injury remarks (up to 2,000 characters).");
  }
  return { driver_injured: injured, driver_deceased: deceased, driver_injury_remarks: remarks || null };
}

export function readDriverInjury(...sources: unknown[]): DriverInjury | null {
  for (const source of sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)) continue;
    const value = source as Record<string, unknown>;
    if (typeof value.driver_injured !== "boolean") continue;
    return {
      driver_injured: value.driver_injured,
      driver_deceased: value.driver_injured && value.driver_deceased === true,
      driver_injury_remarks: value.driver_injured && typeof value.driver_injury_remarks === "string" ? value.driver_injury_remarks : null,
    };
  }
  return null;
}
