import { describe, expect, it } from "vitest";
import { novyInvestorZFormulare } from "./forms";

describe("nový investor z krátkého formuláře", () => {
  it("s vkladem: investor + vklad, fáze Čeká na byt, smlouva od data vkladu", () => {
    const r = novyInvestorZFormulare({ typ: "fo", jmeno: "Eva", prijmeni: "Nová", vklad: 500_000, datum_vkladu: "2026-12-01", ocekavany_vynos: 20, ucel: "oboje" }, "2026-12-04");
    expect(r.investor).toMatchObject({ typ: "fo", jmeno: "Eva", prijmeni: "Nová", faze: "ceka", datum_smlouvy: "2026-12-01", delka_mesice: 24, je_firma: false, stitky: [] });
    expect(r.investor).not.toHaveProperty("vklad");
    expect(r.investor).not.toHaveProperty("datum_vkladu");
    expect(r.vklad).toEqual({ castka: 500_000, datum: "2026-12-01" });
  });
  it("bez vkladu: jen investor ve fázi Nový, smlouva dnes", () => {
    const r = novyInvestorZFormulare({ typ: "fo", jmeno: "Eva", prijmeni: "Nová", vklad: null }, "2026-12-04");
    expect(r.vklad).toBeNull();
    expect(r.investor).toMatchObject({ faze: "novy", datum_smlouvy: "2026-12-04", ocekavany_vynos: 20, ucel: "oboje" });
  });
  it("vklad bez data = dnes; nula nebo záporné = žádný vklad", () => {
    expect(novyInvestorZFormulare({ jmeno: "A", prijmeni: "B", vklad: 100_000 }, "2026-12-04").vklad).toEqual({ castka: 100_000, datum: "2026-12-04" });
    expect(novyInvestorZFormulare({ jmeno: "A", prijmeni: "B", vklad: 0 }, "2026-12-04").vklad).toBeNull();
    expect(novyInvestorZFormulare({ jmeno: "A", prijmeni: "B", vklad: -5 }, "2026-12-04").vklad).toBeNull();
  });
  it("firma: jméno/příjmení prázdné, ne null", () => {
    const r = novyInvestorZFormulare({ typ: "po", nazev_firmy: "Alfa s.r.o.", ico: "123", jmeno: null, prijmeni: null }, "2026-12-04");
    expect(r.investor).toMatchObject({ typ: "po", nazev_firmy: "Alfa s.r.o.", jmeno: "", prijmeni: "" });
  });
});
