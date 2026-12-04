// Uživatelská jména pro účty investorů a klientů (Supabase potřebuje e-mail → jmeno@stado.local).
export const DOMENA_UCTU = "stado.local";

export function naEmail(vstup: string): string {
  const t = vstup.trim();
  return t.includes("@") ? t : `${t.toLowerCase()}@${DOMENA_UCTU}`;
}

/** Jména, která má jen správce (stejný seznam je v Edge Function sprava-uctu). */
export const REZERVOVANA_JMENA = ["admin", "administrator", "spravce", "root"];

export const platneJmeno = (jmeno: string) => {
  const j = jmeno.trim().toLowerCase();
  return /^[a-z0-9.-]{3,30}$/.test(j) && !/\s/.test(jmeno.trim()) && !REZERVOVANA_JMENA.includes(j);
};

export function vygenerovatHeslo(): string {
  const znaky = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = new Uint32Array(12);
  crypto.getRandomValues(b);
  return [...b].map((x) => znaky[x % znaky.length]).join("");
}

/** Návrh uživatelského jména z celého jména: „Žofie Šťastná“ → „zofie.stastna“ (vždy platné). */
export function navrhJmena(jmeno: string, prijmeni: string): string {
  const cast = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  let n = [cast(jmeno), cast(prijmeni)].filter(Boolean).join(".").slice(0, 30);
  while (n.length < 3) n += "0";
  return n;
}
