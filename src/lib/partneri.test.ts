import { describe, expect, it } from "vitest";
import { castkaOdmeny, jmenoPartnera, partnerStav } from "./partneri";
import { patriOsobe } from "./ukoly";
import { portalZDb } from "./portal";
import type { Byt, DB, Investor, Klient, Odmena, Partner, Ukol } from "./types";

const T = "2026-01-01T00:00:00Z";
const db0 = (): DB => ({ partneri: [], odmeny: [], historie: [], ukoly: [], nastaveni: [], investori: [], pohyby: [], byty: [], naklady: [], alokace: [], klienti: [], uvery: [] });
const partner = (id: string, p: Partial<Partner> = {}): Partner => ({
  id, jmeno: "Radim", prijmeni: "Zelený", nazev_firmy: "Zelený Reality s.r.o.", ico: "11122233", email: null, telefon: null,
  stitky: ["VIP"], poznamky: "interní", created_at: T, ...p,
});
const odmena = (id: string, p: Partial<Odmena> = {}): Odmena => ({
  id, partner_id: "p1", popis: "Byt Most", byt_id: null, investor_id: null, klient_id: null, zaklad: null, procento: null,
  castka: 20_000, datum: "2026-02-01", vyplaceno: false, datum_vyplaty: null, poznamka: "tajné", created_at: T, ...p,
});
const byt = (id: string, p: Partial<Byt> = {}): Byt => ({
  id, nazev: id, adresa: "Ulice 1", mesto: "Most", dispozice: "2+1", faze: "koupeno", faze_od: null, financovani: "investori", klient_id: null,
  kupce_nasla_firma: false, kupni_cena: 900_000, ostatni_naklady: 0, rozpocet_reko: null, predpokladana_cena: 1_400_000, prodejni_cena: null,
  datum_koupe: null, datum_prodeje: null, stitky: [], poznamky: "tajné", created_at: T, ...p,
});
const inv = (id: string, p: Partial<Investor> = {}): Investor => ({
  id, je_firma: false, typ: "fo", titul: null, jmeno: "Iva", prijmeni: "Malá", nazev_firmy: null, ico: null, dic: null, rodne_cislo: null,
  datum_narozeni: null, cislo_op: null, ulice: null, mesto: null, psc: null, email: null, telefon: null, cislo_uctu: null, cislo_smlouvy: null,
  datum_smlouvy: null, ocekavany_vynos: 20, delka_mesice: 24, ucel: "oboje", faze: "investovano", stitky: [], poznamky: null, created_at: T, ...p,
});
const kl = (id: string, p: Partial<Klient> = {}): Klient => ({
  id, jmeno: "Ota", prijmeni: "Veselý", rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null, email: null, telefon: null,
  banka: null, vyse_uveru: null, datum_schvaleni: null, faze: "novy", stitky: [], poznamky: null, created_at: T, ...p,
});
const ukol = (id: string, p: Partial<Ukol>): Ukol => ({
  id, nazev: id, popis: null, investor_id: null, klient_id: null, partner_id: null, termin: null, body: 10, stav: "splneno",
  odevzdano_at: null, poznamka_resitele: null, potvrzeno_at: null, ziskane_body: 10, poznamka_admina: null, created_at: T, ...p,
});

describe("odměna partnera", () => {
  it("pevná částka zůstane", () => {
    expect(castkaOdmeny({ castka: 25_000, zaklad: null, procento: null })).toBe(25_000);
  });
  it("procento ze základu se dopočítá a zaokrouhlí na koruny", () => {
    expect(castkaOdmeny({ castka: 0, zaklad: 333_333, procento: 10 })).toBe(33_333);
    expect(castkaOdmeny({ castka: 0, zaklad: 300_000, procento: 2.5 })).toBe(7_500);
  });
  it("chybí-li základ nebo procento, platí zadaná částka", () => {
    expect(castkaOdmeny({ castka: 5_000, zaklad: null, procento: 10 })).toBe(5_000);
    expect(castkaOdmeny({ castka: null, zaklad: 100_000, procento: null })).toBe(0);
  });
});

describe("jméno partnera", () => {
  it("jméno a příjmení, jinak firma", () => {
    expect(jmenoPartnera(partner("p1"))).toBe("Radim Zelený");
    expect(jmenoPartnera(partner("p1", { jmeno: "", prijmeni: "" }))).toBe("Zelený Reality s.r.o.");
    expect(jmenoPartnera(partner("p1", { jmeno: "", prijmeni: "", nazev_firmy: null }))).toBe("Bez jména");
  });
  it("chybějící příjmení (null z formuláře) nevadí", () => {
    expect(jmenoPartnera(partner("p1", { prijmeni: null as unknown as string }))).toBe("Radim");
  });
});

describe("stav partnera", () => {
  it("byty na jeho firmu, přivedení lidé a odměny: celkem / vyplaceno / dlužíme", () => {
    const db = db0();
    db.partneri = [partner("p1"), partner("p2")];
    db.byty = [byt("b1", { partner_id: "p1" }), byt("b2", { partner_id: "p2" }), byt("b3")];
    db.investori = [inv("i1", { partner_id: "p1" }), inv("i2")];
    db.klienti = [kl("k1", { partner_id: "p1" })];
    db.odmeny = [
      odmena("o1", { castka: 20_000, vyplaceno: true }),
      odmena("o2", { castka: 15_000 }),
      odmena("o3", { partner_id: "p2", castka: 99_000 }),
    ];
    const s = partnerStav(db.partneri[0], db);
    expect(s.byty.map((b) => b.id)).toEqual(["b1"]);
    expect(s.investori.map((i) => i.id)).toEqual(["i1"]);
    expect(s.klienti.map((k) => k.id)).toEqual(["k1"]);
    expect(s.odmeny.map((o) => o.id)).toEqual(["o1", "o2"]);
    expect(s.celkem).toBe(35_000);
    expect(s.vyplaceno).toBe(20_000);
    expect(s.dluzime).toBe(15_000);
  });
});

describe("úkoly partnera", () => {
  it("úkol patří partnerovi podle partner_id", () => {
    const u = ukol("u1", { partner_id: "p1" });
    expect(patriOsobe(u, { typ: "partner", id: "p1" })).toBe(true);
    expect(patriOsobe(u, { typ: "partner", id: "p2" })).toBe(false);
    expect(patriOsobe(u, { typ: "klient", id: "p1" })).toBe(false);
  });
});

describe("portál partnera", () => {
  it("vidí svoje odměny, byty na svou firmu a přivedené lidi – bez poznámek a štítků", () => {
    const db = db0();
    db.partneri = [partner("p1")];
    db.byty = [byt("b1", { partner_id: "p1", kupni_cena: 900_000 }), byt("b2")];
    db.investori = [inv("i1", { partner_id: "p1" })];
    db.klienti = [kl("k1", { partner_id: "p1" }), kl("k2")];
    db.odmeny = [odmena("o1"), odmena("o2", { partner_id: "p2" })];
    const p = portalZDb(db, null, null, "p1");
    expect(p.partner?.poznamky).toBeNull();
    expect(p.partner?.stitky).toEqual([]);
    expect(p.odmeny.map((o) => o.id)).toEqual(["o1"]);
    expect(p.odmeny[0].poznamka).toBeNull();
    expect(p.partner_byty).toEqual([{ id: "b1", nazev: "b1", adresa: "Ulice 1", mesto: "Most", faze: "koupeno" }]);
    expect(p.privedeni).toEqual([{ jmeno: "Iva Malá", typ: "investor" }, { jmeno: "Ota Veselý", typ: "klient" }]);
    // partner bez investorské / klientské vazby nevidí žádné cizí peníze
    expect(p.byty).toEqual([]);
    expect(p.pohyby).toEqual([]);
  });
  it("bez partnera jsou partnerské části prázdné", () => {
    const p = portalZDb(db0(), null, null);
    expect(p.partner).toBeNull();
    expect(p.odmeny).toEqual([]);
    expect(p.partner_byty).toEqual([]);
    expect(p.privedeni).toEqual([]);
  });
});
