import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const login = read("../app/login/page.tsx");
const css = read("../app/login/login-reference.module.css");
const form = read("../components/login-form.tsx");
const shell = read("../components/auth-portal-shell.tsx");
const asset = new URL("../public/assets/Insureit Insurance Cityscape and Vehicles.png", import.meta.url);
assert.ok(existsSync(asset), "Cityscape reference image must exist");
assert.match(css, /Insureit%20Insurance%20Cityscape%20and%20Vehicles\.png/);
assert.match(css, /100% 100% no-repeat/);
assert.match(css, /\.card\s*\{/);
assert.match(css, /position: absolute/);
assert.match(css, /@media \(max-width: 900px\)/);
assert.ok(login.includes("<AuthPortalShell") && login.includes("<LoginForm />"));
assert.ok(!login.includes("Every Risk. One Solution."), "Do not overlay duplicate text on the reference artwork");
assert.ok(!login.includes("categories.map"), "Do not overlay duplicate icons on the reference artwork");
assert.ok(shell.includes("referenceHeader") && shell.includes("referenceHero") && shell.includes("{children}"));
for (const token of ["/api/auth/captcha", "verifyCaptcha", "signInWithPassword", "/auth/session", "/forgot-password", "window.location.replace", "maxLength={5}", "Remember me", "(email only)", "Enter Captcha", "Sign In", 'autoComplete="current-password"']) assert.ok(form.includes(token), token);
for (const path of ["../app/invite/page.tsx", "../app/forgot-password/page.tsx", "../app/reset-password/page.tsx"]) {
  const recovery = read(path);
  assert.ok(recovery.includes("<AuthPortalShell"));
  assert.doesNotMatch(recovery, /referenceHeader=|referenceHero=/);
}
console.log("Cityscape reference background, responsive layout and preserved auth contracts passed.");
