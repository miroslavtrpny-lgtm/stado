import { describe, expect, it } from "vitest";
import { MENU, aktivniSkupina, prepinacPro } from "./menu";

describe("menu", () => {
  it("má jen 5 sekcí", () => {
    expect(MENU.map((s) => s.label)).toEqual(["Přehled", "Klienti", "Byty", "Úkoly", "Dostihy"]);
  });
  it("Klienti = investoři, úvěry, partneři", () => {
    expect(MENU[1].karty.map((k) => [k.label, k.to])).toEqual([["Investoři", "/investori"], ["Úvěry", "/klienti"], ["Partneři", "/partneri"]]);
  });
  it("Byty = seznam, obchody, nástěnka", () => {
    expect(MENU[2].karty.map((k) => k.to)).toEqual(["/byty", "/obchody", "/nastenka"]);
  });
  it("svítí sekce podle adresy, i na detailu", () => {
    expect(aktivniSkupina("/")?.label).toBe("Přehled");
    expect(aktivniSkupina("/partneri")?.label).toBe("Klienti");
    expect(aktivniSkupina("/klienti/k-1")?.label).toBe("Klienti");
    expect(aktivniSkupina("/obchody")?.label).toBe("Byty");
    expect(aktivniSkupina("/byty/byt-16")?.label).toBe("Byty");
    expect(aktivniSkupina("/ukoly")?.label).toBe("Úkoly");
    expect(aktivniSkupina("/nahled/investor/i-1")).toBeNull();
  });
  it("přepínač jen na seznamech skupin s víc kartami, ne na detailu", () => {
    expect(prepinacPro("/investori")?.label).toBe("Klienti");
    expect(prepinacPro("/nastenka")?.label).toBe("Byty");
    expect(prepinacPro("/investori/i-1")).toBeNull();
    expect(prepinacPro("/ukoly")).toBeNull();
    expect(prepinacPro("/")).toBeNull();
  });
});
