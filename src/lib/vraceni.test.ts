import { describe, expect, it } from "vitest";
import { lzeVratit, prodeje, vratitProdej } from "./vraceni";
import type { Byt, DB } from "./types";

const byt = (id: string, p: Partial<Byt> = {}): Byt => ({
  id, nazev: id, adresa: null, mesto: null, dispozice: null, faze: "koupeno", faze_od: null, financovani: "klient", klient_id: null,
  kupce_nasla_firma: false, kupni_cena: 1_000_000, ostatni_naklady: 0, rozpocet_reko: null, predpokladana_cena: null, prodejni_cena: null,
  datum_koupe: null, datum_prodeje: null, stitky: [], poznamky: null, created_at: "2026-12-03T10:00:00Z", ...p,
});

describe("krok zpět", () => {
  it("najde poslední prodej podle bytu kupujícího a nedovolí vrátit starší, dokud jde řetěz dál", () => {
    const db: DB = { partneri: [], odmeny: [], historie: [], ukoly: [], nastaveni: [], investori: [], pohyby: [], naklady: [], alokace: [], klienti: [], uvery: [], byty: [
      byt("FIRMA", { financovani: "investori", faze: "prodano", prodejni_cena: 1_100_000 }),
      byt("RICHTR", { klient_id: "R", kupni_cena: 1_100_000, faze: "prodano", prodejni_cena: 1_500_000, predchozi_id: "FIRMA", created_at: "2026-12-03T11:00:00Z" }),
      byt("SED", { klient_id: "S", kupni_cena: 1_500_000, predchozi_id: "RICHTR", created_at: "2026-12-03T12:00:00Z" }),
    ] };
    const p = prodeje(db);
    expect(p.map((x) => x.novyBytId)).toEqual(["SED", "RICHTR"]);
    expect(lzeVratit(db, p[0])).toBeNull();
    expect(lzeVratit(db, p[1])).toMatch(/nejdřív/);
  });

  it("vrácení obnoví prodávající byt a smaže byt kupujícího", async () => {
    const db: DB = { partneri: [], odmeny: [], historie: [], ukoly: [], nastaveni: [], investori: [], pohyby: [], naklady: [], alokace: [], klienti: [], uvery: [], byty: [
      byt("R", { klient_id: "R", faze: "prodano", prodejni_cena: 1_500_000, vyplata_klientovi: 200_000, stitky: ["prodáno: Sedláček"] }),
      byt("S", { klient_id: "S", kupni_cena: 1_500_000, predchozi_id: "R" }),
    ] };
    const zmeny: Record<string, unknown>[] = [];
    const smazano: string[] = [];
    await vratitProdej(db, prodeje(db)[0], {
      upravit: async (_t, _id, patch) => { zmeny.push(patch); return true; },
      smazat: async (_t, id) => { smazano.push(id); return true; },
    });
    expect(zmeny[0]).toMatchObject({ faze: "koupeno", prodejni_cena: null, vyplata_klientovi: null, stitky: [] });
    expect(smazano).toEqual(["S"]);
  });
});
