import type { Field } from "./FormDialog";
import { BYT_FAZE, INVESTOR_FAZE, KLIENT_FAZE, UCEL_NAZEV, UVER_STAV, type Byt, type DB, type Investor, type Klient } from "@/lib/types";
import { dnes } from "@/lib/calc";

export function vsechnyStitky(rows: { stitky: string[] }[]): string[] {
  const m = new Map<string, number>();
  for (const r of rows) for (const s of r.stitky ?? []) m.set(s, (m.get(s) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
}

export const novyInvestor = (): Partial<Investor> => ({
  je_firma: false, typ: "fo", jmeno: "", prijmeni: "", delka_mesice: 24, ocekavany_vynos: 20, ucel: "oboje",
  faze: "novy", stitky: [], datum_smlouvy: dnes(),
});

export function investorFields(db: DB) {
  return (v: Record<string, unknown>): Field[] => [
    { key: "s1", type: "section", label: "Osoba" },
    { key: "typ", label: "Typ", type: "select", options: [{ value: "fo", label: "Fyzická osoba" }, { value: "po", label: "Firma (právnická osoba)" }] },
    { key: "titul", label: "Titul", type: "text" },
    ...(v.typ === "po"
      ? ([
          { key: "nazev_firmy", label: "Název firmy", type: "text", required: true },
          { key: "ico", label: "IČO", type: "text" },
          { key: "dic", label: "DIČ", type: "text" },
          { key: "jmeno", label: "Jméno jednatele", type: "text" },
          { key: "prijmeni", label: "Příjmení jednatele", type: "text" },
        ] as Field[])
      : ([
          { key: "jmeno", label: "Jméno", type: "text", required: true },
          { key: "prijmeni", label: "Příjmení", type: "text", required: true },
          { key: "rodne_cislo", label: "Rodné číslo", type: "text", placeholder: "000000/0000" },
          { key: "datum_narozeni", label: "Datum narození", type: "date" },
          { key: "cislo_op", label: "Číslo OP", type: "text" },
        ] as Field[])),
    { key: "s2", type: "section", label: "Kontakt a adresa" },
    { key: "telefon", label: "Telefon", type: "tel" },
    { key: "email", label: "E-mail", type: "email" },
    { key: "ulice", label: "Ulice a č. p.", type: "text", full: true },
    { key: "mesto", label: "Město", type: "text" },
    { key: "psc", label: "PSČ", type: "text" },
    { key: "cislo_uctu", label: "Číslo účtu (pro výplaty)", type: "text", full: true },
    { key: "s3", type: "section", label: "Smlouva o zápůjčce" },
    { key: "cislo_smlouvy", label: "Číslo smlouvy", type: "text" },
    { key: "datum_smlouvy", label: "Datum smlouvy", type: "date", help: "Od něj se počítá investiční období." },
    { key: "ocekavany_vynos", label: "Předpokládaný výnos", type: "number", suffix: "% p.a." },
    { key: "delka_mesice", label: "Délka období", type: "number", suffix: "měs." },
    { key: "ucel", label: "Na co smí jít peníze", type: "select", options: Object.entries(UCEL_NAZEV).map(([value, label]) => ({ value, label })), full: true },
    { key: "s4", type: "section", label: "Evidence" },
    { key: "faze", label: "Fáze", type: "select", options: INVESTOR_FAZE.map((f) => ({ value: f.id, label: f.nazev })) },
    { key: "je_firma", label: "Vlastní kapitál firmy", type: "switch" },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.investori) },
    { key: "poznamky", label: "Poznámky", type: "textarea" },
  ];
}

export const pohybFields: Field[] = [
  { key: "typ", label: "Typ", type: "select", options: [
    { value: "vklad", label: "Vklad do poolu" },
    { value: "vyplata", label: "Výplata dividend / zisku" },
    { value: "vyber", label: "Výběr kapitálu" },
  ] },
  { key: "datum", label: "Datum", type: "date" },
  { key: "castka", label: "Částka", type: "money", required: true, full: true },
  { key: "poznamka", label: "Poznámka", type: "text", full: true },
];

export const novyByt = (p: Partial<Byt> = {}): Partial<Byt> => ({
  faze: "hledani", financovani: "investori", kupce_nasla_firma: false, stitky: [], faze_od: dnes(), ...p,
});

export function bytFields(db: DB) {
  return (v: Record<string, unknown>): Field[] => [
    { key: "nazev", label: "Pracovní název (nepovinné)", type: "text", full: true, placeholder: "např. Teplice – hledáme 2+1" },
    { key: "adresa", label: "Adresa", type: "text" },
    { key: "mesto", label: "Město", type: "text" },
    { key: "dispozice", label: "Dispozice", type: "text", placeholder: "2+1" },
    { key: "faze", label: "Fáze", type: "select", options: BYT_FAZE.map((f) => ({ value: f.id, label: f.nazev })) },
    { key: "financovani", label: "Financování", type: "select", options: [{ value: "investori", label: "Kapitál investorů (pool)" }, { value: "klient", label: "Úvěrový klient" }] },
    ...(v.financovani === "klient"
      ? ([
          { key: "klient_id", label: "Klient", type: "select", options: db.klienti.map((k) => ({ value: k.id, label: `${k.jmeno} ${k.prijmeni}` })) },
          { key: "kupce_nasla_firma", label: "Kupce najdeme my (35 % místo 25 %)", type: "switch", full: true, help: "Platí, jen když při prodeji nezadáš vlastní rozdělení." },
          { key: "vyplata_klientovi", label: "Ze zisku vyplatit klientovi", type: "money", help: "Prázdné = pravidlo 25/35 %. Vyplněné = firma bere zbytek." },
        ] as Field[])
      : []),
    { key: "s1", type: "section", label: "Čísla" },
    { key: "kupni_cena", label: "Kupní cena", type: "money" },
    { key: "ostatni_naklady", label: "Ostatní náklady", type: "money", help: "Daň, provize, notář, poplatky" },
    { key: "rozpocet_reko", label: "Rozpočet rekonstrukce", type: "money" },
    { key: "predpokladana_cena", label: "Předpokládaná prodejní cena", type: "money" },
    { key: "prodejni_cena", label: "Skutečná prodejní cena", type: "money" },
    { key: "odhad", label: "Odhad teď (Valo)", type: "money", help: "V současném stavu" },
    { key: "odhad_po_reko", label: "Odhad po rekonstrukci", type: "money", help: "Platí, jakmile reko běží / má náklady" },
    { key: "s2", type: "section", label: "Data" },
    { key: "datum_koupe", label: "Datum koupě", type: "date" },
    { key: "datum_prodeje", label: "Datum prodeje", type: "date" },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.byty) },
    { key: "poznamky", label: "Poznámky", type: "textarea" },
  ];
}

export const nakladFields: Field[] = [
  { key: "popis", label: "Položka", type: "text", required: true, full: true, placeholder: "Koupelna, elektro, podlahy…" },
  { key: "castka", label: "Částka", type: "money", required: true },
  { key: "datum", label: "Datum", type: "date" },
  { key: "dodavatel", label: "Dodavatel", type: "text", full: true },
];

export const novyKlient = (): Partial<Klient> => ({ jmeno: "", prijmeni: "", faze: "novy", stitky: [] });

export function klientFields(db: DB): Field[] {
  return [
    { key: "jmeno", label: "Jméno", type: "text", required: true },
    { key: "prijmeni", label: "Příjmení", type: "text", required: true },
    { key: "rodne_cislo", label: "Rodné číslo", type: "text" },
    { key: "datum_narozeni", label: "Datum narození", type: "date" },
    { key: "telefon", label: "Telefon", type: "tel" },
    { key: "email", label: "E-mail", type: "email" },
    { key: "ulice", label: "Ulice a č. p.", type: "text", full: true },
    { key: "mesto", label: "Město", type: "text" },
    { key: "psc", label: "PSČ", type: "text" },
    { key: "faze", label: "Fáze", type: "select", options: KLIENT_FAZE.map((f) => ({ value: f.id, label: f.nazev })), full: true, help: "Úvěry (i víc) přidáš v detailu klienta." },
    { key: "stitky", label: "Štítky", type: "tags", navrhy: vsechnyStitky(db.klienti) },
    { key: "poznamky", label: "Poznámky", type: "textarea" },
  ];
}

/** Odstraní z hodnot formuláře sekce a pomocná pole. */
export function ocistit<T>(v: Record<string, unknown>): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) if (!/^s\d$/.test(k)) out[k] = x;
  return out as Partial<T>;
}

export const uverFields: Field[] = [
  { key: "banka", label: "Banka", type: "text", placeholder: "Česká spořitelna, ČSOB, Hypoteční…" },
  { key: "castka", label: "Výše úvěru", type: "money", required: true },
  { key: "stav", label: "Stav", type: "select", options: UVER_STAV.map((u) => ({ value: u.id, label: u.nazev })) },
  { key: "datum", label: "Datum (podání / schválení)", type: "date" },
  { key: "poznamka", label: "Poznámka", type: "text", full: true },
];
