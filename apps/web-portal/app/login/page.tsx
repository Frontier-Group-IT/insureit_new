import { Suspense } from "react";
import { Headphones, ShieldCheck, Zap } from "lucide-react";
import { BrandLockup } from "@/components/brand-lockup";
import { AuthPortalShell } from "@/components/auth-portal-shell";
import { LoginForm } from "@/components/login-form";
import styles from "./login-reference.module.css";

export default function LoginPage() {
  return (
    <AuthPortalShell
      title="Sign in to your workspace"
      subtitle="Access policies, claims, customers and operations."
      referenceHeader={<>
        <BrandLockup size="default" />
        <div className={styles.headerBenefits} aria-label="INSUREIT services">
          <div className={styles.headerBenefit}><ShieldCheck aria-hidden="true" /><span>Trusted<br />Insurance Partner</span></div>
          <div className={styles.headerBenefit}><Zap aria-hidden="true" /><span>Quick<br />Policy Issuance</span></div>
          <div className={styles.headerBenefit}><Headphones aria-hidden="true" /><span>Claim<br />Assistance</span></div>
        </div>
        </>}
      referenceHero={
        <div className={styles.hero}>
          <div className={styles.copy}>
            <p className={styles.description}>Motor, Health, Life, Business</p>
          </div>
          <div className={styles.artwork} />
        </div>
      }
    >
      <Suspense fallback={<p className="text-sm text-slate-500">Loading sign-in...</p>}>
        <LoginForm />
      </Suspense>
    </AuthPortalShell>
  );
}
