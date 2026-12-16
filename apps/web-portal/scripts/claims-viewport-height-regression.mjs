import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source=readFileSync(new URL("../app/claims/claims-workspace.tsx",import.meta.url),"utf8");
assert.match(source,/flex min-h-\[calc\(100dvh-185px\)\] flex-col/, "Claims workspace fills available desktop viewport");
assert.match(source,/min-h-\[400px\] flex-1 flex-col overflow-hidden rounded-xl border/, "Claim section grows with viewport even with one row");
assert.match(source,/flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border/, "Table wrapper flexes to occupy claim section");
assert.match(source,/min-h-0 flex-1 flex-col overflow-x-auto/, "Table body fills spare space without stretching rows");
assert.match(source,/w-full shrink-0 min-w-\[1120px\]/, "Populated table does not stretch rows");
assert.match(source,/flex min-h-\[290px\] flex-1 items-center justify-center bg-white/, "Empty state fills and centers in spare table body");
assert.match(source,/mt-auto flex items-center justify-between gap-4 border-t/, "Pagination stays at the card bottom");
assert.match(source,/const visibleRows = rows\.slice\(start, start \+ pageSize\)/, "Claims pagination still limits visible rows");
assert.match(source,/Showing \{rows\.length \? start \+ 1 : 0\}/, "Claim row count remains accurate");
assert.match(source,/activeMode === "external" \? "External claims" : "Internal claims"/, "Both internal and external views use same expanding layout");
assert.match(source,/onPageChange\(safePage - 1\)/);
assert.match(source,/onPageChange\(safePage \+ 1\)/);
console.log("Claims viewport-filling card, compact rows, and bottom pagination regression passed.");

// Proceed must remain a real, same-origin browser navigation even when the
// client-side app router is stalled; claim access is checked on the server.
assert.match(source, /<a href=\{\`\/claims\/\$\{encodeURIComponent\(claim\.id\)\}\`\} onClick=\{\(event\) => proceedToClaim\(event, claim\.id\)\}/, "Proceed opens the exact claim with immediate loading feedback");
assert.match(source, /min-h-9 min-w-\[76px\]/, "Proceed has a usable compact touch/click target");
assert.doesNotMatch(source, /<Link prefetch=\{false\} href=\{\`\/claims\/\$\{claim\.id\}\`\}/, "Proceed must not depend on the client-side router");

assert.match(source, /const \[processingClaimId, setProcessingClaimId\] = useState<string \| null>\(null\)/, "Track the clicked claim only");
assert.match(source, /if \(navigatingClaimRef\.current\) return;/, "Prevent double navigation on repeated clicks");
assert.match(source, /setProcessingClaimId\(claimId\);/, "Show Processing immediately on click");
assert.match(source, /window\.setTimeout\(\(\) => window\.location\.assign\(target\), 80\)/, "Allow spinner to paint before full browser navigation");
assert.match(source, /<LoaderCircle aria-hidden="true" className="h-3\.5 w-3\.5 animate-spin" \/>Processing\.\.\./, "Clicked row displays animated Processing");
assert.match(source, /aria-busy=\{processingClaimId === claim\.id\}/, "Announce row processing accessibly");
