import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
const register = read("../app/customer/(protected)/renewals/customer-renewals-register.tsx");
const motion = read("../app/customer/(protected)/renewals/renewals-motion.module.css");

// Selected category is clearly purple; unselected cards stay white; alerts remain in count badges.
assert.ok(register.includes("const cardTone = selected"), "Card tone must depend on selection, not alert counts");
assert.ok(register.includes('border-[#6754DF] bg-[#F0EDFF] ring-1 ring-inset ring-[#6754DF]'), "Selected category has a distinct purple fill and inset outline without changing dimensions");
assert.ok(register.includes('selected ? "font-bold text-[#5741CA]" : "font-semibold text-[#28346A]"'), "Selected title is purple and bold");
assert.ok(register.includes("motion-reduce:transition-none"), "Selection transition respects reduced motion");
const categoryCards=register.slice(register.indexOf('aria-label="Renewal categories"'),register.indexOf('{selectedGroup ?'));
assert.doesNotMatch(categoryCards, /<Check(?:Circle|Icon|Mark)?\b|>Selected</, "No selection checkmark or additional label");
assert.ok(register.includes('border-[#E2E9F5] bg-white hover:bg-[#F7F8FF]'), "Unselected category remains white");
for (const tone of ['bg-[#FFF0F3]', 'bg-[#FFF3F5]', 'bg-[#FFEDF1]', 'bg-[#FFECEF]']) {
  assert.ok(!register.includes(tone), "Old pink/red card fill must not return: " + tone);
}
assert.match(register, /aria-pressed=\{selected\}/);
assert.match(register, /\$\{cardTone\}/);

// Category badges display numbers only, retaining their status meaning through colour, title and aria-label.
assert.match(register, />\{cat\.due\}<\/span>/);
assert.doesNotMatch(register, />Due \{cat\.due\}<\/span>/);
assert.match(register, />\{cat\.expired\}<\/span>/);
assert.doesNotMatch(register, />Expired \{cat\.expired\}<\/span>/);
assert.match(register, /grid min-h-\[76px\] min-w-0 grid-cols-2/, 'Category cards must split into equal halves');
assert.match(register, /flex min-w-0 flex-col items-end gap-1/, 'Badges stack vertically in the right half');
assert.match(register, /h-5 w-full max-w-\[56px\]/, 'Badge widths stay within the right half');
assert.match(register, /cat\.due > 0 \?/);
assert.match(register, /cat\.expired > 0 \?/);
assert.match(register, /role="group" aria-label="Renewal categories"/);

// The table and its renewal status copy must remain unchanged.
assert.match(register, /Due in \$\{item\.daysUntil\} days/);
assert.match(register, /<table className=/);
assert.match(register, /status==="expired"\?item\.daysUntil<0/);

// Keep the count pulse calm and accessible, with motion disabled when requested.
assert.match(motion, /@keyframes countGlowDue/);
assert.match(motion, /@keyframes countGlowExpired/);
assert.match(motion, /transform: scale\(1\.035\)/);
assert.doesNotMatch(motion, /scale\(1\.14\)/);
assert.match(motion, /countPulseDue \{ animation: countGlowDue 2\.6s/);
assert.match(motion, /countPulseExpired \{ animation: countGlowExpired 2\.6s/);
assert.match(motion, /@media \(prefers-reduced-motion: reduce\)/);
assert.match(motion, /\.countPulseDue, \.countPulseExpired \{ animation: none !important; \}/);
console.log("Customer Renewals selected summary cards and labeled alert badges regression passed.");
