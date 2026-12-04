// Všechny výpočty aplikace na jednom místě (čisté funkce, testy v calc.test.ts).
import type { Alokace, Byt, DB, Investor, Klient } from "./types";

const DEN = 86_400_000;
const fmtDatum = (d: string) => d.split("-").reverse().map(Number).join(". ");

export const POPLATEK_KLIENT = 0.25; // klient si kupce našel sám
export const POPLATEK_KLIENT_KUPEC = 0.35; // kupce našla firma

const PRAHA = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Prague", year: "numeric", month: "2-digit", day: "2-digit" });

/** Kalendářní den v Praze (YYYY-MM-DD) pro okamžik – po půlnoci SEČ/SELČ je už další den. */
export function denPraha(okamzik: string | Date): string {
  return PRAHA.format(typeof okamzik === "string" ? new Date(okamzik) : okamzik);
}

export function dnes(): string {
  return denPraha(new Date());
}

export function dnyMezi(od: string, do_: string): number {
  return Math.round((Date.parse(do_) - Date.parse(od)) / DEN);
}

export function pridejMesice(datum: string, mesice: number): string {
  const d = new Date(datum + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + mesice);
  return d.toISOString().slice(0, 10);
}

export function jmenoInvestora(i: Pick<Investor, "je_firma" | "typ" | "jmeno" | "prijmeni" | "nazev_firmy">): string {
  if (i.typ === "po" && i.nazev_firmy) return i.nazev_firmy;
  const j = `${i.jmeno} ${i.prijmeni}`.trim();
  return j || i.nazev_firmy || "Bez jména";
}

export function jmenoKlienta(k: Pick<Klient, "jmeno" | "prijmeni">): string {
  return `${k.jmeno} ${k.prijmeni}`.trim() || "Bez jména";
}

export function nazevBytu(b: Pick<Byt, "nazev" | "adresa" | "mesto">): string {
  if (b.nazev) return b.nazev;
  if (b.adresa) return b.mesto ? `${b.adresa}, ${b.mesto}` : b.adresa;
  return b.mesto ? `Byt – ${b.mesto}` : "Nový byt";
}

export const jeAktivni = (b: Byt) => b.faze !== "prodano";

/** Domluvený kupec ze štítku „kupec: Jméno“ (byt se pak nenabízí ostatním). */
export function domluvenyKupec(b: Pick<Byt, "stitky">): string | null {
  const t = (b.stitky ?? []).find((x) => x.toLowerCase().startsWith("kupec"));
  return t ? t.replace(/^kupec:?\s*/i, "").trim() || "domluven" : null;
}
export const nabizetKlientovi = (b: Byt, k: Pick<Klient, "prijmeni">) => {
  const kupec = domluvenyKupec(b);
  return !kupec || kupec.toLowerCase().includes(k.prijmeni.toLowerCase());
};

// ---------- Byt ----------

export function bytNaklady(b: Byt, db: Pick<DB, "naklady">) {
  const reko = db.naklady.filter((n) => n.byt_id === b.id).reduce((s, n) => s + n.castka, 0);
  const kupni = b.kupni_cena ?? 0;
  const ostatni = b.ostatni_naklady ?? 0;
  return { kupni, ostatni, reko, celkem: kupni + ostatni + reko };
}

export function bytFinancovani(b: Byt, db: Pick<DB, "alokace">) {
  const alokace = db.alokace.filter((a) => a.byt_id === b.id);
  const poInvestorech = new Map<string, number>();
  let byt = 0;
  let reko = 0;
  for (const a of alokace) {
    poInvestorech.set(a.investor_id, (poInvestorech.get(a.investor_id) ?? 0) + a.castka);
    if (a.ucel === "reko") reko += a.castka;
    else byt += a.castka;
  }
  return { alokace, poInvestorech, byt, reko, celkem: byt + reko };
}

/** Zisk bytu. U prodaného skutečný, jinak odhad z předpokládané prodejní ceny (nebo null). */
export function bytZisk(b: Byt, db: Pick<DB, "naklady">) {
  const n = bytNaklady(b, db);
  const prodano = b.faze === "prodano" && b.prodejni_cena != null;
  const cena = prodano ? b.prodejni_cena : (b.prodejni_cena ?? b.predpokladana_cena);
  if (cena == null) return { zisk: null as number | null, odhad: !prodano, roi: null as number | null, naklady: n };
  const zisk = cena - n.celkem;
  return { zisk, odhad: !prodano, roi: n.celkem > 0 ? zisk / n.celkem : null, naklady: n };
}

/**
 * Rozdělení zisku bytu financovaného investory: podíl = vložená částka / všechny peníze v bytě.
 * Co z nákladů nepokryjí investoři, platí firma ze svého → ta část zisku je zisk firmy.
 */
export function bytRozdeleni(b: Byt, db: Pick<DB, "naklady" | "alokace">) {
  const { zisk, naklady } = bytZisk(b, db);
  const f = bytFinancovani(b, db);
  const firmaVlozila = Math.max(0, naklady.celkem - f.celkem); // nepokrytá část = peníze firmy
  const zaklad = f.celkem + firmaVlozila;
  const radky = [...f.poInvestorech.entries()].map(([investor_id, castka]) => {
    const podil = zaklad > 0 ? castka / zaklad : 0;
    return { investor_id, castka, podil, zisk: zisk == null ? null : Math.round(zisk * podil) };
  });
  const firmaPodil = zaklad > 0 ? firmaVlozila / zaklad : 0;
  return { radky, financovano: f.celkem, zisk, firmaVlozila, firmaPodil, firmaZisk: zisk == null ? null : Math.round(zisk * firmaPodil) };
}

/** Zisk firmy: marže z bytů za peníze firmy (vč. vlastního kapitálu firmy v poolu) + poplatky z klientských flipů. */
export function ziskFirmy(db: DB) {
  const firemni = new Set(db.investori.filter((i) => i.je_firma).map((i) => i.id));
  const radky: { byt: Byt; druh: "marze" | "poplatek"; castka: number; odhad: boolean; popis: string }[] = [];
  for (const b of db.byty) {
    if (b.financovani === "investori") {
      const r = bytRozdeleni(b, db);
      if (r.zisk == null) continue;
      const zPoolu = r.radky.filter((x) => firemni.has(x.investor_id)).reduce((a, x) => a + (x.zisk ?? 0), 0);
      const castka = (r.firmaZisk ?? 0) + zPoolu;
      const podil = r.firmaPodil + r.radky.filter((x) => firemni.has(x.investor_id)).reduce((a, x) => a + x.podil, 0);
      if (podil <= 0) continue;
      radky.push({ byt: b, druh: "marze", castka, odhad: jeAktivni(b), popis: `marže, firma má ${Math.round(podil * 100)} % peněz v bytě` });
    } else {
      const f = klientskyFlip(b, db);
      if (f.poplatek == null) continue;
      radky.push({ byt: b, druh: "poplatek", castka: f.poplatek, odhad: f.odhad, popis: f.rucne ? `podíl firmy ze zisku ${Math.round(f.zisk ?? 0).toLocaleString("cs-CZ")} Kč (klientovi ${Math.round(f.klientovi ?? 0).toLocaleString("cs-CZ")} Kč)` : `poplatek ${Math.round(f.sazba * 100)} % ze zisku klienta` });
    }
  }
  const sum = (odhad: boolean) => radky.filter((r) => r.odhad === odhad).reduce((a, r) => a + r.castka, 0);
  return { radky, realizovano: sum(false), ocekavano: sum(true), celkem: sum(false) + sum(true) };
}

/** U klientského flipu: poplatek firmy 25 % (35 %, když kupce našla firma). Ze ztráty se nebere nic. */
export function klientskyFlip(b: Byt, db: Pick<DB, "naklady">) {
  const { zisk, odhad } = bytZisk(b, db);
  const rucne = b.vyplata_klientovi != null; // při prodeji zadáno, kolik jde klientovi
  let sazba = b.kupce_nasla_firma ? POPLATEK_KLIENT_KUPEC : POPLATEK_KLIENT;
  if (zisk == null) return { zisk, odhad, sazba, rucne, poplatek: null as number | null, klientovi: null as number | null };
  if (rucne) {
    const klientovi = b.vyplata_klientovi!;
    const poplatek = zisk - klientovi;
    sazba = zisk > 0 ? poplatek / zisk : 0;
    return { zisk, odhad, sazba, rucne, poplatek, klientovi };
  }
  const poplatek = zisk > 0 ? Math.round(zisk * sazba) : 0;
  return { zisk, odhad, sazba, rucne, poplatek, klientovi: zisk - poplatek };
}

export function delkaFlipu(b: Byt): number | null {
  if (!b.datum_koupe || !b.datum_prodeje) return null;
  return dnyMezi(b.datum_koupe, b.datum_prodeje);
}

// ---------- Investor ----------

export function investorStav(inv: Investor, db: DB, ke_dni = dnes()) {
  const pohyby = db.pohyby.filter((p) => p.investor_id === inv.id);
  const suma = (t: string) => pohyby.filter((p) => p.typ === t).reduce((s, p) => s + p.castka, 0);
  const vklady = suma("vklad");
  const vybery = suma("vyber");
  const vyplaty = suma("vyplata");

  const bytyById = new Map(db.byty.map((b) => [b.id, b]));
  const moje = db.alokace.filter((a) => a.investor_id === inv.id);
  const bytIds = [...new Set(moje.map((a) => a.byt_id))];

  let realizovanyZisk = 0;
  let ocekavanyZisk = 0;
  let alokovanoByt = 0;
  let alokovanoReko = 0;
  const byty = bytIds
    .map((id) => bytyById.get(id))
    .filter((b): b is Byt => !!b)
    .map((b) => {
      const r = bytRozdeleni(b, db).radky.find((x) => x.investor_id === inv.id);
      const castka = r?.castka ?? 0;
      const aktivni = jeAktivni(b);
      if (aktivni) {
        for (const a of moje.filter((a) => a.byt_id === b.id)) {
          if (a.ucel === "reko") alokovanoReko += a.castka;
          else alokovanoByt += a.castka;
        }
        if (r?.zisk != null) ocekavanyZisk += r.zisk;
      } else if (r?.zisk != null) {
        realizovanyZisk += r.zisk;
      }
      return { byt: b, castka, podil: r?.podil ?? 0, zisk: r?.zisk ?? null, aktivni };
    });

  // zisk z prodaných bytů se reinvestuje → navyšuje kapitál v poolu
  const kapital = vklady - vybery - vyplaty + realizovanyZisk;
  const alokovano = alokovanoByt + alokovanoReko;
  const volne = kapital - alokovano;

  const prvniVklad = pohyby.filter((p) => p.typ === "vklad").map((p) => p.datum).sort()[0] ?? null;
  const zacatek = inv.datum_smlouvy ?? prvniVklad;
  const konec = zacatek ? pridejMesice(zacatek, inv.delka_mesice || 24) : null;
  const dnyDoKonce = konec ? dnyMezi(ke_dni, konec) : null;

  const roi = vklady > 0 ? realizovanyZisk / vklady : null;
  const roky = zacatek ? dnyMezi(zacatek, ke_dni) / 365 : 0;
  const vynosPa = vklady > 0 && roky >= 0.25 ? realizovanyZisk / vklady / roky : null;

  // poslední pohyb kapitálu (vklad nebo alokace) – pro hlídání nevyužitých peněz
  const posledni = [...pohyby.map((p) => p.datum), ...moje.map((a) => a.datum ?? denPraha(a.created_at))].sort().pop() ?? null;

  return {
    vklady, vybery, vyplaty, realizovanyZisk, ocekavanyZisk, kapital,
    alokovano, alokovanoByt, alokovanoReko, volne,
    nevyplacenyZisk: realizovanyZisk - vyplaty,
    zacatek, konec, dnyDoKonce, roi, vynosPa, byty, posledniPohyb: posledni,
  };
}

export type InvestorStav = ReturnType<typeof investorStav>;

// ---------- Úvěrový klient ----------

export function klientStav(k: Klient, db: DB) {
  const byty = db.byty.filter((b) => b.financovani === "klient" && b.klient_id === k.id);
  const aktivni = byty.filter(jeAktivni);
  const vyuzito = aktivni.reduce((s, b) => s + (b.kupni_cena ?? 0), 0);
  const uvery = (db.uvery ?? []).filter((u) => u.klient_id === k.id);
  const suma = (st: string) => uvery.filter((u) => u.stav === st).reduce((a, u) => a + u.castka, 0);
  // použitelný je jen schválený úvěr; bez záznamů v úvěrech platí staré pole vyse_uveru
  const vyse = uvery.length ? suma("schvalen") : k.vyse_uveru ?? 0;
  const ceka = suma("ceka");
  const zamitnuto = suma("zamitnut");
  let poplatky = 0;
  let ziskKlienta = 0;
  let ocekavanyZiskKlienta = 0;
  let nakladyProdanych = 0;
  for (const b of byty) {
    const f = klientskyFlip(b, db);
    if (jeAktivni(b)) ocekavanyZiskKlienta += f.klientovi ?? 0;
    else {
      poplatky += f.poplatek ?? 0;
      ziskKlienta += f.klientovi ?? 0;
      nakladyProdanych += bytNaklady(b, db).celkem;
    }
  }
  return {
    byty, aktivni, uvery, vyse, ceka, zamitnuto, vyuzito, zbyva: vyse - vyuzito, poplatky, ziskKlienta, ocekavanyZiskKlienta,
    roi: nakladyProdanych > 0 ? ziskKlienta / nakladyProdanych : null,
  };
}

// ---------- Přehled ----------

export function prehled(db: DB) {
  const stavy = db.investori.map((i) => ({ i, s: investorStav(i, db) }));
  const sum = (f: (x: (typeof stavy)[number]) => number) => stavy.reduce((a, x) => a + f(x), 0);
  const prodane = db.byty.filter((b) => !jeAktivni(b));
  const aktivni = db.byty.filter(jeAktivni);
  const zisky = prodane.map((b) => bytZisk(b, db)).filter((z) => z.zisk != null);
  const delky = prodane.map(delkaFlipu).filter((d): d is number => d != null);
  const klienti = db.klienti.map((k) => klientStav(k, db));
  const ziskCelkem = zisky.reduce((a, z) => a + (z.zisk ?? 0), 0);
  const roiBytu = zisky.map((z) => z.roi).filter((r): r is number => r != null);

  return {
    kapital: sum((x) => x.s.kapital),
    vlozeno: sum((x) => x.s.vklady - x.s.vybery),
    volne: sum((x) => Math.max(0, x.s.volne)),
    vBytech: sum((x) => x.s.alokovanoByt),
    vReko: sum((x) => x.s.alokovanoReko),
    vyplaceno: sum((x) => x.s.vyplaty),
    ziskInvestoru: sum((x) => x.s.realizovanyZisk),
    ocekavanyZisk: sum((x) => x.s.ocekavanyZisk),
    pocetInvestoru: db.investori.filter((i) => !i.je_firma && i.faze !== "ukonceno").length,
    aktivniByty: aktivni.length,
    prodaneByty: prodane.length,
    ziskCelkem,
    prumernyZisk: zisky.length ? ziskCelkem / zisky.length : null,
    prumerneRoi: roiBytu.length ? roiBytu.reduce((a, b) => a + b, 0) / roiBytu.length : null,
    prumernaDelka: delky.length ? Math.round(delky.reduce((a, b) => a + b, 0) / delky.length) : null,
    poplatkyKlienti: klienti.reduce((a, k) => a + k.poplatky, 0),
    uverZbyva: klienti.reduce((a, k) => a + Math.max(0, k.zbyva), 0),
    stavy,
  };
}

/** Zisk z prodejů po měsících (pro graf). */
export function ziskPoMesicich(db: DB) {
  const m = new Map<string, number>();
  for (const b of db.byty) {
    if (jeAktivni(b) || !b.datum_prodeje) continue;
    const z = bytZisk(b, db).zisk;
    if (z == null) continue;
    const k = b.datum_prodeje.slice(0, 7);
    m.set(k, (m.get(k) ?? 0) + z);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([mesic, zisk]) => ({ mesic, zisk }));
}

// ---------- Novinky (upozornění v aplikaci) ----------

export interface Novinka {
  uroven: "akce" | "pozor" | "info";
  text: string;
  odkaz: string;
}

export function novinky(db: DB, ke_dni = dnes()): Novinka[] {
  const out: Novinka[] = [];
  for (const i of db.investori) {
    if (i.faze === "ukonceno") continue;
    const s = investorStav(i, db, ke_dni);
    const jm = jmenoInvestora(i);
    if (!i.je_firma && s.dnyDoKonce != null) {
      if (s.dnyDoKonce < 0)
        out.push({ uroven: "akce", text: `${jm}: investiční období skončilo ${-s.dnyDoKonce} dní zpět – domluvit pokračování nebo výplatu.`, odkaz: `/investori/${i.id}` });
      else if (s.dnyDoKonce <= 60)
        out.push({ uroven: "pozor", text: `${jm}: období končí za ${s.dnyDoKonce} dní (${fmtDatum(s.konec!)}). Nevyplacený zisk ${Math.round(s.nevyplacenyZisk).toLocaleString("cs-CZ")} Kč.`, odkaz: `/investori/${i.id}` });
    }
    if (s.volne >= 50_000) {
      const dny = s.posledniPohyb ? dnyMezi(s.posledniPohyb, ke_dni) : 0;
      if (dny >= 30)
        out.push({ uroven: "pozor", text: `${jm}: ${Math.round(s.volne).toLocaleString("cs-CZ")} Kč leží nevyužito už ${dny} dní.`, odkaz: `/investori/${i.id}` });
    }
    if (s.volne < -1)
      out.push({ uroven: "akce", text: `${jm}: v bytech je o ${Math.round(-s.volne).toLocaleString("cs-CZ")} Kč víc, než má v poolu.`, odkaz: `/investori/${i.id}` });
  }
  for (const b of db.byty) {
    if (!jeAktivni(b)) continue;
    const nazev = nazevBytu(b);
    const n = bytNaklady(b, db);
    if (b.financovani === "investori" && ["rezervace", "koupeno", "rekonstrukce"].includes(b.faze)) {
      const chybi = n.celkem - bytFinancovani(b, db).celkem;
      if (chybi > 1000)
        out.push({ uroven: "akce", text: `${nazev}: chybí pokrýt ${Math.round(chybi).toLocaleString("cs-CZ")} Kč nákladů – přiřaď investory.`, odkaz: `/byty/${b.id}` });
    }
    if (b.rozpocet_reko && n.reko > b.rozpocet_reko)
      out.push({ uroven: "pozor", text: `${nazev}: rekonstrukce přetažena o ${Math.round(n.reko - b.rozpocet_reko).toLocaleString("cs-CZ")} Kč.`, odkaz: `/byty/${b.id}` });
    if (b.faze === "prodej" && b.faze_od) {
      const dny = dnyMezi(b.faze_od, ke_dni);
      if (dny >= 60) out.push({ uroven: "info", text: `${nazev}: v prodeji už ${dny} dní.`, odkaz: `/byty/${b.id}` });
    }
  }
  for (const k of db.klienti) {
    if (k.faze === "hotovo") continue;
    const s = klientStav(k, db);
    if (s.vyse > 0 && s.zbyva >= 500_000 && s.aktivni.length === 0)
      out.push({ uroven: "info", text: `${jmenoKlienta(k)}: má volný úvěr ${Math.round(s.zbyva).toLocaleString("cs-CZ")} Kč – najít mu byt.`, odkaz: `/klienti/${k.id}` });
  }
  const poradi = { akce: 0, pozor: 1, info: 2 };
  return out.sort((a, b) => poradi[a.uroven] - poradi[b.uroven]);
}

// ---------- Návrh financování (pravidla; AI přijde ve verzi 2) ----------

export const MIN_DNU_DO_KONCE = 150;

export interface NavrhRadek {
  investor: Investor;
  castka: number;
  ucel: "byt" | "reko";
}

/**
 * Poskládá investory na potřebnou částku. Přednost mají ti, jejichž peníze leží nejdéle,
 * a u každé části nejdřív ti, kdo smí jen na ni (jen byt / jen reko), potom „oboje“. Firma až nakonec.
 */
export function navrhFinancovani(db: DB, potreba: { byt: number; reko: number }, ke_dni = dnes()) {
  const kandidati = db.investori
    .filter((i) => i.faze !== "ukonceno" && i.faze !== "rozhodnuti")
    .map((i) => ({ i, s: investorStav(i, db, ke_dni) }))
    .filter((x) => x.s.volne > 0)
    // komu období brzy končí, toho do nového flipu nedávám (flip trvá cca půl roku)
    .filter((x) => x.i.je_firma || x.s.dnyDoKonce == null || x.s.dnyDoKonce >= MIN_DNU_DO_KONCE)
    .sort((a, b) => {
      if (a.i.je_firma !== b.i.je_firma) return a.i.je_firma ? 1 : -1;
      return (a.s.posledniPohyb ?? "").localeCompare(b.s.posledniPohyb ?? "");
    });
  const zbyva = new Map(kandidati.map((x) => [x.i.id, x.s.volne]));
  const radky: NavrhRadek[] = [];

  const rozdel = (ucel: "byt" | "reko", castka: number) => {
    let chybi = castka;
    const poradi = [...kandidati.filter((x) => x.i.ucel === ucel), ...kandidati.filter((x) => x.i.ucel === "oboje")];
    for (const { i } of poradi) {
      if (chybi <= 0) break;
      const volne = zbyva.get(i.id) ?? 0;
      if (volne <= 0) continue;
      const dej = Math.min(volne, chybi);
      zbyva.set(i.id, volne - dej);
      chybi -= dej;
      radky.push({ investor: i, castka: Math.round(dej), ucel });
    }
    return Math.max(0, chybi);
  };

  const chybiReko = rozdel("reko", potreba.reko); // reko první, ať „jen reko“ peníze nezůstanou ležet
  const chybiByt = rozdel("byt", potreba.byt);
  return { radky, chybiByt, chybiReko };
}

export function muzeNaUcel(inv: Investor, ucel: Alokace["ucel"]): boolean {
  return inv.ucel === "oboje" || inv.ucel === ucel;
}

// ---------- Doporučení „Co dělat teď“ (pravidla nad daty, zdarma a okamžitě) ----------

export interface Doporuceni {
  uroven: "akce" | "pozor" | "tip";
  typ: "financovani" | "konec" | "volne" | "klient" | "reko" | "prodej" | "data";
  titulek: string;
  text: string;
  odkaz: string;
  akce: string;
}

const pocetBytu = (suma: number) => { const n = Math.max(1, Math.floor(suma / 1_100_000)); return `${n} ${n === 1 ? "byt" : n < 5 ? "byty" : "bytů"}`; };
const kcT = (n: number) => Math.round(n).toLocaleString("cs-CZ") + " Kč";

export function doporuceni(db: DB, ke_dni = dnes()): Doporuceni[] {
  const out: Doporuceni[] = [];
  const stavy = db.investori.filter((i) => i.faze !== "ukonceno").map((i) => ({ i, s: investorStav(i, db, ke_dni) }));

  // 1) byty, kterým chybí peníze → konkrétní návrh, kdo je pošle
  for (const b of db.byty) {
    if (b.financovani !== "investori" || !["sporime", "rezervace", "koupeno", "rekonstrukce"].includes(b.faze)) continue;
    const n = bytNaklady(b, db);
    const f = bytFinancovani(b, db);
    const potrebaByt = Math.max(0, n.kupni + n.ostatni - f.byt);
    const potrebaReko = Math.max(0, Math.max(b.rozpocet_reko ?? 0, n.reko) - f.reko);
    const chybi = potrebaByt + potrebaReko;
    if (chybi <= 1000) continue;
    const navrh = navrhFinancovani(db, { byt: potrebaByt, reko: potrebaReko }, ke_dni);
    const kdo = navrh.radky.slice(0, 3).map((r) => `${jmenoInvestora(r.investor)} ${kcT(r.castka)}`).join(", ");
    const zbytek = navrh.chybiByt + navrh.chybiReko;
    out.push({
      uroven: b.faze === "sporime" ? "pozor" : "akce",
      typ: "financovani",
      titulek: `Dofinancuj ${nazevBytu(b)}`,
      text: `Nepokryto ${kcT(chybi)} – bez investorů to jde z peněz firmy.` + (kdo ? ` Návrh: ${kdo}${navrh.radky.length > 3 ? " a další" : ""}.` : "") + (zbytek > 0 ? ` I tak chybí ${kcT(zbytek)} – nový investor nebo úvěrový klient.` : ""),
      odkaz: `/byty/${b.id}`,
      akce: "Přiřadit peníze",
    });
  }

  // 2) konec investičního období
  for (const { i, s } of stavy) {
    if (i.je_firma || s.dnyDoKonce == null) continue;
    const jm = jmenoInvestora(i);
    if (s.dnyDoKonce < 0)
      out.push({ uroven: "akce", typ: "konec", titulek: `${jm}: období skončilo`, text: `Skončilo před ${-s.dnyDoKonce} dny. Domluv pokračování, nebo výplatu – k výplatě zisk ${kcT(s.nevyplacenyZisk)}, kapitál celkem ${kcT(s.kapital)}.`, odkaz: `/investori/${i.id}`, akce: "Otevřít investora" });
    else if (s.dnyDoKonce <= 60)
      out.push({ uroven: "pozor", typ: "konec", titulek: `${jm}: konec období za ${s.dnyDoKonce} dní`, text: `Končí ${fmtDatum(s.konec!)}. Zeptej se, jestli pokračuje. Nevyplacený zisk ${kcT(s.nevyplacenyZisk)}. Do nových bytů už ho nedávám.`, odkaz: `/investori/${i.id}`, akce: "Otevřít investora" });
    if (s.volne < -1)
      out.push({ uroven: "akce", typ: "data", titulek: `${jm}: přečerpáno`, text: `V bytech je o ${kcT(-s.volne)} víc, než má v poolu. Zkontroluj vklady nebo přiřazení.`, odkaz: `/investori/${i.id}`, akce: "Zkontrolovat" });
  }

  // 3) nevyužité peníze (souhrnně)
  const lezi = stavy
    .filter(({ i, s }) => s.volne >= 50_000 && !(s.dnyDoKonce != null && s.dnyDoKonce < MIN_DNU_DO_KONCE && !i.je_firma))
    .map(({ i, s }) => ({ i, s, dny: s.posledniPohyb ? dnyMezi(s.posledniPohyb, ke_dni) : 0 }))
    .sort((a, b) => b.s.volne - a.s.volne);
  const lezisDlouho = lezi.filter((x) => x.dny >= 30);
  if (lezi.length) {
    const suma = lezi.reduce((a, x) => a + x.s.volne, 0);
    const hledane = db.byty.filter((b) => b.financovani === "investori" && (b.faze === "hledani" || b.faze === "sporime"));
    const top = lezi.slice(0, 3).map((x) => `${jmenoInvestora(x.i)} ${kcT(x.s.volne)}${x.dny >= 30 ? ` (${x.dny} dní)` : ""}`).join(", ");
    out.push({
      uroven: lezisDlouho.length ? "pozor" : "tip",
      typ: "volne",
      titulek: `Volných ${kcT(suma)} čeká na byt`,
      text: `${top}${lezi.length > 3 ? " a další" : ""}. ` + (hledane.length ? `Rozpracované: ${hledane.slice(0, 2).map(nazevBytu).join(", ")} – posuň nákup.` : `Za tyto peníze se dá koupit ${pocetBytu(suma)} za ~1,1 mil. Rozjeď hledání.`),
      odkaz: hledane.length ? `/byty/${hledane[0].id}` : "/investori",
      akce: hledane.length ? "Otevřít byt" : "Kdo má volné",
    });
  }

  // 4) úvěroví klienti s volným úvěrem → konkrétní byty
  for (const k of db.klienti) {
    if (k.faze === "hotovo") continue;
    const s = klientStav(k, db);
    if (s.vyse <= 0 || s.zbyva < 500_000) continue;
    const tipy = db.byty
      .filter((b) => jeAktivni(b) && b.klient_id !== k.id && ["koupeno", "rekonstrukce", "prodej"].includes(b.faze) && nabizetKlientovi(b, k))
      .map((b) => ({ b, cena: b.predpokladana_cena ?? bytNaklady(b, db).celkem }))
      .filter((x) => x.cena > 0 && x.cena <= s.zbyva)
      .sort((a, b) => b.cena - a.cena)
      .slice(0, 2);
    out.push({
      uroven: "tip",
      typ: "klient",
      titulek: `${jmenoKlienta(k)}: volný úvěr ${kcT(s.zbyva)}`,
      text: tipy.length ? `Může koupit: ${tipy.map((x) => `${nazevBytu(x.b)} (≈ ${kcT(x.cena)})`).join(", ")}.` : `Najdi mu byt do ${kcT(s.zbyva)}.`,
      odkaz: `/klienti/${k.id}`,
      akce: "Otevřít klienta",
    });
  }

  // 4b) úvěry, na které se čeká
  for (const u of db.uvery ?? []) {
    if (u.stav !== "ceka") continue;
    const k = db.klienti.find((x) => x.id === u.klient_id);
    if (!k) continue;
    const dny = u.datum ? dnyMezi(u.datum, ke_dni) : null;
    out.push({
      uroven: dny != null && dny >= 21 ? "pozor" : "tip",
      typ: "klient",
      titulek: `${jmenoKlienta(k)}: čeká se na úvěr ${kcT(u.castka)}`,
      text: `${u.banka ? `Banka ${u.banka}. ` : ""}${dny != null ? `Podáno před ${dny} dny. ` : ""}Urgovat banku, po schválení přepni stav na „Schválen“.`,
      odkaz: `/klienti/${k.id}`,
      akce: "Otevřít klienta",
    });
  }

  // 5) byty: rozpočet, dlouhý prodej, chybějící data
  for (const b of db.byty) {
    const nazev = nazevBytu(b);
    const n = bytNaklady(b, db);
    if (jeAktivni(b) && b.rozpocet_reko && n.reko > b.rozpocet_reko)
      out.push({ uroven: "pozor", typ: "reko", titulek: `${nazev}: rekonstrukce přes rozpočet`, text: `Přetaženo o ${kcT(n.reko - b.rozpocet_reko)} (${Math.round(((n.reko - b.rozpocet_reko) / b.rozpocet_reko) * 100)} %). Ohlídej další náklady.`, odkaz: `/byty/${b.id}`, akce: "Otevřít byt" });
    if (b.faze === "prodej" && b.faze_od) {
      const dny = dnyMezi(b.faze_od, ke_dni);
      if (dny >= 60) out.push({ uroven: "tip", typ: "prodej", titulek: `${nazev}: v prodeji ${dny} dní`, text: `Zvaž úpravu ceny nebo nové fotky a inzerci.${b.predpokladana_cena ? ` Aktuální cena ${kcT(b.predpokladana_cena)}.` : ""}`, odkaz: `/byty/${b.id}`, akce: "Otevřít byt" });
    }
    if (b.faze === "prodano" && b.prodejni_cena == null)
      out.push({ uroven: "akce", typ: "data", titulek: `${nazev}: chybí prodejní cena`, text: "Bez ní se nespočítá zisk ani podíly investorů.", odkaz: `/byty/${b.id}`, akce: "Doplnit" });
  }

  const poradi = { akce: 0, pozor: 1, tip: 2 };
  return out.sort((a, b) => poradi[a.uroven] - poradi[b.uroven]);
}


// ---------- Obchody s úvěrovými klienty: kapitál firmy, návrhy prodeje a nákupu ----------

export const CIL_MARZE = { min: 0.3, max: 0.4, stred: 0.35 };
const zaokrouhli = (n: number, na = 10_000) => Math.round(n / na) * na;

/** Peníze firmy: hotový zisk, peníze v rozjetých bytech firmy, dluh klientům (jejich podíly zatím nevyplacené). */
export function kapitalFirmy(db: DB) {
  const zf = ziskFirmy(db);
  let vBytech = 0;
  for (const b of db.byty) if (b.financovani === "investori" && jeAktivni(b)) vBytech += bytRozdeleni(b, db).firmaVlozila;
  let kVyplaceni = 0;
  let vyplaceno = 0;
  for (const b of db.byty) {
    if (b.financovani !== "klient" || jeAktivni(b) || !b.vyplata_klientovi) continue;
    if (b.vyplaceno_klientovi) vyplaceno += b.vyplata_klientovi;
    else kVyplaceni += b.vyplata_klientovi;
  }
  return { zisk: zf.realizovano, ocekavano: zf.ocekavano, vBytech, kVyplaceni, vyplaceno, volne: zf.realizovano - vBytech };
}

/** Kdo vlastní byt (pro tabuli): id klienta, nebo "firma". */
export const vlastnikBytu = (b: Byt) => (b.financovani === "klient" && b.klient_id ? b.klient_id : "firma");

export function nakupniZaklad(b: Byt, db: Pick<DB, "naklady">) {
  return bytNaklady(b, db).celkem;
}

/**
 * Návrh dalšího prodeje bytu: cena = náklady + 30–40 % (střed 35 %), nejvýš odhad banky.
 * Kupce: klient s dost volným schváleným úvěrem; přednost mají ti bez bytu, pak nejmenší úvěr, který stačí (velké úvěry šetříme na dražší byty).
 */
/**
 * Který odhad teď platí: po rekonstrukci (když už reko běží nebo má náklady), jinak současný.
 * Rezerva = odhad − kolik byt stál současného majitele → kolik se dá ještě „flipnout“ dál.
 */
export function odhadBytu(b: Byt, db: Pick<DB, "naklady">) {
  const n = bytNaklady(b, db);
  const rekoBezi = n.reko > 0 || b.faze === "rekonstrukce" || (b.faze === "prodej" && (b.rozpocet_reko ?? 0) > 0);
  const platny = b.odhad_po_reko != null && (rekoBezi || b.odhad == null) ? b.odhad_po_reko : (b.odhad ?? null);
  const poReko = b.odhad_po_reko ?? null;
  const zaklad = n.celkem;
  return {
    platny, poReko, ted: b.odhad ?? null, rekoBezi, zaklad,
    rezerva: platny != null ? platny - zaklad : null,
    rezervaPoReko: poReko != null ? poReko - zaklad : null,
  };
}

/**
 * Návrh dalšího prodeje bytu: cena = náklady + 30–40 % (střed 35 %), nejvýš platný odhad (Valo).
 * Kupce: klient s dost volným schváleným úvěrem; přednost mají ti bez bytu, pak nejmenší úvěr, který stačí (velké úvěry šetříme na dražší byty).
 */
export function navrhProdeje(db: DB, b: Byt, marze = CIL_MARZE.stred) {
  const zaklad = nakupniZaklad(b, db);
  const o = odhadBytu(b, db);
  const cilova = zaokrouhli(zaklad * (1 + marze));
  const cena = o.platny != null ? Math.min(cilova, Math.floor(o.platny / 10_000) * 10_000) : cilova;
  const kupec = domluvenyKupec(b);
  const kandidati = db.klienti
    .filter((k) => k.id !== b.klient_id && k.faze !== "hotovo" && (!kupec || kupec.toLowerCase().includes(k.prijmeni.toLowerCase())))
    .map((k) => ({ k, s: klientStav(k, db) }))
    .filter((x) => x.s.zbyva >= cena)
    .sort((a, c) => (a.s.aktivni.length === 0 ? 0 : 1) - (c.s.aktivni.length === 0 ? 0 : 1) || a.s.zbyva - c.s.zbyva)
    .map((x) => ({ klient: x.k, zbyva: x.s.zbyva, poNakupu: x.s.zbyva - cena, volny: x.s.aktivni.length === 0 }));
  return {
    zaklad, cena, zisk: cena - zaklad, marze: zaklad > 0 ? (cena - zaklad) / zaklad : null,
    rozmezi: [zaokrouhli(zaklad * (1 + CIL_MARZE.min)), zaokrouhli(zaklad * (1 + CIL_MARZE.max))] as const,
    omezenoOdhadem: o.platny != null && cilova > o.platny,
    bezRezervy: o.rezerva != null && o.rezerva <= 0,
    // když reko ještě neběží, ale po ní je odhad vyšší
    poReko: !o.rekoBezi && o.poReko != null && o.platny != null && o.poReko > o.platny && o.poReko > zaklad ? Math.min(cilova, Math.floor(o.poReko / 10_000) * 10_000) : null,
    odhad: o,
    kandidati,
  };
}

/** Za kolik koupit nový byt, aby ho klient s volným úvěrem koupil s marží firmy 30–40 %. */
export function navrhNakupu(db: DB, marze = CIL_MARZE.stred) {
  return db.klienti
    .filter((k) => k.faze !== "hotovo")
    .map((k) => ({ k, s: klientStav(k, db) }))
    .filter((x) => x.s.zbyva >= 300_000)
    .map((x) => ({
      klient: x.k,
      zbyva: x.s.zbyva,
      volny: x.s.aktivni.length === 0,
      kupitDo: Math.floor(x.s.zbyva / (1 + marze) / 10_000) * 10_000,
      prodatZa: zaokrouhli(Math.floor(x.s.zbyva / (1 + marze) / 10_000) * 10_000 * (1 + marze)),
    }))
    .sort((a, b) => Number(b.volny) - Number(a.volny) || b.zbyva - a.zbyva);
}

/** Pro konkrétní nákupní cenu: za kolik prodat a kdo to může koupit. */
export function planNovehoBytu(db: DB, nakup: number, marze = CIL_MARZE.stred) {
  const fiktivni = { id: "__novy__", nazev: null, adresa: null, mesto: null, dispozice: null, faze: "rezervace", faze_od: null, financovani: "investori", klient_id: null,
    kupce_nasla_firma: false, kupni_cena: nakup, ostatni_naklady: 0, rozpocet_reko: null, predpokladana_cena: null, prodejni_cena: null, datum_koupe: null,
    datum_prodeje: null, stitky: [], poznamky: null, created_at: "" } as Byt;
  return navrhProdeje(db, fiktivni, marze);
}

export interface Tah {
  uroven: "akce" | "tip";
  text: string;
  bytId?: string;
  klientId?: string;
}

/** Doporučené tahy pro tabuli Obchody. */
export function doporuceneTahy(db: DB): Tah[] {
  const out: Tah[] = [];
  // úvěr každého klienta se rozděluje postupně (jeden klient = jeden byt v návrhu), dražší byty první
  const pouzito = new Set<string>();
  const byty = db.byty
    .filter((b) => jeAktivni(b) && ["koupeno", "rekonstrukce", "prodej", "rezervace"].includes(b.faze))
    .map((b) => ({ b, n: navrhProdeje(db, b) }))
    .sort((a, c) => c.n.cena - a.n.cena);
  for (const { b, n } of byty) {
    const vlastnik = b.klient_id ? db.klienti.find((k) => k.id === b.klient_id) : null;
    if (n.bezRezervy) {
      out.push({ uroven: "tip", bytId: b.id, text: `${nazevBytu(b)}: rezerva pod odhadem je vyčerpaná (odhad ${kcT(n.odhad.platny ?? 0)}, byt stál ${kcT(n.zaklad)}).${n.odhad.poReko && !n.odhad.rekoBezi && n.odhad.poReko > n.zaklad + 50_000 ? ` Po rekonstrukci odhad ${kcT(n.odhad.poReko)} – udělat reko.` : " Další flip až po novém odhadu (Valo), nebo prodej na trhu."}` });
      continue;
    }
    const k1 = n.kandidati.find((k) => !pouzito.has(k.klient.id));
    if (k1) pouzito.add(k1.klient.id);
    if (k1)
      out.push({ uroven: "akce", bytId: b.id, klientId: k1.klient.id,
        text: `${nazevBytu(b)} (${vlastnik ? jmenoKlienta(vlastnik) : "firma"}) → kupec ${jmenoKlienta(k1.klient)} za ${kcT(n.cena)} (+${Math.round((n.marze ?? 0) * 100)} %, zisk ${kcT(n.zisk)}). Z úvěru zbude ${kcT(k1.poNakupu)}.${n.omezenoOdhadem ? " Cena je omezená odhadem." : ""}${n.poReko ? ` Po rekonstrukci až ${kcT(n.poReko)}.` : ""}` });
    else if (n.cena > 0)
      out.push({ uroven: "tip", bytId: b.id, text: `${nazevBytu(b)}: nikdo nemá volný úvěr ${kcT(n.cena)}. Vyřídit úvěr dalšímu klientovi, nebo prodat mimo.` });
  }
  for (const x of navrhNakupu(db).filter((x) => x.volny && !pouzito.has(x.klient.id)).slice(0, 4))
    out.push({ uroven: "tip", klientId: x.klient.id, text: `${jmenoKlienta(x.klient)}: volný úvěr ${kcT(x.zbyva)} → kup byt do ${kcT(x.kupitDo)} a prodej ho tomuto klientovi za ~${kcT(x.prodatZa)}.` });
  return out;
}


// ---------- Jeden fyzický byt = řetěz záznamů (každý prodej klientovi založí záznam nového majitele) ----------

export const nasledovnik = (db: Pick<DB, "byty">, b: Byt) => db.byty.find((x) => x.predchozi_id === b.id) ?? null;

/** Celý řetěz od prvního majitele po aktuálního. */
export function retezBytu(db: Pick<DB, "byty">, b: Byt): Byt[] {
  let prvni = b;
  const videno = new Set<string>([b.id]);
  while (prvni.predchozi_id) {
    const p = db.byty.find((x) => x.id === prvni.predchozi_id);
    if (!p || videno.has(p.id)) break;
    videno.add(p.id);
    prvni = p;
  }
  const out = [prvni];
  let dalsi = nasledovnik(db, prvni);
  while (dalsi && !out.includes(dalsi)) {
    out.push(dalsi);
    dalsi = nasledovnik(db, dalsi);
  }
  return out;
}

/** Aktuální záznam každého fyzického bytu (ten, který už nemá nástupce). */
export function aktualniByty(db: Pick<DB, "byty">): Byt[] {
  const maNastupce = new Set(db.byty.map((b) => b.predchozi_id).filter(Boolean) as string[]);
  return db.byty.filter((b) => !maNastupce.has(b.id));
}

export interface Udalost {
  datum: string;
  typ: "koupe" | "prodej" | "reko" | "faze";
  text: string;
  detail?: string;
  bytId: string;
}

/** Co se s bytem dělo – pro historii v detailu bytu. */
export function udalostiBytu(db: DB, b: Byt): Udalost[] {
  const out: Udalost[] = [];
  const kdo = (x: Byt) => {
    if (x.financovani === "klient" && x.klient_id) {
      const k = db.klienti.find((y) => y.id === x.klient_id);
      return k ? jmenoKlienta(k) : "klient";
    }
    return "Firma";
  };
  const retez = retezBytu(db, b);
  retez.forEach((r, i) => {
    if (i === 0)
      out.push({ datum: r.datum_koupe ?? denPraha(r.created_at), typ: "koupe", bytId: r.id, text: `Koupě: ${kdo(r)} za ${kcT(r.kupni_cena ?? 0)}`, detail: r.ostatni_naklady ? `+ poplatky ${kcT(r.ostatni_naklady)}` : undefined });
    for (const n of db.naklady.filter((x) => x.byt_id === r.id))
      out.push({ datum: n.datum ?? denPraha(r.created_at), typ: "reko", bytId: r.id, text: `Rekonstrukce: ${n.popis} – ${kcT(n.castka)}`, detail: n.dodavatel ?? undefined });
    for (const h of db.historie ?? [])
      if (h.typ === "faze" && h.data.byt_id === r.id) {
        const z = h.data.z, na = h.data.na;
        out.push({ datum: denPraha(h.created_at), typ: "faze", bytId: r.id, text: `Fáze: ${fazeNazev(z)} → ${fazeNazev(na)}` });
      }
    if (r.faze === "prodano" && r.prodejni_cena != null) {
      const dalsi = retez[i + 1];
      const komu = dalsi ? kdo(dalsi) : "mimo naše klienty";
      const z = bytZisk(r, db).zisk ?? 0;
      let detail: string;
      if (r.financovani === "klient") {
        const f = klientskyFlip(r, db);
        detail = `zisk ${kcT(z)}: ${kdo(r)} ${kcT(f.klientovi ?? 0)}, firma ${kcT(f.poplatek ?? 0)}${f.rucne && r.vyplaceno_klientovi ? " (vyplaceno)" : ""}`;
      } else {
        const rz = bytRozdeleni(r, db);
        detail = rz.radky.length ? `zisk ${kcT(z)}: firma ${kcT(rz.firmaZisk ?? 0)}, investoři ${kcT(z - (rz.firmaZisk ?? 0))}` : `marže firmy ${kcT(z)}`;
      }
      out.push({ datum: r.datum_prodeje ?? (dalsi?.datum_koupe ?? (dalsi ? denPraha(dalsi.created_at) : undefined) ?? denPraha(r.created_at)), typ: "prodej", bytId: r.id, text: `Prodej: ${kdo(r)} → ${komu} za ${kcT(r.prodejni_cena)}`, detail });
    }
  });
  const poradi = { koupe: 0, reko: 1, faze: 2, prodej: 3 };
  return out.sort((a, c) => a.datum.localeCompare(c.datum) || poradi[a.typ] - poradi[c.typ]);
}

const FAZE_N: Record<string, string> = { hledani: "Hledá se byt", sporime: "Šetříme na byt", rezervace: "Rezervováno", koupeno: "Koupeno", rekonstrukce: "Rekonstrukce", prodej: "V prodeji", prodano: "Prodáno" };
const fazeNazev = (f: string) => FAZE_N[f] ?? f;
