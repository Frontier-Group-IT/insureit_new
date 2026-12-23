import { Suspense } from "react";
import { AuthPortalShell } from "@/components/auth-portal-shell";
import { LoginForm } from "@/components/login-form";

/**
 * The supplied cityscape asset contains the complete left-side visual composition.
 * Keep it in CSS, not duplicated as live headings/icons.
 */
export default function LoginPage() {
  return (
    <AuthPortalShell
      title="Sign in to your workspace"
      subtitle="Access policies, claims, customers and operations."
      referenceHeader={<span className="sr-only">INSUREIT — Your Safety, Our Promise</span>}
      referenceHero={<div aria-hidden="true" />}
    >
      <Suspense fallback={<p className="text-sm text-slate-500">Loading sign-in...</p>}>
        <LoginForm />
      </Suspense>
    </AuthPortalShell>
  );
}
