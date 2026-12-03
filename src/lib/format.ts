export function kc(n: number | null | undefined, opts: { znamenko?: boolean } = {}): string {
  if (n == null || Number.isNaN(n)) return "–";
  const s = Math.round(n).toLocaleString("cs-CZ") + " Kč";
  return opts.znamenko && n > 0 ? "+" + s : s;
}

/** Krátce: 1,25 mil. / 350 tis. */
export function kcKratce(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1_000_000) return (n / 1_000_000).toLocaleString("cs-CZ", { maximumFractionDigits: 2 }) + " mil.";
  if (a >= 1_000) return Math.round(n / 1_000).toLocaleString("cs-CZ") + " tis.";
  return Math.round(n).toLocaleString("cs-CZ") + " Kč";
}

export function pct(n: number | null | undefined, des = 1): string {
  if (n == null || Number.isNaN(n)) return "–";
  return (n * 100).toLocaleString("cs-CZ", { maximumFractionDigits: des }) + " %";
}

export function datum(d: string | null | undefined): string {
  if (!d) return "–";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${Number(day)}. ${Number(m)}. ${y}`;
}

/** "1 200 000" → 1200000; prázdné → null */
export function parseCislo(s: string): number | null {
  const t = s.replace(/\s|Kč/g, "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Česká čísla: 1 byt, 2 byty, 5 bytů */
export function sklon(n: number, jeden: string, dva: string, pet: string): string {
  const a = Math.abs(n);
  return `${n} ${a === 1 ? jeden : a >= 2 && a <= 4 ? dva : pet}`;
}
