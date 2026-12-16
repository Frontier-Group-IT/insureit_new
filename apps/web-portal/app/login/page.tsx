import { Suspense } from "react";
import { Building2, Car, HeartHandshake, HeartPulse } from "lucide-react";
import styles from "@/components/auth-portal-shell.module.css";
import { AuthPortalShell } from "@/components/auth-portal-shell";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <AuthPortalShell
      title="Sign in to your workspace"
      subtitle="Secure access to claims, customers, policies and operations."
      hero={<LoginHero />}
    >
      <Suspense fallback={<p className="text-sm text-slate-500">Loading sign-in...</p>}>
        <LoginForm />
      </Suspense>
    </AuthPortalShell>
  );
}

function LoginHero() {
  const categories = [
    { label: "Motor", Icon: Car },
    { label: "Non-Motor", Icon: Building2 },
    { label: "Life", Icon: HeartHandshake },
    { label: "Health", Icon: HeartPulse },
  ];

  return (
    <div className={`${styles.loginHero} mx-auto flex w-full max-w-[1120px] flex-col items-start gap-3`}>
      <div className="px-2">
        <p className="text-[clamp(1.75rem,2.6vw,2.75rem)] font-extrabold leading-tight tracking-[-0.035em] text-[#071D49]">Protection for Every Journey.</p>
        <p className="mt-2 text-sm font-medium text-[#59687A]">Your safety, our promise.</p>
      </div>
      <div className={styles.loginArtwork} aria-hidden="true" />
      <div className="flex w-full flex-wrap items-center justify-center gap-x-6 gap-y-2 px-2 text-xs font-semibold text-[#123F67]">
        {categories.map(({ label, Icon }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
