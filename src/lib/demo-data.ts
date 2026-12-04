// Ukázková (vymyšlená) data pro DEMO režim – aby šlo aplikaci hned vyzkoušet.
import type { Alokace, Byt, DB, Investor, Klient, Naklad, Odmena, Partner, Pohyb, Uver } from "./types";

const T = "2025-01-01T00:00:00Z";
let n = 0;
const id = (p: string) => `${p}-${++n}`;

function investor(p: Partial<Investor>): Investor {
  return {
    id: id("inv"), je_firma: false, typ: "fo", titul: null, jmeno: "", prijmeni: "", nazev_firmy: null, ico: null,
    dic: null, rodne_cislo: null, datum_narozeni: null, cislo_op: null, ulice: null, mesto: null, psc: null,
    email: null, telefon: null, cislo_uctu: null, cislo_smlouvy: null, datum_smlouvy: null, ocekavany_vynos: 20,
    delka_mesice: 24, ucel: "oboje", faze: "investovano", stitky: [], poznamky: null, created_at: T, ...p,
  };
}
function byt(p: Partial<Byt>): Byt {
  return {
    id: id("byt"), nazev: null, adresa: null, mesto: null, dispozice: null, faze: "hledani", faze_od: null,
    financovani: "investori", klient_id: null, kupce_nasla_firma: false, kupni_cena: null, ostatni_naklady: null,
    rozpocet_reko: null, predpokladana_cena: null, prodejni_cena: null, datum_koupe: null, datum_prodeje: null,
    stitky: [], poznamky: null, created_at: T, ...p,
  };
}

export function demoData(): DB {
  n = 0;
  const firma = investor({ je_firma: true, typ: "po", nazev_firmy: "Stádo s.r.o. (vlastní kapitál)", jmeno: "", prijmeni: "", ocekavany_vynos: null, stitky: ["firma"], datum_smlouvy: "2025-01-01", delka_mesice: 120 });
  const novak = investor({ jmeno: "Petr", prijmeni: "Novák", rodne_cislo: "800101/1234", ulice: "Lipová 12", mesto: "Ústí nad Labem", psc: "400 01", email: "petr.novak@example.cz", telefon: "+420 777 111 222", cislo_uctu: "123456789/0800", cislo_smlouvy: "ZAP-2025-01", datum_smlouvy: "2025-01-15", ocekavany_vynos: 20, stitky: ["VIP"], poznamky: "Chce pravidelný report po každém prodeji." });
  const dvorak = investor({ jmeno: "Jana", prijmeni: "Dvořáková", ulice: "Na Výsluní 4", mesto: "Most", psc: "434 01", telefon: "+420 602 333 444", cislo_smlouvy: "ZAP-2025-02", datum_smlouvy: "2025-03-01", ocekavany_vynos: 18, ucel: "reko", stitky: ["jen reko"], poznamky: "Posílá peníze jen na rekonstrukce." });
  const kral = investor({ jmeno: "Martin", prijmeni: "Král", mesto: "Litvínov", telefon: "+420 721 555 666", cislo_smlouvy: "ZAP-2024-07", datum_smlouvy: "2024-12-20", ocekavany_vynos: 22, ucel: "byt", faze: "rozhodnuti", stitky: ["končí"] });
  const svoboda = investor({ jmeno: "Tomáš", prijmeni: "Svoboda", mesto: "Děčín", telefon: "+420 739 777 888", cislo_smlouvy: "ZAP-2026-03", datum_smlouvy: "2026-06-01", ocekavany_vynos: 20, faze: "ceka", stitky: ["nový"] });
  const invest = investor({ typ: "po", nazev_firmy: "Krušné Invest s.r.o.", jmeno: "Lukáš", prijmeni: "Benda", ico: "12345678", mesto: "Teplice", cislo_smlouvy: "ZAP-2025-05", datum_smlouvy: "2025-05-10", ocekavany_vynos: 20 });

  const pohyby: Pohyb[] = [
    [firma, "vklad", 2_000_000, "2025-01-01"], [novak, "vklad", 500_000, "2025-01-15"], [novak, "vklad", 300_000, "2025-09-01"],
    [dvorak, "vklad", 400_000, "2025-03-01"], [kral, "vklad", 700_000, "2024-12-20"], [svoboda, "vklad", 600_000, "2026-06-01"],
    [invest, "vklad", 1_000_000, "2025-05-10"],
  ].map(([i, typ, castka, datum]) => ({ id: id("poh"), investor_id: (i as Investor).id, typ: typ as Pohyb["typ"], castka: castka as number, datum: datum as string, poznamka: null, created_at: T }));

  const klient1 = { id: id("kl"), jmeno: "Ondřej", prijmeni: "Horák", rodne_cislo: null, datum_narozeni: null, ulice: null, mesto: "Krupka", psc: null, email: null, telefon: "+420 605 999 000", banka: "Česká spořitelna", vyse_uveru: 1_200_000, datum_schvaleni: "2025-08-01", faze: "flipuje", stitky: [], poznamky: null, created_at: T } satisfies Klient;
  const klient2: Klient = { ...klient1, id: id("kl"), jmeno: "Lenka", prijmeni: "Veselá", mesto: "Varnsdorf", telefon: "+420 608 123 456", banka: "Hypoteční banka", vyse_uveru: 2_500_000, datum_schvaleni: "2026-10-15", faze: "uver_schvalen", stitky: ["volný úvěr"] };

  const b1 = byt({ adresa: "Krásnobřezenská 21", mesto: "Ústí nad Labem", dispozice: "2+1", faze: "prodano", kupni_cena: 1_050_000, ostatni_naklady: 45_000, rozpocet_reko: 250_000, prodejni_cena: 1_790_000, datum_koupe: "2025-02-01", datum_prodeje: "2025-07-20", faze_od: "2025-07-20", stitky: ["hotovo"] });
  const b2 = byt({ adresa: "J. Seiferta 9", mesto: "Most", dispozice: "3+1", faze: "prodano", kupni_cena: 890_000, ostatni_naklady: 38_000, rozpocet_reko: 300_000, prodejni_cena: 1_550_000, datum_koupe: "2025-06-10", datum_prodeje: "2025-12-05", faze_od: "2025-12-05" });
  const b3 = byt({ adresa: "Podkrušnohorská 1550", mesto: "Litvínov", dispozice: "2+kk", faze: "rekonstrukce", kupni_cena: 980_000, ostatni_naklady: 40_000, rozpocet_reko: 280_000, predpokladana_cena: 1_650_000, datum_koupe: "2026-08-20", faze_od: "2026-09-01", stitky: ["reko"] });
  const b4 = byt({ adresa: "Národní 2210", mesto: "Varnsdorf", dispozice: "3+1", faze: "prodej", kupni_cena: 1_150_000, ostatni_naklady: 50_000, rozpocet_reko: 320_000, predpokladana_cena: 1_950_000, datum_koupe: "2026-03-01", faze_od: "2026-08-15" });
  const b5 = byt({ nazev: "Teplice – hledáme 2+1 do 1,1 mil.", mesto: "Teplice", faze: "sporime", predpokladana_cena: 1_700_000, kupni_cena: 1_100_000, faze_od: "2026-11-01" });
  const b6 = byt({ adresa: "Mohelnice 66", mesto: "Krupka", dispozice: "2+1", faze: "prodano", financovani: "klient", klient_id: klient1.id, kupni_cena: 1_150_000, ostatni_naklady: 40_000, prodejni_cena: 1_720_000, datum_koupe: "2025-09-01", datum_prodeje: "2026-02-28", faze_od: "2026-02-28", kupce_nasla_firma: true });
  const b7 = byt({ nazev: "Hledáme byt pro L. Veselou", mesto: "Varnsdorf", faze: "hledani", financovani: "klient", klient_id: klient2.id, faze_od: "2026-10-20" });

  const naklady: Naklad[] = [
    [b1, "Koupelna komplet", 120_000, "Instal Ústí"], [b1, "Podlahy + malování", 95_000, null],
    [b2, "Kuchyň", 140_000, "Kuchyně Most"], [b2, "Elektro", 110_000, null],
    [b3, "Bourací práce", 60_000, null], [b3, "Koupelna", 135_000, "Instal Ústí"], [b3, "Elektro", 115_000, null],
    [b4, "Kompletní rekonstrukce", 310_000, null], [b6, "Malování + podlahy", 120_000, null],
  ].map(([b, popis, castka, dodavatel]) => ({ id: id("nak"), byt_id: (b as Byt).id, popis: popis as string, castka: castka as number, datum: null, dodavatel: dodavatel as string | null, created_at: T }));

  const alokace: Alokace[] = [
    [b1, novak, 400_000, "byt"], [b1, kral, 600_000, "byt"], [b1, firma, 95_000, "byt"], [b1, dvorak, 215_000, "reko"],
    [b2, novak, 300_000, "byt"], [b2, invest, 628_000, "byt"], [b2, dvorak, 250_000, "reko"],
    [b3, invest, 700_000, "byt"], [b3, firma, 320_000, "byt"], [b3, dvorak, 260_000, "reko"],
    [b4, novak, 500_000, "byt"], [b4, firma, 700_000, "byt"], [b4, firma, 310_000, "reko"],
  ].map(([b, i, castka, ucel]) => ({ id: id("alo"), byt_id: (b as Byt).id, investor_id: (i as Investor).id, castka: castka as number, ucel: ucel as "byt" | "reko", datum: (b as Byt).datum_koupe, created_at: T }));

  const uvery: Uver[] = [
    { id: id("uv"), klient_id: klient1.id, banka: "Česká spořitelna", castka: 1_200_000, stav: "schvalen", datum: "2025-08-01", poznamka: null, created_at: T },
    { id: id("uv"), klient_id: klient2.id, banka: "Hypoteční banka", castka: 2_500_000, stav: "schvalen", datum: "2026-10-15", poznamka: null, created_at: T },
    { id: id("uv"), klient_id: klient2.id, banka: "ČSOB", castka: 1_000_000, stav: "ceka", datum: "2026-11-02", poznamka: "druhý úvěr na rekonstrukce", created_at: T },
  ];

  // partner: na jeho firmu je koupený byt v Litvínově, přivedl Svobodu a L. Veselou
  const partner: Partner = { id: id("par"), jmeno: "Radek", prijmeni: "Černý", nazev_firmy: "Černý Development s.r.o.", ico: "87654321", email: "radek@example.cz", telefon: "+420 731 222 333", stitky: ["firma na byty"], poznamky: "Bere 2 % z kupní ceny.", created_at: T };
  b3.partner_id = partner.id;
  svoboda.partner_id = partner.id;
  klient2.partner_id = partner.id;
  const odmeny: Odmena[] = [
    { id: id("odm"), partner_id: partner.id, popis: "Nákup na firmu – Litvínov", byt_id: b3.id, investor_id: null, klient_id: null, zaklad: 980_000, procento: 2, castka: 19_600, datum: "2026-08-20", vyplaceno: true, datum_vyplaty: "2026-09-01", poznamka: null, created_at: T },
    { id: id("odm"), partner_id: partner.id, popis: "Přivedl investora T. Svobodu", byt_id: null, investor_id: svoboda.id, klient_id: null, zaklad: null, procento: null, castka: 15_000, datum: "2026-06-01", vyplaceno: false, datum_vyplaty: null, poznamka: null, created_at: T },
  ];

  return {
    partneri: [partner],
    odmeny,
    historie: [],
    ukoly: [],
    nastaveni: [],
    uvery,
    investori: [firma, novak, dvorak, kral, svoboda, invest],
    pohyby,
    byty: [b1, b2, b3, b4, b5, b6, b7],
    naklady,
    alokace,
    klienti: [klient1, klient2],
  };
}
