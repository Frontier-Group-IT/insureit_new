import { Suspense } from "react";
import { Building2, Car, Headphones, HeartPulse, ShieldCheck, UsersRound, Zap } from "lucide-react";
import { BrandLockup } from "@/components/brand-lockup";
import { LoginForm } from "@/components/login-form";
import styles from "./login-reference.module.css";

const highlights = [
  { Icon: ShieldCheck, first: "Trusted", second: "Insurance Partner" },
  { Icon: Zap, first: "Quick", second: "Policy Issuance" },
  { Icon: Headphones, first: "Claim", second: "Assistance" },
];

const categories = [
  { Icon: UsersRound, name: "Life", position: "life" },
  { Icon: HeartPulse, name: "Health", position: "health" },
  { Icon: Car, name: "Motor", position: "motor" },
  { Icon: Building2, name: "Non-Motor", position: "nonMotor" },
] as const;

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.backdrop} aria-hidden="true" />
      <header className={styles.header}>
        <BrandLockup size="hero" />
        <div className={styles.highlights}>
          {highlights.map(({ Icon, first, second }) => (
            <div className={styles.highlight} key={first}>
              <Icon aria-hidden="true" />
              <span>{first}<br />{second}</span>
            </div>
          ))}
        </div>
      </header>
      <div className={styles.content}>
        <div className={styles.hero}>
          <div className={styles.copy}>
            <span className={styles.accent} aria-hidden="true" />
            <p className={styles.headline}>Your One-Stop<br />Insurance Portal</p>
            <p className={styles.description}>Complete insurance solutions for your vehicles, business, health and family.</p>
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
        <section className={styles.card} aria-labelledby="login-heading">
          <div className={styles.cardLogo}><BrandLockup size="hero" className="max-w-full" /></div>
          <h1 id="login-heading">Sign in to your workspace</h1>
          <p className={styles.subtitle}>Access policies, claims, customers and operations.</p>
          <Suspense fallback={<p className="text-sm text-slate-500">Loading sign-in...</p>}>
            <LoginForm />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
