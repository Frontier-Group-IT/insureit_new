/**
 * Deduplicate recurring *verified diagnostic categories*, never raw PDF
 * records. Repetition alone is not independent source evidence or approval.
 */
const SAFE=/^[a-z][a-z0-9_]{1,100}$/;
const ALLOWED=new Set(["registration_syntax_or_source","manufacturer_model_fuel_evidence"]);
export function aggregateNativeLearningCandidates(reports) {
  if(!Array.isArray(reports) || reports.length>10000) throw new Error("invalid_learning_reports");
  const byKind=new Map();
  let rejectedReports=0;
  for(const report of reports) {
    if(!report || !["review","source_parser_checks_passed"].includes(report.state) ||
      report.bookingAllowed!==false || report.writeAllowed!==false ||
      report.autoPromote!==false || typeof report.parserFamily!=="string" ||
      !SAFE.test(report.parserFamily) || !Array.isArray(report.trainingCandidates)) {
      rejectedReports++;continue;
    }
    const uniqueKinds=new Set();
    for(const item of report.trainingCandidates) {
      if(!item || !ALLOWED.has(item.kind) || item.status!=="candidate" ||
        item.verified!==false || !Array.isArray(item.requiredEvidence)) continue;
      uniqueKinds.add(item.kind);
    }
    for(const kind of uniqueKinds) {
      const entry=byKind.get(kind)??{
        kind,status:"candidate",observations:0,
        parserFamilies:new Set(),requiresIndependentEvidence:true,
        autoPromote:false,bookingAllowed:false
      };
      entry.observations++;
      entry.parserFamilies.add(report.parserFamily);
      byKind.set(kind,entry);
    }
  }
  return {
    mode:"deduplicated_diagnostic_only",
    candidateCount:byKind.size,
    rejectedReports,
    candidates:[...byKind.values()].sort((a,b)=>a.kind.localeCompare(b.kind)).map(x=>({
      kind:x.kind,status:x.status,observations:x.observations,
      parserFamilies:[...x.parserFamilies].sort(),
      requiresIndependentEvidence:true,autoPromote:false,bookingAllowed:false
    }))
  };
}
