import { describe, expect, it } from "vitest";
import { naEmail, navrhJmena, platneJmeno } from "./ucet";
import { portalNaDb, portalZDb } from "./portal";
import { investorStav, klientStav } from "./calc";
import type { Alokace, Byt, DB, Investor, Klient } from "./types";

const T = "2026-01-01T00:00:00Z";
const inv = (id: string): Investor => ({
  id, je_firma: false, typ: "fo", titul: null, jmeno: id, prijmeni: "", nazev_firmy: null, ico: null, dic: null, rodne_cislo: "800101/1234",
  datum_narozeni: null, cislo_op: null, ulice: null, mesto: null, psc: null, email: null, telefon: null, cislo_uctu: null, cislo_smlouvy: null,
  datum_smlouvy: "2026-01-01", ocekavany_vynos: 20, delka_mesice: 24, ucel: "oboje", faze: "investovano", stitky: ["VIP"], poznamky: "interní", created_at: T,
});
const kl = (id: string): Klient => ({ id, jmeno: "K", prijmeni: id, rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null,
  email: null, telefon: null, banka: null, vyse_uveru: null, datum_schvaleni: null, faze: "flipuje", stitky: [], poznamky: null, created_at: T });
const byt = (id: string, p: Partial<Byt> = {}): Byt => ({
  id, nazev: id, adresa: null, mesto: null, dispozice: null, faze: "koupeno", faze_od: null, financovani: "investori", klient_id: null,
  kupce_nasla_firma: false, kupni_cena: 1_000_000, ostatni_naklady: 0, rozpocet_reko: 300_000, predpokladana_cena: 1_600_000, prodejni_cena: null,
  datum_koupe: null, datum_prodeje: null, stitky: ["kupec: X"], poznamky: "tajné", odhad: 1_700_000, odhad_po_reko: 1_900_000, created_at: T, ...p,
});
const alok = (byt_id: string, investor_id: string, castka: number): Alokace => ({ id: byt_id + investor_id, byt_id, investor_id, castka, ucel: "byt", datum: null, created_at: T });
const db0 = (): DB => ({ partneri: [], odmeny: [], historie: [], ukoly: [], nastaveni: [], investori: [], pohyby: [], byty: [], naklady: [], alokace: [], klienti: [], uvery: [] });

describe("uživatelské jméno", () => {
  it("jméno se mění na e-mail, e-mail zůstává", () => {
    expect(naEmail(" Novak ")).toBe("novak@stado.local");
    expect(naEmail("a@b.cz")).toBe("a@b.cz");
  });
  it("platné jméno", () => {
    expect(platneJmeno("jo")).toBe(false);
    expect(platneJmeno("jan.novak")).toBe(true);
    expect(platneJmeno("Jan Novák")).toBe(false);
  });
});

describe("portálová data", () => {
  const plna = () => {
    const db = db0();
    db.investori = [inv("A"), inv("B")];
    db.byty = [
      byt("AKT", { kupni_cena: 1_000_000 }),
      byt("PROD", { kupni_cena: 1_000_000, faze: "prodano", prodejni_cena: 1_500_000 }),
    ];
    db.naklady = [{ id: "n", byt_id: "PROD", popis: "koupelna", castka: 100_000, datum: null, dodavatel: "Instal", created_at: T }];
    db.alokace = [alok("AKT", "A", 600_000), alok("PROD", "A", 500_000), alok("PROD", "B", 300_000)];
    return db;
  };

  it("investor: jeho částka + souhrn ostatních (včetně firmy), bez odhadů a interních polí", () => {
    const p = portalZDb(plna(), "A", null);
    const akt = p.byty.find((b) => b.id === "AKT")!;
    expect(akt.moje_castka).toBe(600_000);
    expect(akt.ostatni_castka).toBe(400_000);
    for (const k of ["predpokladana_cena", "odhad", "odhad_po_reko", "poznamky", "stitky", "rozpocet_reko"]) expect(Object.keys(akt)).not.toContain(k);
    expect(akt.prodejni_cena).toBeNull();
    expect(p.byty.find((b) => b.id === "PROD")!.reko_celkem).toBe(100_000);
    expect(p.investor?.poznamky).toBeNull();
    expect(p.investor?.stitky).toEqual([]);
  });

  it("skutečný zisk z portálových dat = zisk z plné databáze; žádný očekávaný zisk", () => {
    const db = plna();
    const p = portalZDb(db, "A", null);
    const zPortalu = investorStav(p.investor!, portalNaDb(p));
    const zPlne = investorStav(db.investori[0], db);
    expect(zPortalu.realizovanyZisk).toBe(zPlne.realizovanyZisk);
    expect(zPortalu.alokovano).toBe(zPlne.alokovano);
    expect(zPortalu.ocekavanyZisk).toBe(0);
  });

  it("člověk je investor i klient: obě části a byty z obou", () => {
    const db = plna();
    db.klienti = [kl("K1")];
    db.byty.push(byt("KB", { financovani: "klient", klient_id: "K1", kupni_cena: 1_100_000, faze: "prodano", prodejni_cena: 1_500_000, vyplata_klientovi: 200_000 }));
    const p = portalZDb(db, "A", "K1");
    expect(p.investor?.id).toBe("A");
    expect(p.klient?.id).toBe("K1");
    expect(p.byty.map((b) => b.id).sort()).toEqual(["AKT", "KB", "PROD"]);
    expect(klientStav(p.klient!, portalNaDb(p)).ziskKlienta).toBe(200_000);
  });
});

describe("návrh uživatelského jména", () => {
  it("bez diakritiky, malá písmena, tečka mezi jménem a příjmením", () => expect(navrhJmena("Žofie", "Šťastná")).toBe("zofie.stastna"));
  it("jen příjmení", () => expect(navrhJmena("", "Kovář")).toBe("kovar"));
  it("vždy platné jméno", () => expect(platneJmeno(navrhJmena("Al", "Ó"))).toBe(true));
});

describe("portál neposílá interní poznámky k penězům a úvěrům", () => {
  it("poznámka u pohybu i úvěru je prázdná", () => {
    const db = db0();
    db.investori = [inv("I")];
    db.klienti = [{ ...(db.klienti[0] ?? {}), id: "K", jmeno: "K", prijmeni: "", rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null, email: null, telefon: null, banka: null, vyse_uveru: null, datum_schvaleni: null, faze: "novy", stitky: [], poznamky: null, created_at: T } as Klient];
    db.pohyby = [{ id: "p", investor_id: "I", datum: "2026-01-01", typ: "vklad", castka: 100, poznamka: "pozdní platba, nespolehlivý", created_at: T }];
    db.uvery = [{ id: "u", klient_id: "K", banka: "KB", castka: 1, stav: "ceka", datum: null, poznamka: "interní", created_at: T }];
    const p = portalZDb(db, "I", "K");
    expect(JSON.stringify(p)).not.toContain("nespolehlivý");
    expect(JSON.stringify(p)).not.toContain("interní");
    expect(p.pohyby[0].castka).toBe(100);
  });
});

describe("rezervovaná jména", () => {
  it("admin nejde použít pro člena", () => expect(platneJmeno("Admin")).toBe(false));
});
