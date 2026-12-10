import Image from "next/image";

type IconKind = "customer" | "vehicle" | "policy" | "document";

// Cropped from the 3D icon reference supplied for the Policy Intake redesign.
// Local image assets avoid runtime requests to external icon providers.
const icons: Record<IconKind, { src: string; alt: string }> = {
  customer: { src: "/images/policy-intake/section-customer.webp", alt: "Customer representative" },
  vehicle: { src: "/images/policy-intake/section-vehicle.webp", alt: "Vehicle lookup" },
  policy: { src: "/images/policy-intake/section-policy.webp", alt: "Insurance document and shield" },
  document: { src: "/images/policy-intake/section-document.webp", alt: "Reviewed policy folder" },
};

export function PolicyIntake3DIcon({ kind }: { kind: IconKind }) {
  const icon = icons[kind];
  return <Image src={icon.src} width={48} height={48} alt={icon.alt} className="h-12 w-12 shrink-0 object-contain" unoptimized />;
}
