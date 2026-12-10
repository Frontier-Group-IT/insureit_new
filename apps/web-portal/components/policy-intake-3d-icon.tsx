type IconKind = "customer" | "vehicle" | "policy" | "document";

/**
 * Compact, dimensional vector artwork for Policy Intake review sections.
 * No remote image dependency; each icon has its own gradient IDs.
 */
export function PolicyIntake3DIcon({ kind }: { kind: IconKind }) {
  const id = `intake-3d-${kind}`;
  return (
    <svg viewBox="0 0 64 64" width="48" height="48" role="img" aria-label={({
      customer: "Customer information",
      vehicle: "Vehicle information",
      policy: "Insurance protection",
      document: "Policy document and review",
    } as Record<IconKind, string>)[kind]} className="h-12 w-12 shrink-0 overflow-visible" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={`${id}-tile`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={kind === "vehicle" ? "#E3FFF8" : kind === "policy" ? "#EEE9FF" : kind === "document" ? "#E8F3FF" : "#E9F4FF"}/>
          <stop offset="100%" stopColor={kind === "vehicle" ? "#B0ECDD" : kind === "policy" ? "#CFC5FF" : kind === "document" ? "#C2DAFF" : "#B8D7FC"}/>
        </linearGradient>
        <linearGradient id={`${id}-main`} x1="0.1" y1="0" x2=".9" y2="1">
          <stop offset="0%" stopColor={kind === "vehicle" ? "#56D7B4" : kind === "policy" ? "#A99AFD" : kind === "document" ? "#7CB3FF" : "#6BB7FF"}/>
          <stop offset="52%" stopColor={kind === "vehicle" ? "#12A78C" : kind === "policy" ? "#7860D8" : kind === "document" ? "#3975D9" : "#317ADC"}/>
          <stop offset="100%" stopColor={kind === "vehicle" ? "#087F73" : kind === "policy" ? "#4D36A2" : kind === "document" ? "#1A479B" : "#164AA6"}/>
        </linearGradient>
        <linearGradient id={`${id}-light`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF"/>
          <stop offset="100%" stopColor="#D8E7FF"/>
        </linearGradient>
        <filter id={`${id}-shadow`} x="-30%" y="-30%" width="170%" height="170%">
          <feDropShadow dx="0" dy="3" stdDeviation="2.4" floodColor="#172F69" floodOpacity=".22"/>
        </filter>
      </defs>
      <rect x="4" y="5" width="54" height="54" rx="17" fill={`url(#${id}-tile)`} stroke="#FFFFFF" strokeWidth="1.5"/>
      <path d="M13 15 Q24 7 44 12" stroke="#FFFFFF" strokeOpacity=".7" strokeWidth="3" fill="none" strokeLinecap="round"/>
      {kind === "customer" && (
        <g filter={`url(#${id}-shadow)`}>
          <path d="M13 46 Q15 32 31 32 Q48 32 51 46 L51 49 Q31 55 13 49Z" fill="#194B9A" stroke="#164388" strokeWidth="1"/>
          <path d="M16 44 Q19 34 31 34 Q43 34 48 44 Q34 49 16 44Z" fill={`url(#${id}-main)`}/>
          <path d="M24 34 L31 43 L38 34" stroke="#CBEAFF" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M23 21 Q23 12 31 12 Q40 12 40 22 L38 29 Q35 34 31 34 Q26 34 24 29Z" fill={`url(#${id}-main)`} stroke="#2A67BF" strokeWidth=".7"/>
          <path d="M24 19 Q29 14 35 16 Q39 18 39 22" stroke="#BDE0FF" strokeWidth="2" strokeLinecap="round" fill="none"/>
          <ellipse cx="30" cy="19" rx="4.5" ry="2" fill="#FFFFFF" opacity=".3"/>
        </g>
      )}
      {kind === "vehicle" && (
        <g filter={`url(#${id}-shadow)`}>
          <path d="M10 36 L15 26 L39 25 L48 34 L51 36 L51 45 L11 45Z" fill={`url(#${id}-main)`} stroke="#097F76" strokeWidth="1.1" strokeLinejoin="round"/>
          <path d="M17 28 L37 27 L44 35 L14 35Z" fill="#D4FCFF" stroke="#48ADBA" strokeWidth=".8"/>
          <path d="M32 28 L32 35" stroke="#74BFC6" strokeWidth="1.2"/>
          <path d="M12 37 L50 37 L49 43 L13 43Z" fill="#128C7F" opacity=".8"/>
          <path d="M13 38 L17 38" stroke="#E7FFFB" strokeWidth="2" strokeLinecap="round"/>
          <path d="M43 38 L48 38" stroke="#E7FFFB" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="20" cy="45" r="5.8" fill="#153A61" stroke="#D2F5F5" strokeWidth="1"/>
          <circle cx="20" cy="45" r="2.5" fill="#B7E3ED"/>
          <circle cx="43" cy="45" r="5.8" fill="#153A61" stroke="#D2F5F5" strokeWidth="1"/>
          <circle cx="43" cy="45" r="2.5" fill="#B7E3ED"/>
          <path d="M17 27 L36 26" stroke="#FFFFFF" strokeOpacity=".85" strokeWidth="1.6" strokeLinecap="round"/>
        </g>
      )}
      {kind === "policy" && (
        <g filter={`url(#${id}-shadow)`}>
          <path d="M31 10 L49 17 L47 35 Q44 46 31 52 Q18 46 15 35 L13 17Z" fill="#4D3A9B"/>
          <path d="M31 12 L47 19 L45 34 Q42 43 31 49 Q20 44 17 34 L15 19Z" fill={`url(#${id}-main)`} stroke="#BAAAFF" strokeWidth="1.1"/>
          <path d="M31 15 L44 20 L43 33 Q41 39 31 46" fill="none" stroke="#DCD4FF" strokeWidth="2" opacity=".6"/>
          <path d="M23 31 L29 37 L40 25" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
          <path d="M23 31 L29 37 L40 25" stroke="#CEFFEE" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
        </g>
      )}
      {kind === "document" && (
        <g filter={`url(#${id}-shadow)`}>
          <path d="M18 15 L40 15 L49 24 L49 47 Q49 50 46 50 L18 50 Q15 50 15 47 L15 18 Q15 15 18 15Z" fill="#2656A2"/>
          <path d="M18 12 L38 12 L47 21 L47 45 Q47 47 44 47 L18 47 Q16 47 16 45 L16 15 Q16 12 18 12Z" fill={`url(#${id}-light)`} stroke="#2F75D1" strokeWidth="1.1"/>
          <path d="M38 12 L38 21 L47 21Z" fill={`url(#${id}-main)`} stroke="#2F75D1" strokeWidth=".8"/>
          <path d="M22 27 L40 27 M22 32 L36 32 M22 37 L31 37" stroke="#8CB1DF" strokeWidth="2.3" strokeLinecap="round"/>
          <circle cx="40" cy="40" r="9" fill={`url(#${id}-main)`} stroke="#FFFFFF" strokeWidth="1.4"/>
          <path d="M36 40 L39 43 L44 37" stroke="#FFFFFF" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
        </g>
      )}
    </svg>
  );
}
