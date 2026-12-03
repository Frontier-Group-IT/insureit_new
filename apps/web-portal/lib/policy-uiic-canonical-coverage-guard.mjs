// Agent B: read-only post-transaction coverage parity gate for United India.
// Do not interpret a successful Motor insert as an eligible automatic booking.
const DATE = /^\\d{4}-\\d{2}-\\d{2}$/;
const isDay = v => typeof v === 'string' && DATE.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z')) && new Date(v + 'T00:00:00Z').toISOString().slice(0,10) === v;
const norm = v => v instanceof Date && !Number.isNaN(v.valueOf()) ? v.toISOString().slice(0,10) : typeof v === 'string' ? v.slice(0,10) : null;
const hold = reason => ({ matchesSource: false, automaticBookingEligible: false, reason });
/** Source is the independently verified original-PDF coverage contract; persisted is the canonical SQL policy row. */
export function verifyUiicCanonicalCoverParity(source, persisted) {
  if (!source || !persisted || !['united_india_private_car_bundled_native_pdf','united_india_two_wheeler_tp_native_pdf'].includes(source.sourceParserId)) return hold('not_certified_uiic_product');
  const c = source.coverage;
  if (!c || !['odStart','odEnd','tpStart','tpEnd'].every(k => isDay(c[k]))) return hold('source_coverage_incomplete');
  const bundled = source.sourceParserId === 'united_india_private_car_bundled_native_pdf';
  if (bundled && (!isDay(c.cpaStart) || !isDay(c.cpaEnd) || c.cpaEnd >= c.tpEnd)) return hold('source_bundled_cpa_invalid');
  if (!bundled && (c.cpaStart != null || c.cpaEnd != null)) return hold('tp_only_cpa_must_be_absent');
  const keys = [['od_valid_from','odStart'],['od_valid_upto','odEnd']];
  if (bundled) keys.push(['tp_valid_from','tpStart'],['tp_valid_upto','tpEnd'],['cpa_valid_from','cpaStart'],['cpa_valid_upto','cpaEnd']);
  else {
    // Existing TP-only canonical rows may represent term using legacy validity;
    // do not infer missing separate TP columns as a positive match.
    keys.push(['tp_valid_from','tpStart'],['tp_valid_upto','tpEnd']);
    if (persisted.cpa_valid_from != null || persisted.cpa_valid_upto != null) return hold('unexpected_tp_only_cpa');
  }
  for (const [db, pdf] of keys) if (norm(persisted[db]) !== c[pdf]) return hold('canonical_' + db + '_source_mismatch');
  if (norm(persisted.start_date) !== c.odStart || norm(persisted.end_date) !== c.odEnd) return hold('canonical_legacy_validity_mismatch');
  return { matchesSource: true, automaticBookingEligible: false, reason: 'coverage_parity_only_not_authorization' };
}
