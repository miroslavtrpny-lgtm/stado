import { describe, expect, it } from "vitest";
import { fazePoZmeneUveru, uveryPoZmeneFaze } from "./klientUver";
import type { KlientFaze, Uver, UverStav } from "./types";

const u = (id: string, stav: UverStav): Uver => ({ id, klient_id: "k1", banka: null, castka: 1_000_000, stav, datum: null, poznamka: null, created_at: "" });

describe("fáze klienta podle stavu úvěru", () => {
  it("schválený úvěr posune klienta na Úvěr schválen", () => {
    expect(fazePoZmeneUveru("vyrizuje_uver", [u("a", "schvalen")])).toBe("uver_schvalen");
    expect(fazePoZmeneUveru("novy", [u("a", "schvalen")])).toBe("uver_schvalen");
  });
  it("úvěr zpět na Čeká se vrátí klienta na Vyřizuje se úvěr", () => {
    expect(fazePoZmeneUveru("uver_schvalen", [u("a", "ceka")])).toBe("vyrizuje_uver");
    expect(fazePoZmeneUveru("novy", [u("a", "ceka")])).toBe("vyrizuje_uver");
  });
  it("bez schváleného úvěru nezůstane klient na Úvěr schválen", () => {
    expect(fazePoZmeneUveru("uver_schvalen", [u("a", "zamitnut")])).toBe("vyrizuje_uver");
  });
  it("nic nemění, když fáze už sedí", () => {
    expect(fazePoZmeneUveru("uver_schvalen", [u("a", "schvalen"), u("b", "ceka")])).toBeNull();
    expect(fazePoZmeneUveru("vyrizuje_uver", [u("a", "ceka")])).toBeNull();
    expect(fazePoZmeneUveru("novy", [])).toBeNull();
  });
  it("pozdější fáze (hledá byt, flipuje, hotovo) nechá být", () => {
    for (const f of ["hleda_byt", "flipuje", "hotovo"] as KlientFaze[]) {
      expect(fazePoZmeneUveru(f, [u("a", "ceka")])).toBeNull();
      expect(fazePoZmeneUveru(f, [u("a", "schvalen")])).toBeNull();
    }
  });
});

describe("stav úvěrů podle fáze klienta", () => {
  it("Úvěr schválen přepne čekající úvěry na Schválen", () => {
    expect(uveryPoZmeneFaze("uver_schvalen", [u("a", "ceka"), u("b", "zamitnut")])).toEqual([{ id: "a", stav: "schvalen" }]);
  });
  it("Úvěr schválen nic nemění, když už je nějaký úvěr schválený", () => {
    expect(uveryPoZmeneFaze("uver_schvalen", [u("a", "schvalen"), u("b", "ceka")])).toEqual([]);
  });
  it("Vyřizuje se úvěr vrátí schválené úvěry na Čeká se", () => {
    expect(uveryPoZmeneFaze("vyrizuje_uver", [u("a", "schvalen"), u("b", "zamitnut")])).toEqual([{ id: "a", stav: "ceka" }]);
  });
  it("ostatní fáze úvěry nemění", () => {
    for (const f of ["novy", "hleda_byt", "flipuje", "hotovo"] as KlientFaze[])
      expect(uveryPoZmeneFaze(f, [u("a", "ceka"), u("b", "schvalen")])).toEqual([]);
  });
});
