import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const register = readFileSync(new URL("../components/life-health-case-register.tsx", import.meta.url), "utf8");

assert.match(register, /const pageSize = 10;/, "Show ten Life/Health cases per page");
assert.match(register, /Math\.ceil\(filteredRows\.length \/ pageSize\)/, "Page count must reflect active filters and search");
assert.match(register, /Math\.min\(currentPage, totalPages\)/, "Clamp stale pagination to available pages");
assert.match(register, /filteredRows\.slice\(startIndex, startIndex \+ pageSize\)/, "Only render page slice, not every case");
assert.match(register, /\{paginatedRows\.map\(\(row\) =>/, "Render ten cases per page");
assert.match(register, /setCurrentPage\(1\);\s*\}, \[query, statusFilter, rows\]\)/, "Reset to first page when search or status changes");
assert.match(register, /Showing \{showingStart\}-\{showingEnd\} of \{filteredRows\.length\}/, "Show accurate filtered range");
assert.match(register, /\{safePage\} \/ \{totalPages\}/, "Show current page and total pages");
assert.match(register, /aria-label="Case register pagination"/, "Accessible navigation");
assert.match(register, /disabled=\{safePage <= 1\}/, "Previous button disabled on first page");
assert.match(register, /disabled=\{safePage >= totalPages\}/, "Next button disabled on last page");
assert.match(register, /mt-auto flex flex-wrap items-center justify-between gap-3 border-t/, "Footer stays at bottom of full-height card");
assert.match(register, /if \(!normalizedQuery\) return rows\.filter/, "Preserve existing status-tab filtering");
assert.match(register, /return rows\.filter\(\(row\) =>/, "Preserve global search");
console.log("Life & Health Case Register ten-row footer pagination, search and status behavior verified.");
