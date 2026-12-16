import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const shell = read("../components/auth-portal-shell.tsx");
const login = read("../app/login/page.tsx");
const css = read("../components/auth-portal-shell.module.css");
const form = read("../components/login-form.tsx");
const image = readFileSync(new URL("../public/images/login-background.webp", import.meta.url));
assert.equal(createHash("sha256").update(image).digest("hex"), "1da131685e7b69b653eab3dcc242e5471a71bafec5487cf62d7a5c6147322e84", "Use the exact approved artwork");
assert.ok(image.length < 150_000, "Keep the approved login artwork lightweight");
assert.match(shell, /hero\?: ReactNode/);
assert.ok(shell.includes("lg:grid-cols-[minmax(0,1fr)_minmax(340px,470px)]"));
assert.ok(shell.includes('hidden w-full min-w-0 lg:block'));
assert.ok(shell.includes('hero ? <div') && shell.includes('bg-[#D8EBFF]') && shell.includes('bg-[#DDF6EC]'));
assert.match(shell, /max-w-\[470px\]/);
assert.match(shell, /<BrandLockup size="hero"/);
assert.match(login, /hero=\{<LoginHero \/>\}/);
assert.match(login, /<LoginForm \/>/);
for (const phrase of ["Protection for Every Journey.", "Your safety, our promise.", "Motor", "Non-Motor", "Life", "Health"]) assert.ok(login.includes(phrase), phrase);
assert.match(css, /url\("\/images\/login-background\.webp"\)/);
assert.match(css, /aspect-ratio: 16 \/ 9/);
assert.match(css, /background-size: contain/);
assert.match(css, /prefers-reduced-motion: no-preference/);
for (const path of ["../app/forgot-password/page.tsx", "../app/reset-password/page.tsx"]) {
  const recovery = read(path);
  assert.match(recovery, /<AuthPortalShell/);
  assert.doesNotMatch(recovery, /\bhero=|login-background/);
}
for (const token of ["/api/auth/captcha", "verifyCaptcha", "signInWithPassword", "/auth/session", "/forgot-password", "window.location.replace"]) assert.ok(form.includes(token), token);
console.log("Login artwork, layout scoping, reduced motion and auth source contracts passed.");
