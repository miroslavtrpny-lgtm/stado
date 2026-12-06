import { describe, expect, it } from "vitest";
import { kontextProClaude } from "./claude";
import { castiTextu, otevritPoradce, PORADCE_UDALOST, zpravyProApi } from "./poradce";
import { demoData } from "./demo-data";

describe("kontext pro poradce", () => {
  const db = demoData();
  db.investori[0] = { ...db.investori[0], rodne_cislo: "800101/1234", cislo_uctu: "123456789/0100", telefon: "+420 777 111 222", email: "tajny@example.com", cislo_op: "OP998877" };

  it("neobsahuje rodná čísla, účty, telefony, e-maily ani OP", () => {
    const t = kontextProClaude(db);
    for (const tajne of ["800101/1234", "123456789/0100", "777 111 222", "tajny@example.com", "OP998877"]) expect(t).not.toContain(tajne);
  });
  it("obsahuje partnery s odměnami", () => {
    const t = kontextProClaude(db);
    expect(t).toContain("PARTNEŘI");
    expect(t).toContain("Radek Černý");
  });
  it("kontext nemá otázku", () => {
    expect(kontextProClaude(db)).not.toContain("OTÁZKA:");
  });
});

describe("zprávy pro API", () => {
  it("bere posledních 20, začíná uživatelem a vynechá prázdné", () => {
    const h = Array.from({ length: 25 }, (_, i) => ({ role: (i % 2 ? "assistant" : "user") as "user" | "assistant", text: `z${i}` }));
    const z = zpravyProApi(h);
    expect(z.length).toBeLessThanOrEqual(20);
    expect(z[0].role).toBe("user");
    expect(z.at(-1)).toEqual({ role: "user", content: "z24" });
  });
  it("prázdné zprávy a úvodní odpověď asistenta vynechá", () => {
    expect(zpravyProApi([{ role: "assistant", text: "Ahoj" }, { role: "user", text: "  " }, { role: "user", text: "Kolik?" }])).toEqual([{ role: "user", content: "Kolik?" }]);
  });
});

describe("formát odpovědi", () => {
  it("**tučně** a *kurzíva* bez hvězdiček", () => {
    expect(castiTextu("Jdi do *Klienti → Investoři* a **hned** zapiš 3 * 2")).toEqual([
      { t: "Jdi do " }, { t: "Klienti → Investoři", i: true }, { t: " a " }, { t: "hned", b: true }, { t: " zapiš 3 * 2" },
    ]);
  });
});

describe("otevření poradce odkudkoli", () => {
  it("pošle událost s připravenou otázkou (nebo bez ní)", () => {
    const cil = new EventTarget();
    const prislo: (string | null | undefined)[] = [];
    cil.addEventListener(PORADCE_UDALOST, (e) => prislo.push((e as CustomEvent<string | undefined>).detail));
    otevritPoradce("Kdo financuje byt?", cil);
    otevritPoradce(undefined, cil);
    expect(prislo).toEqual(["Kdo financuje byt?", null]); // CustomEvent bez detailu = null
  });
});
