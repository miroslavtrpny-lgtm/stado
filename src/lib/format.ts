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

/**
 * Částka z volného textu: „1 100 000“, „1100000“, „1,1 mil“, „1.1m“, „800 tis“, „800k“, „1 100 000 Kč“.
 * Prázdné / nesmysl → null.
 */
export function parseCastka(vstup: string | number | null | undefined): number | null {
  if (vstup == null) return null;
  if (typeof vstup === "number") return Number.isFinite(vstup) ? vstup : null;
  let t = vstup.toLowerCase().replace(/ | /g, " ").replace(/kč|czk/g, "").trim();
  if (!t) return null;
  let nasobek = 1;
  if (/(mil|mio|m)\.?$/.test(t)) { nasobek = 1_000_000; t = t.replace(/(mil|mio|m)\.?$/, ""); }
  else if (/(tis|k)\.?$/.test(t)) { nasobek = 1_000; t = t.replace(/(tis|k)\.?$/, ""); }
  t = t.replace(/\s/g, "");
  // „1.100.000“ nebo „1,100,000“ = oddělovače tisíců; „1,5“ / „1.5“ = desetinná čárka
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, "");
  else t = t.replace(",", ".");
  if (!/^-?\d*\.?\d+$/.test(t)) return null;
  const n = Number(t) * nasobek;
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}
