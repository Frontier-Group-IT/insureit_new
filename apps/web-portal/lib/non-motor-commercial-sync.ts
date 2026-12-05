export type NonMotorCommercialInput = {
  basis: string | null | undefined;
  percent: number | null | undefined;
  amount: number | null | undefined;
  legacyRate: number | null | undefined;
  legacyTotal: number | null | undefined;
  scheme?: number | null;
  version?: string | null;
};

export function resolveNonMotorCommercial(input: NonMotorCommercialInput, net: number) {
  const scheme = Number(input.scheme ?? 0);
  const legacy = input.version === "commercial_control_v3";
  if (legacy && input.legacyTotal != null) {
    const amount = Math.max(0, Number(input.legacyTotal) - scheme);
    const rate = net > 0 ? amount / net * 100 : 0;
    // Recover the persisted amount, not an assumed OD/TP rate. If a percentage
    // cannot represent it accurately, retain the amount as a fixed basis.
    if (net > 0 && rate <= 100 && Math.abs(rate - Number(rate.toFixed(8))) * net / 100 < .005)
      return { basis: "NET_PREMIUM_PERCENT" as const, percent: Number(rate.toFixed(8)), amount };
    return { basis: "FIXED_AMOUNT" as const, percent: null, amount };
  }
  if (input.basis === "FIXED_AMOUNT") return { basis: "FIXED_AMOUNT" as const, percent: null, amount: Number(input.amount ?? 0) };
  const percent = input.percent ?? input.legacyRate ?? null;
  return { basis: "NET_PREMIUM_PERCENT" as const, percent, amount: net * Number(percent ?? 0) / 100 };
}
