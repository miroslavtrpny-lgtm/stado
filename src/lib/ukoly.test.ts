import { describe, expect, it } from "vitest";
import { bodyZaUkol, filtrUkolu, skore, souhrnUkolu, statistikaUkolu, vcas, ziskProFirmu } from "./ukoly";
import { denPraha, ziskFirmy } from "./calc";
import type { Alokace, Byt, DB, Ukol } from "./types";

const T = "2026-12-01T00:00:00Z";
const ukol = (p: Partial<Ukol> = {}): Ukol => ({
  id: Math.random().toString(36), nazev: "Úkol", popis: null, investor_id: "I", klient_id: null, termin: "2026-12-10", body: 10,
  stav: "otevreno", odevzdano_at: null, poznamka_resitele: null, potvrzeno_at: null, ziskane_body: null, poznamka_admina: null, created_at: T, ...p,
});
const byt = (id: string, p: Partial<Byt> = {}): Byt => ({
  id, nazev: id, adresa: null, mesto: null, dispozice: null, faze: "koupeno", faze_od: null, financovani: "investori", klient_id: null,
  kupce_nasla_firma: false, kupni_cena: 1_000_000, ostatni_naklady: 0, rozpocet_reko: null, predpokladana_cena: null, prodejni_cena: null,
  datum_koupe: null, datum_prodeje: null, stitky: [], poznamky: null, created_at: T, ...p,
});
const alok = (byt_id: string, investor_id: string, castka: number): Alokace =>
  ({ id: byt_id + investor_id, byt_id, investor_id, castka, ucel: "byt", datum: null, created_at: T });
const prazdna = (): DB => ({ partneri: [], odmeny: [], historie: [], ukoly: [], nastaveni: [], investori: [], pohyby: [], byty: [], naklady: [], alokace: [], klienti: [], uvery: [] });

describe("body za úkol", () => {
  it("+1 bod za každý den náskoku", () => expect(bodyZaUkol({ body: 10, termin: "2026-12-10", odevzdano_at: "2026-12-07T09:00:00Z" })).toBe(13));
  it("bonus nejvýš +50 %", () => expect(bodyZaUkol({ body: 10, termin: "2026-12-10", odevzdano_at: "2026-11-30T09:00:00Z" })).toBe(15));
  it("v den termínu plné body", () => expect(bodyZaUkol({ body: 10, termin: "2026-12-10", odevzdano_at: "2026-12-10T22:00:00Z" })).toBe(10));
  it("3 dny po termínu −30 %", () => expect(bodyZaUkol({ body: 10, termin: "2026-12-10", odevzdano_at: "2026-12-13T08:00:00Z" })).toBe(7));
  it("hodně pozdě nikdy záporné", () => expect(bodyZaUkol({ body: 10, termin: "2026-12-10", odevzdano_at: "2026-12-22T08:00:00Z" })).toBe(0));
  it("bez termínu plné body a včas", () => {
    expect(bodyZaUkol({ body: 10, termin: null, odevzdano_at: "2026-12-22T08:00:00Z" })).toBe(10);
    expect(vcas({ termin: null, odevzdano_at: "2026-12-22T08:00:00Z" })).toBe(true);
  });
});

describe("statistika úkolů", () => {
  it("spolehlivost = včas ÷ (potvrzené + otevřené po termínu), body jen ze splněných", () => {
    const u = [
      ukol({ stav: "splneno", odevzdano_at: "2026-12-09T10:00:00Z", ziskane_body: 11 }),
      ukol({ stav: "splneno", odevzdano_at: "2026-12-10T10:00:00Z", ziskane_body: 10 }),
      ukol({ stav: "splneno", odevzdano_at: "2026-12-12T10:00:00Z", ziskane_body: 8 }),
      ukol({ stav: "otevreno", termin: "2026-12-05" }),
      ukol({ stav: "otevreno", termin: null }),
      ukol({ stav: "odevzdano", odevzdano_at: "2026-12-08T10:00:00Z", investor_id: "JINY" }),
    ];
    const s = statistikaUkolu(u, { typ: "investor", id: "I" }, "2026-12-15");
    expect(s.body).toBe(29);
    expect(s.splneno).toBe(3);
    expect(s.vcas).toBe(2);
    expect(s.poTerminu).toBe(1);
    expect(s.spolehlivost).toBe(0.5);
  });
  it("bez úkolů spolehlivost null", () => expect(statistikaUkolu([], { typ: "klient", id: "K" }, "2026-12-15").spolehlivost).toBeNull());
});

describe("zisk pro firmu po lidech", () => {
  it("řetěz: marže → kupující klient, podíl z prodeje → prodávající klient; investorský byt mimo klienty → investoři", () => {
    const db = prazdna();
    db.byty = [
      byt("F", { kupni_cena: 780_000, faze: "prodano", prodejni_cena: 1_100_000 }),
      byt("A", { financovani: "klient", klient_id: "KA", kupni_cena: 1_100_000, faze: "prodano", prodejni_cena: 1_500_000, vyplata_klientovi: 200_000, predchozi_id: "F" }),
      byt("B", { financovani: "klient", klient_id: "KB", kupni_cena: 1_500_000, predchozi_id: "A" }),
      byt("INV", { kupni_cena: 1_000_000, faze: "prodano", prodejni_cena: 1_500_000 }),
    ];
    db.alokace = [alok("INV", "X", 600_000), alok("INV", "Y", 200_000)];
    const z = ziskProFirmu(db);
    expect(z.get("klient:KA")).toBe(520_000);
    expect(z.get("klient:KB") ?? 0).toBe(0);
    expect(z.get("investor:X")).toBe(75_000);
    expect(z.get("investor:Y")).toBe(25_000);
    const soucet = [...z.values()].reduce((a, b) => a + b, 0);
    expect(soucet).toBe(ziskFirmy(db).realizovano);
  });
});

describe("skóre", () => {
  it("body + zisk ÷ Kč za bod", () => expect(skore(12, 520_000, 10_000)).toBe(64));
});

describe("filtr úkolů", () => {
  const D = "2026-12-10";
  const u = [
    ukol({ id: "a", stav: "odevzdano" }),
    ukol({ id: "b", stav: "otevreno", termin: "2026-12-05" }),
    ukol({ id: "c", stav: "vraceno", termin: "2026-12-20" }),
    ukol({ id: "d", stav: "splneno" }),
    ukol({ id: "e", stav: "otevreno", termin: null }),
  ];
  const ids = (f: Parameters<typeof filtrUkolu>[1]) => filtrUkolu(u, f, D).map((x) => x.id).sort().join("");
  it("čeká na potvrzení = odevzdané", () => expect(ids("ceka")).toBe("a"));
  it("otevřené = otevřené i vrácené", () => expect(ids("otevrene")).toBe("bce"));
  it("po termínu = otevřené s termínem před dneškem", () => expect(ids("poTerminu")).toBe("b"));
  it("hotové = splněné", () => expect(ids("hotove")).toBe("d"));
  it("vše", () => expect(ids("vse")).toBe("abcde"));
});

describe("souhrn úkolů přes obě vazby", () => {
  it("sečte body a spolehlivost investora i klienta jednoho člověka", () => {
    const u = [
      ukol({ investor_id: "I", stav: "splneno", odevzdano_at: "2026-12-09T10:00:00Z", ziskane_body: 11 }),
      ukol({ investor_id: null, klient_id: "K", stav: "splneno", odevzdano_at: "2026-12-12T10:00:00Z", ziskane_body: 8 }),
      ukol({ investor_id: null, klient_id: "K", stav: "otevreno", termin: "2026-12-05" }),
      ukol({ investor_id: "JINY", stav: "splneno", ziskane_body: 99 }),
    ];
    const s = souhrnUkolu(u, [{ typ: "investor", id: "I" }, { typ: "klient", id: "K" }], "2026-12-20");
    expect(s.body).toBe(19);
    expect(s.otevreno).toBe(1);
    expect(s.poTerminu).toBe(1);
    expect(s.spolehlivost).toBeCloseTo(1 / 3);
  });
  it("bez úkolů spolehlivost null", () => expect(souhrnUkolu([], [{ typ: "investor", id: "I" }], "2026-12-20").spolehlivost).toBeNull());
});

describe("pokuta po termínu bez chyb zaokrouhlení", () => {
  it("25 b., 7 dní po termínu → 8 (ne 7)", () => expect(bodyZaUkol({ body: 25, termin: "2026-12-10", odevzdano_at: "2026-12-17T08:00:00Z" })).toBe(8));
  it("5 b., 9 dní po termínu → 1 (ne 0)", () => expect(bodyZaUkol({ body: 5, termin: "2026-12-10", odevzdano_at: "2026-12-19T08:00:00Z" })).toBe(1));
});

describe("termín podle pražského času", () => {
  it("odevzdáno 0:30 v Praze den po termínu = pozdě", () => {
    const u = { body: 10, termin: "2026-12-10", odevzdano_at: "2026-12-10T23:30:00Z" }; // 11. 12. 0:30 SEČ
    expect(vcas(u)).toBe(false);
    expect(bodyZaUkol(u)).toBe(9);
  });
  it("odevzdáno 23:30 v Praze v den termínu = včas", () => {
    const u = { body: 10, termin: "2026-12-10", odevzdano_at: "2026-12-10T22:30:00Z" };
    expect(vcas(u)).toBe(true);
    expect(bodyZaUkol(u)).toBe(10);
  });
  it("letní čas", () => expect(denPraha("2026-07-01T22:30:00Z")).toBe("2026-07-02"));
});
