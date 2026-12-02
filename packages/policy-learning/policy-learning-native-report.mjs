import {aggregateNativeLearningCandidates} from "./policy-learning-candidate-aggregate.mjs";
import {analyzeNativeParserLearningResult} from "./policy-learning-native-result.mjs";

/**
 * Local-only n8n output analyzer. Accepts a JSON array of parser returns
 * on stdin. Outputs approved diagnostic vocabulary ONLY (never source data).
 * Deliberately has no database, webhook, network or booking capability.
 */
const MAX_BYTES=1024*1024;
let raw="";
try {
  for await (const chunk of process.stdin) {
    raw+=chunk.toString("utf8");
    if(Buffer.byteLength(raw,"utf8")>MAX_BYTES) throw new Error("too_many_input_bytes");
  }
  const data=JSON.parse(raw);
  if(!Array.isArray(data) || data.length<1 || data.length>500) throw new Error("invalid_input_count");
  const reports=data.map(analyzeNativeParserLearningResult);
  const summary=aggregateNativeLearningCandidates(reports);
  process.stdout.write(JSON.stringify({
    ...summary,
    totalParserResponses:data.length,
    unsupportedOrMalformed:data.filter((_,i)=>reports[i].reason!==undefined).length,
    // Can never be read as policy booking readiness.
    bookingAllowed:false,writeAllowed:false,autoPromote:false
  },null,2)+"\n");
} catch {
  process.stderr.write("native_learning_diagnostic_rejected\n");
  process.exitCode=1;
}
