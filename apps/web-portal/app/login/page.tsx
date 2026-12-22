import { Suspense } from "react";
import { Building2, Car, Headphones, HeartPulse, ShieldCheck, UsersRound, Zap } from "lucide-react";
import { BrandLockup } from "@/components/brand-lockup";
import { AuthPortalShell } from "@/components/auth-portal-shell";
import { LoginForm } from "@/components/login-form";
import styles from "./login-reference.module.css";

const categories = [
  { Icon: UsersRound, name: "Life", position: "life" },
  { Icon: HeartPulse, name: "Health", position: "health" },
  { Icon: Car, name: "Motor", position: "motor" },
  { Icon: Building2, name: "Non-Motor", position: "nonMotor" },
] as const;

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
            <p className={styles.headline}>Every Risk. One Solution.</p>
            <p className={styles.description}>Motor, Health, Life, Business</p>
          </div>
          <div className={styles.artwork}>
            {categories.map(({ Icon, name, position }) => (
              <div className={`${styles.category} ${styles[position]}`} key={name}>
                <Icon aria-hidden="true" />
                <span>{name}<br />Insurance</span>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <Suspense fallback={<p className="text-sm text-slate-500">Loading sign-in...</p>}>
        <LoginForm />
      </Suspense>
    </AuthPortalShell>
  );
}
