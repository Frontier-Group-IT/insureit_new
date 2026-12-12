import assert from "node:assert/strict";
import test from "node:test";

let sequence = 0;
async function loadHeaderRules({ vercelEnv = "preview", auditFlag = undefined } = {}) {
  const old = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    INSUREIT_CSP_REPORT_ONLY: process.env.INSUREIT_CSP_REPORT_ONLY,
  };
  try {
    process.env.VERCEL_ENV = vercelEnv;
    if (auditFlag === undefined) delete process.env.INSUREIT_CSP_REPORT_ONLY;
    else process.env.INSUREIT_CSP_REPORT_ONLY = auditFlag;
    const configUrl = new URL(`../next.config.mjs?security-csp-test=${++sequence}`, import.meta.url);
    const { default: config } = await import(configUrl.href);
    return config.headers();
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function header(rule, name) {
  return rule.headers.find((entry) => entry.key === name)?.value;
}

function route(rules, source) {
  const match = rules.find((rule) => rule.source === source);
  assert.ok(match, `Missing header rule for ${source}`);
  return match;
}

function checkAuditedRoute(rule) {
  const enforced = header(rule, "Content-Security-Policy");
  const reportOnly = header(rule, "Content-Security-Policy-Report-Only");
  assert.ok(enforced, "Existing enforced policy must stay present");
  assert.ok(reportOnly, "Opt-in preview should set the report-only policy");
  assert.match(enforced, /script-src 'self' 'unsafe-inline'/);
  assert.doesNotMatch(reportOnly.match(/script-src[^;]*/)?.[0] ?? "", /'unsafe-inline'/);
  assert.ok(reportOnly.includes("object-src 'none'"), "Retain script policy context");
  assert.equal(
    reportOnly,
    enforced.replace(/(script-src[^;]*?)\s'unsafe-inline'/, "$1"),
    "Audit policy must differ only by script unsafe-inline"
  );
}

test("default preview retains enforced CSP and adds no report-only header", async () => {
  const rules = await loadHeaderRules();
  for (const source of ["/(.*)", "/firebase-otp-test/:path*", "/customer/claims/:id/download"]) {
    const rule = route(rules, source);
    assert.ok(header(rule, "Content-Security-Policy"));
    assert.equal(header(rule, "Content-Security-Policy-Report-Only"), undefined);
  }
});

test("opt-in preview adds strictly observational CSP to default and specialized routes", async () => {
  const rules = await loadHeaderRules({ auditFlag: "1" });
  const defaultRoute = route(rules, "/(.*)");
  const firebaseRoute = route(rules, "/firebase-otp-test/:path*");
  const embeddedRoute = route(rules, "/customer/claims/:id/download");
  checkAuditedRoute(defaultRoute);
  checkAuditedRoute(firebaseRoute);
  checkAuditedRoute(embeddedRoute);
  assert.match(header(defaultRoute, "Content-Security-Policy"), /frame-ancestors 'none'/);
  assert.match(header(embeddedRoute, "Content-Security-Policy"), /frame-ancestors 'self'/);
  assert.match(header(embeddedRoute, "Content-Security-Policy-Report-Only"), /frame-ancestors 'self'/);
  assert.match(header(firebaseRoute, "Content-Security-Policy-Report-Only"), /https:\/\/www\.recaptcha\.net/);
});

test("production can never receive the experimental report-only policy", async () => {
  const rules = await loadHeaderRules({ vercelEnv: "production", auditFlag: "1" });
  for (const rule of rules) {
    assert.equal(header(rule, "Content-Security-Policy-Report-Only"), undefined);
  }
});

test("invalid flag does not activate report-only preview", async () => {
  const rules = await loadHeaderRules({ auditFlag: "true" });
  assert.equal(header(route(rules, "/(.*)"), "Content-Security-Policy-Report-Only"), undefined);
});


test("portal-wide microphone is same-origin while other device restrictions remain", async () => {
  const rules = await loadHeaderRules({ vercelEnv: "production" });
  assert.equal(header(route(rules, "/(.*)"), "Permissions-Policy"), "camera=(), microphone=(self), geolocation=(), payment=(), usb=()");
  for (const rule of rules.filter(rule => rule.source !== "/(.*)")) {
    assert.equal(header(rule, "Permissions-Policy"), undefined, "Special routes inherit the portal-wide policy");
  }
});
