import type { Field } from "./FormDialog";
import { BYT_FAZE, INVESTOR_FAZE, KLIENT_FAZE, UCEL_NAZEV, UVER_STAV, type Byt, type DB, type Investor, type Klient, type Partner } from "@/lib/types";
import { dnes, jmenoInvestora, jmenoKlienta, nazevBytu } from "@/lib/calc";
import { castkaOdmeny } from "@/lib/partneri";
import { kc, parseCastka } from "@/lib/format";

export function vsechnyStitky(rows: { stitky: string[] }[]): string[] {
  const m = new Map<string, number>();
  for (const r of rows) for (const s of r.stitky ?? []) m.set(s, (m.get(s) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
}

export const novyInvestor = (): Partial<Investor> => ({
  je_firma: false, typ: "fo", jmeno: "", prijmeni: "", delka_mesice: 24, ocekavany_vynos: 20, ucel: "oboje",
  faze: "novy", stitky: [], datum_smlouvy: dnes(),
});

/** Krátký formulář nového investora: jen to hlavní + kolik vložil. Zbytek se doplní v „Upravit“. */
export const novyInvestorKratce = (): Record<string, unknown> => ({ typ: "fo", jmeno: "", prijmeni: "", vklad: null, datum_vkladu: dnes(), ocekavany_vynos: 20, ucel: "oboje" });

export function novyInvestorFields(v: Record<string, unknown>): Field[] {
  return [
    { key: "typ", label: "Kdo investuje", type: "select", full: true, options: [{ value: "fo", label: "Člověk" }, { value: "po", label: "Firma" }] },
    ...(v.typ === "po"
      ? ([
          { key: "nazev_firmy", label: "Název firmy", type: "text", required: true },
          { key: "ico", label: "IČO", type: "text" },
        ] as Field[])
      : ([
          { key: "jmeno", label: "Jméno", type: "text", required: true },
          { key: "prijmeni", label: "Příjmení", type: "text", required: true },
        ] as Field[])),
    { key: "telefon", label: "Telefon", type: "tel", placeholder: "+420…" },
    { key: "email", label: "E-mail", type: "email" },
    { key: "vklad", label: "Kolik investoval", type: "money", velke: true, full: true, help: "Zapíše se jako vklad. Když ještě nic neposlal, nech prázdné." },
    ...(v.vklad ? ([{ key: "datum_vkladu", label: "Kdy poslal peníze", type: "date", help: "Od tohoto dne běží jeho období." }] as Field[]) : []),
    { key: "ocekavany_vynos", label: "Výnos dle smlouvy", type: "number", suffix: "% p.a.", placeholder: "20" },
    { key: "ucel", label: "Na co smí jít jeho peníze", type: "select", full: true, options: [
      { value: "oboje", label: "Byt i reko" },
      { value: "byt", label: "Jen na byt" },
      { value: "reko", label: "Jen na reko" },
    ] },
  ];
}

/** Z krátkého formuláře: investor (s rozumnými výchozími hodnotami) a případný první vklad. */
export function novyInvestorZFormulare(v: Record<string, unknown>, den: string): { investor: Partial<Investor>; vklad: { castka: number; datum: string } | null } {
  const { vklad: castka, datum_vkladu, ...zbytek } = v;
  const datum = (datum_vkladu as string) || den;
  const ma = typeof castka === "number" && castka > 0;
  return {
    investor: {
      ...novyInvestor(),
      ...(zbytek as Partial<Investor>),
      typ: (zbytek.typ as Investor["typ"]) ?? "fo",
      jmeno: (zbytek.jmeno as string) ?? "",
      prijmeni: (zbytek.prijmeni as string) ?? "",
      ocekavany_vynos: (zbytek.ocekavany_vynos as number | null) ?? 20,
      ucel: (zbytek.ucel as Investor["ucel"]) ?? "oboje",
      faze: ma ? "ceka" : "novy",
      datum_smlouvy: ma ? datum : den,
    },
    vklad: ma ? { castka: castka as number, datum } : null,
  };
}

export function investorFields(db: DB) {
  return (v: Record<string, unknown>): Field[] => [
    { key: "s1", type: "section", label: "Kdo to je" },
    { key: "typ", label: "Typ", type: "select", karty: true, options: [
      { value: "fo", label: "Fyzická osoba", popis: "člověk – jméno, rodné číslo" },
      { value: "po", label: "Firma", popis: "s.r.o., a.s. – IČO, jednatel" },
    ] },
    ...(v.typ === "po"
      ? ([
          { key: "nazev_firmy", label: "Název firmy", type: "text", required: true, full: true },
          { key: "ico", label: "IČO", type: "text", tretina: true },
          { key: "dic", label: "DIČ", type: "text", tretina: true },
          { key: "titul", label: "Titul", type: "text", tretina: true },
          { key: "jmeno", label: "Jméno jednatele", type: "text" },
          { key: "prijmeni", label: "Příjmení jednatele", type: "text" },
        ] as Field[])
      : ([
          { key: "jmeno", label: "Jméno", type: "text", required: true },
          { key: "prijmeni", label: "Příjmení", type: "text", required: true },
          { key: "titul", label: "Titul", type: "text", tretina: true },
          { key: "datum_narozeni", label: "Datum narození", type: "date", tretina: true },
          { key: "cislo_op", label: "Číslo OP", type: "text", tretina: true },
          { key: "rodne_cislo", label: "Rodné číslo", type: "text", placeholder: "000000/0000" },
        ] as Field[])),
    { key: "s2", type: "section", label: "Kontakt" },
    { key: "telefon", label: "Telefon", type: "tel", placeholder: "+420…" },
    { key: "email", label: "E-mail", type: "email" },
    { key: "ulice", label: "Ulice a č. p.", type: "text", full: true },
    { key: "mesto", label: "Město", type: "text" },
    { key: "psc", label: "PSČ", type: "text" },
    { key: "cislo_uctu", label: "Číslo účtu pro výplaty", type: "text", full: true, placeholder: "123456789/0800" },
    { key: "s3", type: "section", label: "Smlouva" },
    { key: "cislo_smlouvy", label: "Číslo smlouvy", type: "text" },
    { key: "datum_smlouvy", label: "Datum smlouvy", type: "date", help: "Od něj běží investiční období." },
    { key: "ocekavany_vynos", label: "Předpokládaný výnos", type: "number", suffix: "% p.a.", placeholder: "20" },
    { key: "delka_mesice", label: "Délka období", type: "number", suffix: "měs.", placeholder: "24" },
    { key: "ucel", label: "Na co smí jít jeho peníze", type: "select", karty: true, options: [
      { value: "oboje", label: "Byt i reko", popis: "kamkoli" },
      { value: "byt", label: "Jen na byt", popis: "koupě bytů" },
      { value: "reko", label: "Jen na reko", popis: "rekonstrukce" },
    ] },
    { key: "s4", type: "section", label: "Stav a poznámky" },
    { key: "faze", label: "Fáze", type: "select", options: INVESTOR_FAZE.map((f) => ({ value: f.id, label: f.nazev, barva: f.barva })) },
    { key: "je_firma", label: "Je to vlastní kapitál firmy", type: "switch", full: true },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.investori) },
    { key: "poznamky", label: "Poznámky", type: "textarea" },
  ];
}

export const pohybFields: Field[] = [
  { key: "typ", label: "Co se stalo", type: "select", karty: true, options: [
    { value: "vklad", label: "Vklad", popis: "poslal peníze do poolu", barva: "#16a34a" },
    { value: "vyplata", label: "Výplata zisku", popis: "vyplatili jsme mu zisk", barva: "#db2777" },
    { value: "vyber", label: "Výběr kapitálu", popis: "vybral si vložené peníze", barva: "#d97706" },
  ] },
  { key: "castka", label: "Částka", type: "money", required: true, velke: true, full: true },
  { key: "datum", label: "Datum", type: "date" },
  { key: "poznamka", label: "Poznámka", type: "text", placeholder: "nepovinné" },
];

export const novyByt = (p: Partial<Byt> = {}): Partial<Byt> => ({
  faze: "hledani", financovani: "investori", kupce_nasla_firma: false, stitky: [], faze_od: dnes(), ...p,
});

export function bytFields(db: DB) {
  return (v: Record<string, unknown>): Field[] => [
    { key: "s1", type: "section", label: "Byt" },
    { key: "nazev", label: "Název", type: "text", full: true, placeholder: "např. Krupka 3" },
    { key: "adresa", label: "Adresa", type: "text", full: true },
    { key: "mesto", label: "Město", type: "text" },
    { key: "dispozice", label: "Dispozice", type: "text", placeholder: "2+1" },
    { key: "faze", label: "Fáze", type: "select", options: BYT_FAZE.map((f) => ({ value: f.id, label: f.nazev, barva: f.barva })) },
    { key: "s2", type: "section", label: "Kdo ho vlastní" },
    { key: "financovani", label: "Majitel", type: "select", karty: true, options: [
      { value: "investori", label: "Firma", popis: "z peněz firmy / investorů" },
      { value: "klient", label: "Úvěrový klient", popis: "na svou hypotéku" },
    ] },
    ...(v.financovani === "klient"
      ? ([
          { key: "klient_id", label: "Který klient", type: "select", dropdown: true, full: true, options: db.klienti.map((k) => ({ value: k.id, label: `${k.jmeno} ${k.prijmeni}` })) },
          { key: "vyplata_klientovi", label: "Při prodeji vyplatit klientovi", type: "money", help: "Prázdné = pravidlo 25/35 %. Vyplněné = zbytek zisku je firmy." },
          { key: "kupce_nasla_firma", label: "Kupce najdeme my (35 %)", type: "switch", help: "Jen pro pravidlo 25/35 %." },
        ] as Field[])
      : []),
    { key: "s3", type: "section", label: "Peníze" },
    { key: "kupni_cena", label: "Kupní cena", type: "money", velke: true },
    { key: "ostatni_naklady", label: "Poplatky", type: "money", help: "daň, provize, notář" },
    { key: "rozpocet_reko", label: "Rozpočet rekonstrukce", type: "money" },
    { key: "predpokladana_cena", label: "Plánovaná prodejní cena", type: "money" },
    { key: "odhad", label: "Odhad teď (Valo)", type: "money" },
    { key: "odhad_po_reko", label: "Odhad po rekonstrukci", type: "money" },
    { key: "prodejni_cena", label: "Skutečná prodejní cena", type: "money", help: "až po prodeji" },
    { key: "s4", type: "section", label: "Data a poznámky" },
    { key: "datum_koupe", label: "Datum koupě", type: "date" },
    { key: "datum_prodeje", label: "Datum prodeje", type: "date" },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.byty) },
    { key: "poznamky", label: "Poznámky", type: "textarea" },
  ];
}

export const nakladFields: Field[] = [
  { key: "popis", label: "Co se dělalo", type: "text", required: true, full: true, placeholder: "Koupelna, elektro, podlahy…" },
  { key: "castka", label: "Částka", type: "money", required: true, velke: true },
  { key: "datum", label: "Datum", type: "date" },
  { key: "dodavatel", label: "Dodavatel", type: "text", full: true, placeholder: "nepovinné" },
];

export const novyKlient = (): Partial<Klient> => ({ jmeno: "", prijmeni: "", faze: "novy", stitky: [] });

export function klientFields(db: DB): Field[] {
  return [
    { key: "s1", type: "section", label: "Kdo to je" },
    { key: "jmeno", label: "Jméno", type: "text", required: true },
    { key: "prijmeni", label: "Příjmení", type: "text", required: true },
    { key: "datum_narozeni", label: "Datum narození", type: "date" },
    { key: "rodne_cislo", label: "Rodné číslo", type: "text", placeholder: "000000/0000" },
    { key: "s2", type: "section", label: "Kontakt" },
    { key: "telefon", label: "Telefon", type: "tel", placeholder: "+420…" },
    { key: "email", label: "E-mail", type: "email" },
    { key: "ulice", label: "Ulice a č. p.", type: "text", full: true },
    { key: "mesto", label: "Město", type: "text" },
    { key: "psc", label: "PSČ", type: "text" },
    { key: "s3", type: "section", label: "Stav" },
    { key: "faze", label: "Fáze", type: "select", options: KLIENT_FAZE.map((f) => ({ value: f.id, label: f.nazev, barva: f.barva })), help: "Úvěry (i víc) přidáš v detailu klienta." },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.klienti) },
    { key: "poznamky", label: "Poznámky", type: "textarea" },
  ];
}

export const novyPartner = (): Partial<Partner> => ({ jmeno: "", prijmeni: "", stitky: [] });

export function partnerFields(db: DB): Field[] {
  return [
    { key: "s1", type: "section", label: "Kdo to je" },
    { key: "jmeno", label: "Jméno", type: "text", required: true },
    { key: "prijmeni", label: "Příjmení", type: "text" },
    { key: "nazev_firmy", label: "Firma", type: "text", placeholder: "na kterou se kupují byty / přes kterou fakturuje" },
    { key: "ico", label: "IČO", type: "text" },
    { key: "s2", type: "section", label: "Kontakt" },
    { key: "telefon", label: "Telefon", type: "tel", placeholder: "+420…" },
    { key: "email", label: "E-mail", type: "email" },
    { key: "s3", type: "section", label: "Ostatní" },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.partneri) },
    { key: "poznamky", label: "Poznámky", type: "textarea", placeholder: "např. jakou odměnu má domluvenou" },
  ];
}

/** Formulář odměny: za co (byt / přivedený člověk) a buď pevná částka, nebo % ze základu. */
export function odmenaFields(db: DB, partnerId: string) {
  const za = [
    { value: "", label: "Nic konkrétního" },
    ...db.byty.filter((b) => b.partner_id === partnerId).map((b) => ({ value: `byt:${b.id}`, label: `Byt: ${nazevBytu(b)}` })),
    ...db.investori.filter((i) => i.partner_id === partnerId).map((i) => ({ value: `investor:${i.id}`, label: `Investor: ${jmenoInvestora(i)}` })),
    ...db.klienti.filter((k) => k.partner_id === partnerId).map((k) => ({ value: `klient:${k.id}`, label: `Klient: ${jmenoKlienta(k)}` })),
  ];
  return (v: Record<string, unknown>): Field[] => [
    { key: "popis", label: "Za co", type: "text", required: true, full: true, placeholder: "např. Nákup bytu Most na jeho firmu" },
    { key: "za", label: "Obchod", type: "select", dropdown: true, options: za, help: "Byty a lidi k partnerovi přiřadíš v jeho detailu." },
    { key: "datum", label: "Datum obchodu", type: "date" },
    { key: "zpusob", label: "Jak se počítá", type: "select", options: [{ value: "castka", label: "Pevná částka" }, { value: "procento", label: "Procento" }] },
    ...(v.zpusob === "procento"
      ? ([
          { key: "zaklad", label: "Základ", type: "money", required: true, help: "z čeho se % počítá (kupní cena, zisk…)" },
          {
            key: "procento", label: "Procento", type: "number", required: true, suffix: "%",
            help: (() => {
              const zaklad = parseCastka(String(v.zaklad ?? ""));
              const procento = parseCastka(String(v.procento ?? ""));
              return zaklad != null && procento != null ? `Odměna = ${kc(castkaOdmeny({ castka: 0, zaklad, procento }))}` : undefined;
            })(),
          },
        ] as Field[])
      : ([{ key: "castka", label: "Odměna", type: "money", required: true, velke: true }] as Field[])),
    { key: "vyplaceno", label: "Už vyplaceno", type: "switch" },
    ...(v.vyplaceno ? ([{ key: "datum_vyplaty", label: "Datum výplaty", type: "date" }] as Field[]) : []),
    { key: "poznamka", label: "Poznámka (jen pro tebe)", type: "text", full: true, placeholder: "nepovinné" },
  ];
}

/** Odstraní z hodnot formuláře sekce a pomocná pole. */
export function ocistit<T>(v: Record<string, unknown>): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) if (!/^s\d$/.test(k)) out[k] = x;
  return out as Partial<T>;
}

export const uverFields: Field[] = [
  { key: "stav", label: "Stav úvěru", type: "select", karty: true, options: UVER_STAV.map((u) => ({ value: u.id, label: u.nazev, barva: u.barva, popis: u.id === "ceka" ? "podáno, čekáme na banku" : u.id === "schvalen" ? "dá se použít na byt" : "banka zamítla" })) },
  { key: "castka", label: "Výše úvěru", type: "money", required: true, velke: true },
  { key: "banka", label: "Banka", type: "text", placeholder: "ČS, ČSOB, Hypoteční…" },
  { key: "datum", label: "Datum (podání / schválení)", type: "date" },
  { key: "poznamka", label: "Poznámka", type: "text", placeholder: "nepovinné" },
];
