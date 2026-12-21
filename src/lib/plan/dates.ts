const MONTHS_UA = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];

/** "YYYY-MM" + month number of the project (1-based) → "березень 2027 р." */
export function monthName(startMonth: string, m: number): string {
  const [y, mm] = startMonth.split("-").map(Number);
  const idx = mm - 1 + (m - 1);
  const year = y + Math.floor(idx / 12);
  return `${MONTHS_UA[idx % 12]} ${year} р.`;
}

export function defaultStartMonth(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth() + 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
