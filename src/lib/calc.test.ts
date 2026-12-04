import { describe, expect, it } from "vitest";
import { bytRozdeleni, investorStav, klientskyFlip, klientStav, navrhFinancovani, novinky } from "./calc";
import type { Alokace, Byt, DB, Investor, Klient, Naklad, Pohyb } from "./types";

const T = "2026-01-01T00:00:00Z";
const inv = (id: string, p: Partial<Investor> = {}): Investor => ({
  id, je_firma: false, typ: "fo", titul: null, jmeno: id, prijmeni: "", nazev_firmy: null, ico: null, dic: null,
  rodne_cislo: null, datum_narozeni: null, cislo_op: null, ulice: null, mesto: null, psc: null, email: null,
  telefon: null, cislo_uctu: null, cislo_smlouvy: null, datum_smlouvy: "2026-01-01", ocekavany_vynos: 20,
  delka_mesice: 24, ucel: "oboje", faze: "investovano", stitky: [], poznamky: null, created_at: T, ...p,
});
const byt = (id: string, p: Partial<Byt> = {}): Byt => ({
  id, nazev: id, adresa: null, mesto: null, dispozice: null, faze: "koupeno", faze_od: null, financovani: "investori",
  klient_id: null, kupce_nasla_firma: false, kupni_cena: 1_000_000, ostatni_naklady: 0, rozpocet_reko: null,
  predpokladana_cena: null, prodejni_cena: null, datum_koupe: "2026-01-10", datum_prodeje: null, stitky: [],
  poznamky: null, created_at: T, ...p,
});
const vklad = (investor_id: string, castka: number, datum = "2026-01-01"): Pohyb =>
  ({ id: investor_id + castka + datum, investor_id, datum, typ: "vklad", castka, poznamka: null, created_at: T });
const alok = (byt_id: string, investor_id: string, castka: number, ucel: "byt" | "reko" = "byt"): Alokace =>
  ({ id: byt_id + investor_id + ucel, byt_id, investor_id, castka, ucel, datum: "2026-01-10", created_at: T });
const naklad = (byt_id: string, castka: number): Naklad =>
  ({ id: byt_id + castka, byt_id, popis: "reko", castka, datum: null, dodavatel: null, created_at: T });
const empty = (): DB => ({ partneri: [], odmeny: [], investori: [], pohyby: [], byty: [], naklady: [], alokace: [], klienti: [], uvery: [], historie: [], ukoly: [], nastaveni: [] });

describe("rozdělení zisku", () => {
  it("příklad z praxe: byt 1 mil., investor dal 100 tis., prodáno za 1,5 mil. → 50 tis.", () => {
    const db = empty();
    db.byty = [byt("B", { faze: "prodano", prodejni_cena: 1_500_000, datum_prodeje: "2026-06-01" })];
    db.alokace = [alok("B", "A", 100_000), alok("B", "F", 900_000)];
    const r = bytRozdeleni(db.byty[0], db);
    expect(r.zisk).toBe(500_000);
    expect(r.radky.find((x) => x.investor_id === "A")?.zisk).toBe(50_000);
    expect(r.radky.find((x) => x.investor_id === "F")?.zisk).toBe(450_000);
  });

  it("rekonstrukce snižuje zisk a peníze na reko se počítají do podílu", () => {
    const db = empty();
    db.byty = [byt("B", { faze: "prodano", prodejni_cena: 1_600_000 })];
    db.naklady = [naklad("B", 200_000)];
    db.alokace = [alok("B", "A", 1_000_000), alok("B", "R", 200_000, "reko")];
    const r = bytRozdeleni(db.byty[0], db);
    expect(r.zisk).toBe(400_000);
    expect(r.radky.find((x) => x.investor_id === "R")?.zisk).toBe(66_667); // 200/1200 × 400 tis.
  });
});

describe("stav investora", () => {
  it("zisk se reinvestuje a volné peníze = kapitál − peníze v aktivních bytech", () => {
    const db = empty();
    db.investori = [inv("A")];
    db.pohyby = [vklad("A", 500_000)];
    db.byty = [
      byt("B1", { faze: "prodano", prodejni_cena: 1_500_000 }),
      byt("B2", { faze: "rekonstrukce" }),
    ];
    db.alokace = [alok("B1", "A", 100_000), alok("B1", "F", 900_000), alok("B2", "A", 300_000)];
    const s = investorStav(db.investori[0], db, "2026-12-31");
    expect(s.realizovanyZisk).toBe(50_000);
    expect(s.kapital).toBe(550_000);
    expect(s.alokovano).toBe(300_000);
    expect(s.volne).toBe(250_000);
    expect(s.konec).toBe("2028-01-01");
    expect(s.nevyplacenyZisk).toBe(50_000);
  });
});

describe("úvěrový klient", () => {
  it("poplatek 25 %, nebo 35 % když kupce našla firma; zbytek úvěru", () => {
    const db = empty();
    const k: Klient = { id: "K", jmeno: "Jan", prijmeni: "Novák", rodne_cislo: null, datum_narozeni: null, ulice: null,
      mesto: null, psc: null, email: null, telefon: null, banka: null, vyse_uveru: 2_500_000, datum_schvaleni: null,
      faze: "flipuje", stitky: [], poznamky: null, created_at: T };
    db.klienti = [k];
    const b1 = byt("B1", { financovani: "klient", klient_id: "K", faze: "prodano", prodejni_cena: 1_600_000 });
    const b2 = byt("B2", { financovani: "klient", klient_id: "K", kupni_cena: 1_200_000, kupce_nasla_firma: true, predpokladana_cena: 1_600_000 });
    db.byty = [b1, b2];
    expect(klientskyFlip(b1, db).poplatek).toBe(150_000);
    expect(klientskyFlip(b2, db).poplatek).toBe(140_000);
    const s = klientStav(k, db);
    expect(s.vyuzito).toBe(1_200_000);
    expect(s.zbyva).toBe(1_300_000);
    expect(s.poplatky).toBe(150_000);
  });
});

describe("návrh financování", () => {
  it("respektuje účel peněz, firmu dává nakonec", () => {
    const db = empty();
    db.investori = [inv("JenReko", { ucel: "reko" }), inv("JenByt", { ucel: "byt" }), inv("Firma", { je_firma: true })];
    db.pohyby = [vklad("JenReko", 150_000), vklad("JenByt", 600_000), vklad("Firma", 2_000_000)];
    const n = navrhFinancovani(db, { byt: 1_000_000, reko: 200_000 }, "2026-03-01");
    const get = (id: string, ucel: string) => n.radky.find((r) => r.investor.id === id && r.ucel === ucel)?.castka;
    expect(get("JenReko", "reko")).toBe(150_000);
    expect(get("Firma", "reko")).toBe(50_000);
    expect(get("JenByt", "byt")).toBe(600_000);
    expect(get("Firma", "byt")).toBe(400_000);
    expect(n.chybiByt).toBe(0);
  });
});

describe("novinky", () => {
  it("hlásí konec období a nepokrytý byt", () => {
    const db = empty();
    db.investori = [inv("A", { datum_smlouvy: "2024-02-01" })];
    db.pohyby = [vklad("A", 100_000, "2024-02-01")];
    db.byty = [byt("B")];
    const n = novinky(db, "2026-01-15");
    expect(n.some((x) => x.text.includes("končí za 17 dní"))).toBe(true);
    expect(n.some((x) => x.text.includes("chybí pokrýt"))).toBe(true);
  });
});

describe("doporučení", () => {
  it("navrhne konkrétní investory na byt, kterému chybí peníze", async () => {
    const { doporuceni } = await import("./calc");
    const db = empty();
    db.investori = [inv("Novak", { datum_smlouvy: "2026-01-01" })];
    db.pohyby = [vklad("Novak", 800_000, "2026-01-01")];
    db.byty = [byt("B", { faze: "rezervace", kupni_cena: 600_000 })];
    const d = doporuceni(db, "2026-03-01");
    const f = d.find((x) => x.typ === "financovani")!;
    expect(f.uroven).toBe("akce");
    expect(f.text).toContain("Novak 600");
    expect(d.some((x) => x.typ === "volne")).toBe(true);
  });
});

describe("úvěry klienta", () => {
  it("použitelné jsou jen schválené úvěry, čekající a zamítnuté se jen ukazují", () => {
    const db = empty();
    const k = { id: "K", jmeno: "Jan", prijmeni: "Richtr", rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null,
      email: null, telefon: null, banka: null, vyse_uveru: 999, datum_schvaleni: null, faze: "flipuje" as const, stitky: [], poznamky: null, created_at: T };
    db.klienti = [k];
    const u = (id: string, castka: number, stav: "ceka" | "schvalen" | "zamitnut") => ({ id, klient_id: "K", banka: null, castka, stav, datum: null, poznamka: null, created_at: T });
    db.uvery = [u("1", 1_200_000, "schvalen"), u("2", 2_000_000, "schvalen"), u("3", 500_000, "ceka"), u("4", 800_000, "zamitnut")];
    db.byty = [byt("B", { financovani: "klient", klient_id: "K", kupni_cena: 780_000 })];
    const s = klientStav(k, db);
    expect(s.vyse).toBe(3_200_000);
    expect(s.ceka).toBe(500_000);
    expect(s.zamitnuto).toBe(800_000);
    expect(s.zbyva).toBe(2_420_000);
  });
});

describe("zisk firmy", () => {
  it("řetěz Krupka: firma koupí za 780 tis., prodá klientovi za 1,1 mil., klient prodá dál za 1,5 mil.", async () => {
    const { ziskFirmy } = await import("./calc");
    const db = empty();
    db.byty = [
      byt("A", { kupni_cena: 780_000, ostatni_naklady: 0, faze: "prodano", prodejni_cena: 1_100_000 }),
      byt("B", { financovani: "klient", klient_id: "K", kupni_cena: 1_100_000, ostatni_naklady: 0, faze: "prodej", predpokladana_cena: 1_500_000, kupce_nasla_firma: true }),
    ];
    const z = ziskFirmy(db);
    expect(z.realizovano).toBe(320_000); // marže firmy
    expect(z.ocekavano).toBe(140_000); // 35 % z 400 tis.
  });

  it("když investoři pokryjí jen část, zbytek zisku patří firmě", () => {
    const db = empty();
    db.byty = [byt("B", { kupni_cena: 1_000_000, faze: "prodano", prodejni_cena: 1_500_000 })];
    db.alokace = [alok("B", "A", 600_000)];
    const r = bytRozdeleni(db.byty[0], db);
    expect(r.radky[0].zisk).toBe(300_000);
    expect(r.firmaZisk).toBe(200_000);
  });
});

describe("domluvený kupec", () => {
  it("byt se štítkem „kupec: Sedláček“ se nenabízí jiným klientům", async () => {
    const { nabizetKlientovi } = await import("./calc");
    const b = byt("B", { stitky: ["kupec: Sedláček"] });
    expect(nabizetKlientovi(b, { prijmeni: "Balouš" })).toBe(false);
    expect(nabizetKlientovi(b, { prijmeni: "Sedláček" })).toBe(true);
  });
});

describe("obchody s klienty", () => {
  const kl = (id: string, prijmeni: string): Klient => ({ id, jmeno: "X", prijmeni, rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null,
    email: null, telefon: null, banka: null, vyse_uveru: null, datum_schvaleni: null, faze: "uver_schvalen", stitky: [], poznamky: null, created_at: T });
  const uv = (klient_id: string, castka: number) => ({ id: klient_id + castka, klient_id, banka: null, castka, stav: "schvalen" as const, datum: null, poznamka: null, created_at: T });

  it("při prodeji klient dostane zadanou část, zbytek je zisk firmy (Richtr 200 / firma 200)", async () => {
    const { ziskFirmy, kapitalFirmy } = await import("./calc");
    const db = empty();
    db.byty = [
      byt("A", { kupni_cena: 780_000, ostatni_naklady: 0, faze: "prodano", prodejni_cena: 1_100_000 }),
      byt("B", { financovani: "klient", klient_id: "R", kupni_cena: 1_100_000, ostatni_naklady: 0, faze: "prodano", prodejni_cena: 1_500_000, vyplata_klientovi: 200_000 }),
    ];
    const z = ziskFirmy(db);
    expect(z.realizovano).toBe(520_000);
    expect(kapitalFirmy(db).kVyplaceni).toBe(200_000);
  });

  it("navrhne cenu +35 % (max odhad) a kupce s nejmenším dostatečným úvěrem, volné klienty dřív", async () => {
    const { navrhProdeje, planNovehoBytu } = await import("./calc");
    const db = empty();
    db.klienti = [kl("BAL", "Balouš"), kl("BED", "Bednář"), kl("SED", "Sedláček")];
    db.uvery = [uv("BAL", 2_500_000), uv("BED", 1_500_000), uv("SED", 3_000_000)];
    db.byty = [byt("S", { financovani: "klient", klient_id: "SED", kupni_cena: 1_500_000, ostatni_naklady: 0, faze: "koupeno", odhad: 1_950_000 })];
    const n = navrhProdeje(db, db.byty[0]);
    expect(n.cena).toBe(1_950_000); // 1,5 mil. × 1,35 = 2,025 mil. → strop odhad
    expect(n.omezenoOdhadem).toBe(true);
    expect(n.kandidati.map((k) => k.klient.prijmeni)).toEqual(["Balouš"]);
    const p = planNovehoBytu(db, 800_000);
    expect(p.cena).toBe(1_080_000);
    expect(p.kandidati[0].klient.prijmeni).toBe("Bednář"); // nejmenší úvěr, který stačí, a nemá byt
  });
});

describe("odhad a rezerva (Valo)", () => {
  it("Krupka: bez reko platí odhad 1,3 mil., s reko 1,5 mil.; po 1,5 mil. je rezerva vyčerpaná", async () => {
    const { navrhProdeje, odhadBytu } = await import("./calc");
    const db = empty();
    const richtr = byt("R", { financovani: "klient", klient_id: "RI", kupni_cena: 1_100_000, ostatni_naklady: 0, faze: "koupeno", odhad: 1_300_000, odhad_po_reko: 1_500_000 });
    db.byty = [richtr];
    expect(odhadBytu(richtr, db).rezerva).toBe(200_000);
    expect(navrhProdeje(db, richtr).cena).toBe(1_300_000); // 1,1 × 1,35 = 1,49 → strop odhad 1,3
    db.byty[0] = { ...richtr, faze: "rekonstrukce" };
    expect(navrhProdeje(db, db.byty[0]).cena).toBe(1_490_000); // reko běží → strop 1,5 mil.
    const sed = byt("S", { financovani: "klient", klient_id: "SE", kupni_cena: 1_500_000, ostatni_naklady: 0, faze: "koupeno", odhad: 1_500_000 });
    db.byty = [sed];
    expect(navrhProdeje(db, sed).bezRezervy).toBe(true);
  });
});

describe("jeden fyzický byt", () => {
  it("řetěz firma → Richtr → Sedláček je na nástěnce jednou a má historii", async () => {
    const { aktualniByty, retezBytu, udalostiBytu } = await import("./calc");
    const db = empty();
    db.klienti = [
      { id: "R", jmeno: "Jan", prijmeni: "Richtr", rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null, email: null, telefon: null, banka: null, vyse_uveru: null, datum_schvaleni: null, faze: "flipuje", stitky: [], poznamky: null, created_at: T },
      { id: "S", jmeno: "Martin", prijmeni: "Sedláček", rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: null, psc: null, email: null, telefon: null, banka: null, vyse_uveru: null, datum_schvaleni: null, faze: "flipuje", stitky: [], poznamky: null, created_at: T },
    ];
    db.byty = [
      byt("F", { financovani: "investori", kupni_cena: 780_000, ostatni_naklady: 0, faze: "prodano", prodejni_cena: 1_100_000, datum_koupe: "2026-11-01" }),
      byt("RB", { financovani: "klient", klient_id: "R", kupni_cena: 1_100_000, ostatni_naklady: 0, faze: "prodano", prodejni_cena: 1_500_000, vyplata_klientovi: 200_000, predchozi_id: "F", datum_koupe: "2026-11-10", datum_prodeje: "2026-12-03" }),
      byt("SB", { financovani: "klient", klient_id: "S", kupni_cena: 1_500_000, predchozi_id: "RB", datum_koupe: "2026-12-03" }),
    ];
    expect(aktualniByty(db).map((b) => b.id)).toEqual(["SB"]);
    expect(retezBytu(db, db.byty[0]).map((b) => b.id)).toEqual(["F", "RB", "SB"]);
    const u = udalostiBytu(db, db.byty[2]);
    expect(u.map((x) => x.typ)).toEqual(["koupe", "prodej", "prodej"]);
    expect(u[2].detail?.replace(/\s/g, " ")).toContain("Jan Richtr 200 000 Kč, firma 200 000 Kč");
  });
});
