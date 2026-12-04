// Data portálu investora/klienta: jen fakta o jednom člověku (stejný tvar vrací RPC moje_data()).
import { bytFinancovani, bytNaklady, jeAktivni, jmenoInvestora, jmenoKlienta } from "./calc";
import type { Byt, DB, Investor, Klient, Odmena, Partner, Pohyb, Uver } from "./types";

export interface PortalByt {
  id: string;
  nazev: string | null;
  adresa: string | null;
  mesto: string | null;
  dispozice: string | null;
  faze: Byt["faze"];
  financovani: Byt["financovani"];
  kupni_cena: number | null;
  ostatni_naklady: number | null;
  reko_celkem: number;
  prodejni_cena: number | null; // jen u prodaných
  datum_koupe: string | null;
  datum_prodeje: string | null;
  moje_castka: number; // investor: jeho peníze v bytě
  ostatni_castka: number; // investor: všechny ostatní peníze v bytě (investoři + firma), bez jmen
  kupce_nasla_firma: boolean;
  vyplata_klientovi: number | null; // klient: jeho dohodnutý podíl
  vyplaceno_klientovi: boolean;
}

export interface PortalData {
  investor: Investor | null;
  klient: Klient | null;
  pohyby: Pohyb[];
  uvery: Uver[];
  byty: PortalByt[];
  // partner: jeho odměny, byty koupené na jeho firmu (jen název a fáze) a jména lidí, které přivedl
  partner: Partner | null;
  odmeny: Odmena[];
  partner_byty: { id: string; nazev: string | null; adresa: string | null; mesto: string | null; faze: Byt["faze"] }[];
  privedeni: { jmeno: string; typ: "investor" | "klient" }[];
}

function naPortal(b: Byt, db: DB, investorId: string | null): PortalByt {
  const n = bytNaklady(b, db);
  const f = bytFinancovani(b, db);
  const moje = investorId ? f.poInvestorech.get(investorId) ?? 0 : 0;
  const prodano = !jeAktivni(b);
  return {
    id: b.id, nazev: b.nazev, adresa: b.adresa, mesto: b.mesto, dispozice: b.dispozice, faze: b.faze, financovani: b.financovani,
    kupni_cena: b.kupni_cena, ostatni_naklady: b.ostatni_naklady, reko_celkem: n.reko,
    prodejni_cena: prodano ? b.prodejni_cena : null, datum_koupe: b.datum_koupe, datum_prodeje: prodano ? b.datum_prodeje : null,
    moje_castka: moje,
    ostatni_castka: moje ? Math.max(f.celkem, n.celkem) - moje : 0,
    kupce_nasla_firma: b.kupce_nasla_firma,
    vyplata_klientovi: b.vyplata_klientovi ?? null,
    vyplaceno_klientovi: !!b.vyplaceno_klientovi,
  };
}

export const PRAZDNY_PORTAL: PortalData = { investor: null, klient: null, pohyby: [], uvery: [], byty: [], partner: null, odmeny: [], partner_byty: [], privedeni: [] };

/** Z plné databáze (admin, demo, náhled) – stejný výběr jako RPC moje_data(). */
export function portalZDb(db: DB, investorId: string | null, klientId: string | null, partnerId: string | null = null): PortalData {
  const partner = partnerId ? (db.partneri ?? []).find((p) => p.id === partnerId) ?? null : null;
  const investor = investorId ? db.investori.find((i) => i.id === investorId) ?? null : null;
  const klient = klientId ? db.klienti.find((k) => k.id === klientId) ?? null : null;
  const idInv = new Set(investor ? db.alokace.filter((a) => a.investor_id === investor.id).map((a) => a.byt_id) : []);
  const byty = db.byty
    .filter((b) => idInv.has(b.id) || (klient && b.financovani === "klient" && b.klient_id === klient.id))
    .map((b) => naPortal(b, db, investor?.id ?? null));
  return {
    // interní poznámky a štítky admina se do portálu neposílají (stejně jako v RPC moje_data)
    investor: investor ? ({ ...investor, poznamky: null, stitky: [], partner_id: undefined } as Investor) : null,
    klient: klient ? ({ ...klient, poznamky: null, stitky: [], partner_id: undefined } as Klient) : null,
    pohyby: investor ? db.pohyby.filter((p) => p.investor_id === investor.id).map((p) => ({ ...p, poznamka: null })) : [],
    uvery: klient ? (db.uvery ?? []).filter((u) => u.klient_id === klient.id).map((u) => ({ ...u, poznamka: null })) : [],
    byty,
    partner: partner ? { ...partner, poznamky: null, stitky: [] } : null,
    odmeny: partner ? (db.odmeny ?? []).filter((o) => o.partner_id === partner.id).map((o) => ({ ...o, poznamka: null })) : [],
    partner_byty: partner
      ? db.byty.filter((b) => b.partner_id === partner.id).map((b) => ({ id: b.id, nazev: b.nazev, adresa: b.adresa, mesto: b.mesto, faze: b.faze }))
      : [],
    privedeni: partner
      ? [
          ...db.investori.filter((i) => i.partner_id === partner.id).map((i) => ({ jmeno: jmenoInvestora(i), typ: "investor" as const })),
          ...db.klienti.filter((k) => k.partner_id === partner.id).map((k) => ({ jmeno: jmenoKlienta(k), typ: "klient" as const })),
        ]
      : [],
  };
}

/** Mini-databáze pro výpočty z calc.ts (investorStav, klientStav). */
export function portalNaDb(p: PortalData): DB {
  const T = "1970-01-01T00:00:00Z";
  const byty: Byt[] = p.byty.map((b) => ({
    id: b.id, nazev: b.nazev, adresa: b.adresa, mesto: b.mesto, dispozice: b.dispozice, faze: b.faze, faze_od: null,
    financovani: b.financovani, klient_id: b.financovani === "klient" ? p.klient?.id ?? null : null,
    kupce_nasla_firma: b.kupce_nasla_firma, kupni_cena: b.kupni_cena, ostatni_naklady: b.ostatni_naklady, rozpocet_reko: null,
    predpokladana_cena: null, prodejni_cena: b.prodejni_cena, datum_koupe: b.datum_koupe, datum_prodeje: b.datum_prodeje,
    stitky: [], poznamky: null, vyplata_klientovi: b.vyplata_klientovi, vyplaceno_klientovi: b.vyplaceno_klientovi, created_at: T,
  }));
  return {
    partneri: [],
    odmeny: [],
    historie: [],
    ukoly: [],
    nastaveni: [],
    investori: p.investor ? [p.investor] : [],
    klienti: p.klient ? [p.klient] : [],
    pohyby: p.pohyby,
    uvery: p.uvery,
    byty,
    naklady: p.byty.filter((b) => b.reko_celkem > 0).map((b) => ({ id: `r-${b.id}`, byt_id: b.id, popis: "Rekonstrukce", castka: b.reko_celkem, datum: null, dodavatel: null, created_at: T })),
    alokace: p.byty.flatMap((b) => [
      ...(p.investor && b.moje_castka ? [{ id: `m-${b.id}`, byt_id: b.id, investor_id: p.investor.id, castka: b.moje_castka, ucel: "byt" as const, datum: null, created_at: T }] : []),
      ...(b.ostatni_castka ? [{ id: `o-${b.id}`, byt_id: b.id, investor_id: "__ostatni__", castka: b.ostatni_castka, ucel: "byt" as const, datum: null, created_at: T }] : []),
    ]),
  };
}
