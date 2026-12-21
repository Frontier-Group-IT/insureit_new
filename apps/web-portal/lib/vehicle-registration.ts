const STANDARD_VEHICLE_REGISTRATION = /^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{1,4}$/;
const BHARAT_SERIES_REGISTRATION = /^\d{2}BH\d{4}[A-HJ-NP-Z]{1,2}$/;
// Legacy pre-1989 state/district series can use three letters followed by 1–4 digits.
// Syntax acceptance does not constitute RC verification; ownership/duplicate checks stay unchanged.
const LEGACY_VEHICLE_REGISTRATION = /^[A-Z]{3}[0-9]{1,4}$/;
// Some historical registrations are printed as a two-digit district prefix,
// two-letter series and two-digit serial (for example 14UN33).
// Accept this narrow format without relaxing standard or BH-series validation.
const SHORT_NUMERIC_PREFIX_REGISTRATION = /^[0-9]{2}[A-Z]{2}[0-9]{2}$/;

export function normalizeVehicleRegistrationNumber(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidVehicleRegistrationNumber(value: string) {
  const normalized = normalizeVehicleRegistrationNumber(value);
  return STANDARD_VEHICLE_REGISTRATION.test(normalized) || BHARAT_SERIES_REGISTRATION.test(normalized) || LEGACY_VEHICLE_REGISTRATION.test(normalized) || SHORT_NUMERIC_PREFIX_REGISTRATION.test(normalized);
}

type VehicleRegistrationDisplaySource = {
  vehicle_no?: string | null;
  registration_status?: string | null;
  chassis_no?: string | null;
};

export function displayVehicleRegistrationNumber(vehicle: VehicleRegistrationDisplaySource) {
  const vehicleNo = (vehicle.vehicle_no ?? "").trim();
  const isUnregistered =
    vehicle.registration_status === "registration_pending" ||
    /^(?:NEW|PENDING)-/i.test(vehicleNo);

  if (!isUnregistered) return vehicleNo || "—";

  const chassisSource =
    (vehicle.chassis_no ?? "").trim() ||
    vehicleNo.replace(/^(?:NEW|PENDING)-/i, "");
  const normalizedChassis = chassisSource.toUpperCase().replace(/[^A-Z0-9]/g, "");

  return normalizedChassis ? `New-${normalizedChassis}` : "—";
}
