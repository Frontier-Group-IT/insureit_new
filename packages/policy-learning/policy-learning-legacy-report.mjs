import { summarizeLegacyOcrBenchmark, legacyNativeParserEligibility } from "./policy-learning-legacy-benchmark.mjs";

/** stdin-only, metadata-only local report; never connects to production. */
const MAX_BYTES = 1024 * 1024;
let raw="";
try {
  for await (const part of process.stdin) {
    raw += part.toString("utf8");
    if(Buffer.byteLength(raw,"utf8")>MAX_BYTES) throw new Error("payload_too_large");
  }
  const parsed=JSON.parse(raw);
  const report=summarizeLegacyOcrBenchmark(parsed);
  const output={
    ...report,
    nativePdfPromotion:legacyNativeParserEligibility(report)
  };
  process.stdout.write(JSON.stringify(output,null,2)+"\n");
} catch {
  // Never print raw rows, JSON parsing location or policyholder fields.
  process.stderr.write("legacy_evidence_report_rejected\n");
  process.exitCode=1;
}
