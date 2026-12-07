export function renewalGroup(days: number): "overdue" | "due" | "upcoming" {
  return days < 0 ? "overdue" : days <= 30 ? "due" : "upcoming";
}
export function monthKey(date: string) { return date.slice(0,7); }
export function shiftMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, number - 1 + offset, 1));
  return date.toISOString().slice(0,7);
}
// Keep overdue records visible in forward-looking ranges; only an explicit month selection narrows them.
export function inRenewalRange(expiry: string, days: number, currentMonth: string, range: string) {
  return range === "all" || days < 0 || monthKey(expiry) < shiftMonth(currentMonth, Number(range));
}
