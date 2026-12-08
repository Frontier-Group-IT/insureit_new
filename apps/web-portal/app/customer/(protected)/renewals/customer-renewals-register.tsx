"use client";
import Link from "next/link";
import Image from "next/image";
import { useMemo, useState } from "react";
import { CalendarDays, CarFront, Bike, FileText, Search, Clock3, ShieldCheck, Leaf, Route, ClipboardCheck, Layers, Hourglass } from "lucide-react";
import { getInsurerLogo } from "@/lib/insurer-logo";
import { CustomerSearchAutocomplete } from "@/components/customer-portal/customer-search-autocomplete";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import styles from "./renewals-motion.module.css";
import { renewalGroup, inRenewalRange } from "./renewal-timeline";

export type RenewalRegisterItem = {
  id: string; title: string; key: string; vehicleId: string; vehicleNo: string;
  vehicleImageUrl?: string | null; vehicleType?: string | null;
  reference: string; insurerName?: string | null; expiry: string; expiryDate: string; daysUntil: number; status: string;
};
export type RenewalCategory = { key: string; title: string; count: number; due: number; expired: number };

const expiredStatusIcon = "/assets/customer-renewals/expired-alert-icon.webp";
const dueStatusIcon = "/assets/customer-renewals/due-warning-icon.webp";
const timelineGroups = [
  { key: "overdue", label: "Overdue", description: "Past due date", icon: Clock3 },
  { key: "due", label: "Due Soon", description: "Due within 45 days", icon: Hourglass },
] as const;
const categoryIcons = { insurance_policy: ShieldCheck, national_permit: FileText, local_permit: FileText, road_tax: Route, puc: Leaf, fitness: ClipboardCheck };
const categoryArtwork: Record<string, string> = {
  insurance_policy: "/assets/customer-renewals/category-policy.png",
  national_permit: "/assets/customer-renewals/category-national-permit.png",
  local_permit: "/assets/customer-renewals/category-local-permit.png",
  road_tax: "/assets/customer-renewals/category-road-tax.png",
  puc: "/assets/customer-renewals/category-puc.png",
  fitness: "/assets/customer-renewals/category-fitness.png",
};
const referenceLabels: Record<string, string> = {
  insurance_policy: "Policy No.",
  national_permit: "National permit ref.",
  local_permit: "Local permit ref.",
  road_tax: "Road tax ref.",
  puc: "PUC certificate no.",
  fitness: "Fitness certificate no.",
};

export function CustomerRenewalsRegister({ accountId, items, categories }: {
  accountId: string; items: RenewalRegisterItem[]; categories: RenewalCategory[];
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [vehicle, setVehicle] = useState("all");
  const [range, setRange] = useState("6");
  const [currentMonth] = useState(() => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7));
  const [activeCategory, setActiveCategory] = useState<string>(() => categories.reduce<RenewalCategory | undefined>((best, cat) => !best || cat.count > best.count ? cat : best, undefined)?.key ?? "insurance_policy");
  const pendingItems = useMemo(() => items.filter(item => item.status === "expired" || item.status === "due"), [items]);
  const vehicles = useMemo(() => Array.from(new Map(pendingItems.map(item => [item.vehicleId, item.vehicleNo])).entries()).sort((a,b) => a[1].localeCompare(b[1])), [pendingItems]);
  const filtered = useMemo(() => pendingItems.filter(item => {
    const matches = [item.vehicleNo, item.title, item.reference, item.expiry, item.insurerName || ""].some(value => value.toLowerCase().includes(query.trim().toLowerCase()));
    return matches && (vehicle === "all" || item.vehicleId === vehicle) && (status === "all" || renewalGroup(item.daysUntil) === status);
  }), [pendingItems, query, vehicle, status]);
  const ranged = filtered.filter(item => inRenewalRange(item.expiryDate, item.daysUntil, currentMonth, range));
  const counts = new Map<string, number>();
  const expiredCounts = new Map<string, number>();
  const dueCounts = new Map<string, number>();
  for (const item of ranged) {
    counts.set(item.key, (counts.get(item.key) ?? 0) + 1);
    if (item.status === "expired") expiredCounts.set(item.key, (expiredCounts.get(item.key) ?? 0) + 1);
    if (item.status === "due") dueCounts.set(item.key, (dueCounts.get(item.key) ?? 0) + 1);
  }
  const records = ranged.filter(item => item.key === activeCategory).sort((a,b) => a.daysUntil - b.daysUntil);
  const options = pendingItems.flatMap(item => [item.vehicleNo, item.title, item.reference, item.insurerName || ""]);
  const groups = timelineGroups.map(group => ({ ...group, records: records.filter(item => renewalGroup(item.daysUntil) === group.key) })).filter(group => group.records.length);

  return <section className={`customer-renewals-page customer-register-panel ${styles.page}`}>
    <div className={styles.toolbar}>
    <header className={styles.heading}>
      <span className={styles.headingIcon}><CalendarDays aria-hidden="true" /></span>
      <h1>Renewals</h1>
    </header>
    <div className={styles.filters}>
      <label className={`customer-register-control ${styles.control}`}><Search aria-hidden="true"/><CustomerSearchAutocomplete label="Search renewals" value={query} onChange={setQuery} options={options} hints={["Search policy, vehicle no., or ref. no…"]} className="min-w-0 w-full text-[12px]"/></label>
      <label className={styles.control}><CarFront aria-hidden="true"/><select aria-label="Filter by vehicle" value={vehicle} onChange={e => setVehicle(e.target.value)}><option value="all">All Vehicles</option>{vehicles.map(([id,no]) => <option key={id} value={id}>{no}</option>)}</select></label>
      <label className={styles.control}><Layers aria-hidden="true"/><select aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}><option value="all">All Status</option><option value="overdue">Overdue</option><option value="due">Due Soon</option></select></label>
      <label className={styles.control}><CalendarDays aria-hidden="true"/><select aria-label="Filter by date range" value={range} onChange={e => setRange(e.target.value)}><option value="3">Next 3 Months</option><option value="6">Next 6 Months</option><option value="12">Next 12 Months</option><option value="all">All Dates</option></select></label>
    </div>
    </div>
    <div className={styles.categories} role="group" aria-label="Renewal categories">
      {categories.map(cat => {
        const Icon = categoryIcons[cat.key as keyof typeof categoryIcons] ?? FileText;
        const selected = activeCategory === cat.key;
        return <button key={cat.key} type="button" className={styles.category} data-category={cat.key} aria-pressed={selected} aria-label={`${cat.title}: ${counts.get(cat.key) ?? 0} total, ${expiredCounts.get(cat.key) ?? 0} expired, ${dueCounts.get(cat.key) ?? 0} due`} onClick={() => setActiveCategory(cat.key)}>
          <span className={styles.categoryTop}>
            <span className={styles.categoryIcon}>{categoryArtwork[cat.key] ? <Image src={categoryArtwork[cat.key]} alt="" width={30} height={30} unoptimized/> : <Icon aria-hidden="true"/>}</span>
            <span className={styles.categoryTitle}>{cat.title}</span>
            <strong className={styles.categoryTotal}>{counts.get(cat.key) ?? 0}</strong>
          </span>
          <span className={styles.categoryBadges}>
            <span className={styles.expiredBadge} aria-label={`Expired ${expiredCounts.get(cat.key) ?? 0}`}><Image src={expiredStatusIcon} alt="" width={22} height={22} unoptimized/>{expiredCounts.get(cat.key) ?? 0}</span>
            <span className={styles.dueBadge} aria-label={`Due ${dueCounts.get(cat.key) ?? 0}`}><Image src={dueStatusIcon} alt="" width={22} height={22} unoptimized/>{dueCounts.get(cat.key) ?? 0}</span>
          </span>
        </button>;
      })}
    </div>
    <section aria-label="Renewal timeline" className={styles.timeline}>
      {groups.map(group => <div key={group.key} className={styles.group} data-tone={group.key}>
        <div className={styles.groupLabel}><strong>{group.label}</strong><small>{group.description}</small></div>
        <div className={styles.groupTrack}><span/></div>
        <div className={styles.groupRecords}>{group.records.map(item => {
          const logo = item.key === "insurance_policy" ? getInsurerLogo(item.insurerName) : null;
          const Icon = group.icon;
          const CategoryIcon = categoryIcons[item.key as keyof typeof categoryIcons] ?? FileText;
          const statusArtwork = group.key === "overdue" ? expiredStatusIcon : group.key === "due" ? dueStatusIcon : null;
          const reference = item.reference.trim();
          const vehicleImageEndpoint = `/api/customer/vehicle-image?account=${encodeURIComponent(accountId)}&vehicle=${encodeURIComponent(item.vehicleId)}`;
          const VehicleFallback = /^(TWP|TW|2W)/i.test(item.vehicleType ?? "") ? Bike : CarFront;
          const href = item.key === "insurance_policy" && reference ? { pathname: "/customer/policies", query: { account: accountId, q: reference } } : { pathname: `/customer/vehicles/${item.vehicleId}`, query: { account: accountId } };
          return <article className={styles.record} key={item.id}>
            <div className={styles.identity}><span className={styles.logo}>{logo ? <Image src={logo} alt={item.insurerName || "Insurer"} width={36} height={36} unoptimized/> : <CategoryIcon aria-hidden="true"/>}</span><div className={styles.reference}><span>{item.title}</span><Link href={href} title={reference || `View ${item.title.toLowerCase()} vehicle details`}>{reference ? <>{referenceLabels[item.key] ?? "Document reference"}: <b>{reference}</b></> : <b>View Vehicle Details</b>}</Link></div></div>
            <div className={styles.field}><span className={styles.vehicleThumb}><FittedVehicleArtwork src={item.vehicleImageUrl ?? vehicleImageEndpoint} recoverySrc={vehicleImageEndpoint} alt="" className={styles.vehicleArtwork} fallback={<VehicleFallback aria-hidden="true"/>}/></span><div><small>Vehicle No.</small><strong>{item.vehicleNo}</strong></div></div>
            <div className={styles.field}><CalendarDays aria-hidden="true"/><div><small>Expiry Date</small><strong>{item.expiry}</strong></div></div>
            <span className={styles.status}>{statusArtwork ? <Image src={statusArtwork} alt="" width={22} height={22} unoptimized/> : <Icon aria-hidden="true"/>}{group.label}</span>
            <div className={styles.days} data-overdue={item.daysUntil < 0} data-due={group.key === "due"}><small>{item.daysUntil < 0 ? "Past due by" : "Due in"}</small><strong>{Math.abs(item.daysUntil).toLocaleString("en-IN")} {Math.abs(item.daysUntil) === 1 ? "day" : "days"}</strong></div>
          </article>;
        })}</div>
      </div>)}
      {!groups.length && <div className={styles.empty} role="status"><Image src="/assets/customer-renewals/empty-state.svg" alt="" width={190} height={138} unoptimized/><h2>No renewals match this selection</h2><p>Choose another category or filter to view renewal records.</p></div>}
    </section>
  </section>;
}
