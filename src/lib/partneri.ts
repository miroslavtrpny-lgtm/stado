// Partneři: odměny za obchody, jejich byty a přivedení lidé (čisté funkce).
import type { DB, Odmena, Partner } from "./types";

/** Výsledná odměna: % ze základu (zaokrouhleno na koruny), jinak zadaná částka. */
export function castkaOdmeny(o: Pick<Odmena, "zaklad" | "procento"> & { castka: number | null }): number {
  if (o.procento != null && o.zaklad != null) return Math.round((o.zaklad * o.procento) / 100);
  return o.castka ?? 0;
}

export function jmenoPartnera(p: Pick<Partner, "jmeno" | "prijmeni" | "nazev_firmy">): string {
  return `${p.jmeno ?? ""} ${p.prijmeni ?? ""}`.trim() || p.nazev_firmy || "Bez jména";
}

export function partnerStav(p: Partner, db: DB) {
  const odmeny = db.odmeny.filter((o) => o.partner_id === p.id);
  const celkem = odmeny.reduce((a, o) => a + o.castka, 0);
  const vyplaceno = odmeny.filter((o) => o.vyplaceno).reduce((a, o) => a + o.castka, 0);
  return {
    byty: db.byty.filter((b) => b.partner_id === p.id),
    investori: db.investori.filter((i) => i.partner_id === p.id),
    klienti: db.klienti.filter((k) => k.partner_id === p.id),
    odmeny,
    celkem,
    vyplaceno,
    dluzime: celkem - vyplaceno,
  };
}
