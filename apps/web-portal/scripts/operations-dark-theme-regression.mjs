import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import postcss from "postcss";
import tailwindcss from "tailwindcss";

const config = fileURLToPath(new URL("../tailwind.config.ts", import.meta.url));
const result = await postcss([tailwindcss({ config })]).process("@tailwind base;\n@tailwind utilities;", { from: undefined });
const scope = 'html[data-operations-theme="dark"]';
const selectors = new Map();
result.root.walkRules((rule) => {
  if (rule.selector.startsWith(scope)) selectors.set(rule.selector, rule);
});
function mapped(token, property, pseudo = "") {
  const selector = scope + ' [class~="' + token + '"]' + pseudo;
  const rule = selectors.get(selector);
  assert.ok(rule, "Missing theme rule: " + selector);
  assert.ok(rule.nodes.some((node) => node.type === "decl" && node.prop === property), "Missing " + property + " in " + selector);
}
for (const token of ["text-[#0F172A]", "text-[#334155]", "text-[#252944]", "text-[#102B53]", "text-[#17213e]", "text-[#17365F]"]) mapped(token, "color");
for (const token of ["bg-white", "bg-[#F8FAFC]", "bg-white/72", "bg-[#EAF2FF]"]) mapped(token, "background-color");
mapped("hover:bg-[#FAFCFF]", "background-color", ":hover");
mapped("border-[#CBD5E1]", "border-color");
assert.ok(!selectors.has(scope + ' [class~="bg-[#17365D]"]'), "Preserve primary action backgrounds");
assert.ok(!selectors.has(scope + ' [class~="text-white"]'), "Preserve light foregrounds");
console.log("Operations theme: compiled CSS contains scoped Policy Register, breadcrumb, sidebar and shared surface mappings.");

const midnight = readFileSync(new URL("../app/operations-theme.css", import.meta.url), "utf8");
const midnightRoot = postcss.parse(midnight);
midnightRoot.walkRules(rule => assert.ok(rule.selectors.every(selector => selector.startsWith(scope)), "Theme must remain scoped: " + rule.selector));
for (const [name, value] of [["--operations-surface", "#162238"], ["--surface-app", "#0b1224"], ["--operations-input", "#0e192c"], ["--operations-accent", "#609cff"]]) {
  assert.ok(midnight.includes(name + ": " + value), "Missing approved midnight color " + name);
}
assert.ok(midnight.includes('nav[aria-label="Policy sections"] button[aria-current="step"]'), "Missing active onboarding section styling");
console.log("Midnight palette and Operations-only scoping verified.");
