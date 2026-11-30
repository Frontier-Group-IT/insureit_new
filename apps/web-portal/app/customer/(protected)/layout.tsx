import type { ReactNode } from "react";
import "./customer-compact.css";
import "./customer-theme.css";
import { CustomerThemeScope } from "@/components/customer-portal/customer-theme";
import "./customer-full-height.css";
import "./customer-workflow-motion.css";
import "./customer-global-motion.css";
import "./customer-experience.css";
import { CustomerExperienceProvider } from "@/components/customer-portal/customer-experience";
import { CustomerRouteMotion } from "@/components/customer-portal/customer-route-motion";
import { CustomerSidebarShell } from "@/components/customer-portal/customer-sidebar-shell";
import { CustomerHeaderActions } from "@/components/customer-portal/customer-header-actions";
import { CustomerRouteBreadcrumbs } from "@/components/customer-portal/customer-route-breadcrumbs";
import { getCustomerWebSession } from "@/lib/customer-web";

export default async function CustomerProtectedLayout({ children }: { children: ReactNode }) {
  const { profile, user } = await getCustomerWebSession();

  return (
    <CustomerThemeScope>
      <CustomerExperienceProvider userId={user.id}>
      <CustomerSidebarShell
        breadcrumbs={<CustomerRouteBreadcrumbs />}
        headerActions={<CustomerHeaderActions name={profile.full_name || "Customer"} userId={user.id} />}
      >
        <main className="customer-motion-page-enter customer-viewport-main min-h-[calc(100vh-66px)] px-3 pb-24 pt-4 sm:px-5 sm:pt-5 lg:px-7 lg:pb-6 lg:pt-3">
          <CustomerRouteMotion className="customer-content-container customer-viewport-content mx-auto w-full max-w-[1480px]">{children}</CustomerRouteMotion>
        </main>
      </CustomerSidebarShell>
      </CustomerExperienceProvider>
    </CustomerThemeScope>
  );
}
