export type CoverageRecord = {
  policy_type: string | null;
  start_date: string | null;
  end_date: string | null;
  status?: string | null;
  superseded_by_policy_id?: string | null;
  business_line?: string | null;
  od_valid_from?: string | null;
  od_valid_upto?: string | null;
  tp_valid_from?: string | null;
  tp_valid_upto?: string | null;
};

export type InsuranceSummary = {
  status: "Insured" | "Due Soon" | "Expired" | "Uninsured";
  validUntil: string | null;
  detail: string;
};

type Component = "OD" | "TP" | "Recorded";
type Interval = { component: Component; start: string; end: string };

const excluded = new Set(["cancelled", "canceled", "rejected", "void", "superseded"]);

function dateKey(value?: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function summarizeVehicleInsurance(policies: CoverageRecord[], today: string): InsuranceSummary {
  const intervals: Interval[] = [];
  function add(component: Component, start?: string | null, end?: string | null) {
    if (dateKey(start) && dateKey(end) && start <= end) intervals.push({ component, start, end });
  }

  for (const policy of policies) {
    if (policy.superseded_by_policy_id || excluded.has((policy.status ?? "").trim().toLowerCase())) continue;
    if (policy.business_line && policy.business_line.trim().toLowerCase() !== "motor") continue;
    const product = (policy.policy_type ?? "").trim().toLowerCase();
    if (product === "package" || product === "comprehensive") {
      add("OD", policy.od_valid_from ?? policy.start_date, policy.od_valid_upto ?? policy.end_date);
      add("TP", policy.tp_valid_from ?? policy.start_date, policy.tp_valid_upto ?? policy.end_date);
    } else if (product === "bundled") {
      add("OD", policy.od_valid_from ?? policy.start_date, policy.od_valid_upto ?? policy.end_date);
      // The bundled general expiry is OD expiry; never infer a TP expiry.
      add("TP", policy.tp_valid_from ?? policy.start_date, policy.tp_valid_upto);
    } else if (["saod", "own damage", "standalone own damage"].includes(product)) {
      add("OD", policy.od_valid_from ?? policy.start_date, policy.od_valid_upto ?? policy.end_date);
    } else if (["third party", "third-party", "tp"].includes(product)) {
      add("TP", policy.tp_valid_from ?? policy.start_date, policy.tp_valid_upto ?? policy.end_date);
    } else if (product === "motor" || policy.business_line?.trim().toLowerCase() === "motor") {
      // A generic motor record confirms only its recorded period, not both components.
      add("Recorded", policy.start_date, policy.end_date);
    }
  }

  const started = intervals.filter(interval => interval.start <= today);
  const latest = (items: Interval[]) => items.reduce<string | null>((end, interval) =>
    !end || interval.end > end ? interval.end : end, null);
  const components = (["OD", "TP"] as const).flatMap(component => {
    const end = latest(started.filter(interval => interval.component === component));
    return end ? [{ component, end }] : [];
  });
  const recorded = latest(started.filter(interval => interval.component === "Recorded"));
  const evaluated = components.length ? components : recorded ? [{ component: "Recorded" as const, end: recorded }] : [];
  const future = intervals.some(interval => interval.start > today);
  const validUntil = evaluated.map(interval => interval.end).sort()[0];
  if (!validUntil) {
    return { status: "Uninsured", validUntil: null, detail: future ? "Future policy recorded; no current coverage confirmed" : "No valid coverage period recorded in INSUREIT" };
  }

  // An unidentified motor record cannot silently renew an identified OD or TP component.
  const detail = evaluated.map(interval => interval.component + " until " + interval.end).join(" · ")
    + (components.length === 1 ? " · Other component not confirmed" : "")
    + (components.length && recorded && recorded >= today ? " · Other recorded cover (type unverified)" : "")
    + (future ? " · Future policy recorded" : "");
  const dueDate = new Date(today + "T00:00:00Z");
  dueDate.setUTCDate(dueDate.getUTCDate() + 30);
  return {
    status: validUntil < today ? "Expired" : validUntil <= dueDate.toISOString().slice(0, 10) ? "Due Soon" : "Insured",
    validUntil,
    detail,
  };
}
