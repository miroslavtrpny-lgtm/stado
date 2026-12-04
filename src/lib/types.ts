// Datový model aplikace Stádo. Názvy polí = názvy sloupců v Supabase (supabase/schema.sql).

export type Ucel = "byt" | "reko" | "oboje";

export type InvestorFaze = "novy" | "ceka" | "sporime" | "investovano" | "rozhodnuti" | "ukonceno";

export interface Investor {
  id: string;
  je_firma: boolean; // vlastní kapitál firmy, počítá se stejně jako investor
  typ: "fo" | "po"; // fyzická / právnická osoba
  titul: string | null;
  jmeno: string;
  prijmeni: string;
  nazev_firmy: string | null;
  ico: string | null;
  dic: string | null;
  rodne_cislo: string | null;
  datum_narozeni: string | null;
  cislo_op: string | null;
  ulice: string | null;
  mesto: string | null;
  psc: string | null;
  email: string | null;
  telefon: string | null;
  cislo_uctu: string | null;
  cislo_smlouvy: string | null;
  datum_smlouvy: string | null;
  ocekavany_vynos: number | null; // % p.a. dle smlouvy (předpoklad, např. 20)
  delka_mesice: number; // délka investičního období (standardně 24)
  ucel: Ucel; // na co smí jít jeho peníze
  faze: InvestorFaze;
  stitky: string[];
  poznamky: string | null;
  kun?: string | null; // vzhled koně v Dostizích
  partner_id?: string | null; // kterého partnera přivedl
  created_at: string;
}

export type PohybTyp = "vklad" | "vyber" | "vyplata";

export interface Pohyb {
  id: string;
  investor_id: string;
  datum: string;
  typ: PohybTyp; // vklad kapitálu / výběr kapitálu / výplata dividend
  castka: number;
  poznamka: string | null;
  created_at: string;
}

export type BytFaze = "hledani" | "sporime" | "rezervace" | "koupeno" | "rekonstrukce" | "prodej" | "prodano";

export interface Byt {
  id: string;
  nazev: string | null;
  adresa: string | null;
  mesto: string | null;
  dispozice: string | null;
  faze: BytFaze;
  faze_od: string | null; // od kdy je v aktuální fázi
  financovani: "investori" | "klient";
  klient_id: string | null;
  kupce_nasla_firma: boolean; // u klientských flipů: 35 % místo 25 %
  kupni_cena: number | null;
  ostatni_naklady: number | null; // daň, provize, notář, poplatky
  rozpocet_reko: number | null;
  predpokladana_cena: number | null;
  odhad?: number | null; // odhad (Valo) v současném stavu – strop ceny pro dalšího klienta
  odhad_po_reko?: number | null; // odhad po rekonstrukci – platí, když je reko hotová / probíhá
  vyplata_klientovi?: number | null; // kolik ze zisku jde prodávajícímu klientovi (zbytek firmě); null = pravidlo 25/35 %
  vyplaceno_klientovi?: boolean | null; // klientovi už vyplaceno
  partner_id?: string | null; // koupeno na firmu partnera
  predchozi_id?: string | null; // z jakého bytu (předchozí majitel) tento vznikl – řetěz prodejů
  prodejni_cena: number | null;
  datum_koupe: string | null;
  datum_prodeje: string | null;
  stitky: string[];
  poznamky: string | null;
  created_at: string;
}

export interface Naklad {
  id: string;
  byt_id: string;
  popis: string;
  castka: number;
  datum: string | null;
  dodavatel: string | null;
  created_at: string;
}

export interface Alokace {
  id: string;
  byt_id: string;
  investor_id: string;
  castka: number;
  ucel: "byt" | "reko";
  datum: string | null;
  created_at: string;
}

export type KlientFaze = "novy" | "vyrizuje_uver" | "uver_schvalen" | "hleda_byt" | "flipuje" | "hotovo";

export interface Klient {
  id: string;
  jmeno: string;
  prijmeni: string;
  rodne_cislo: string | null;
  datum_narozeni: string | null;
  ulice: string | null;
  mesto: string | null;
  psc: string | null;
  email: string | null;
  telefon: string | null;
  banka: string | null;
  vyse_uveru: number | null; // staré pole – nově se počítá z tabulky uvery
  datum_schvaleni: string | null;
  faze: KlientFaze;
  stitky: string[];
  poznamky: string | null;
  kun?: string | null; // vzhled koně v Dostizích
  partner_id?: string | null; // kterého partnera přivedl
  created_at: string;
}

export type UverStav = "ceka" | "schvalen" | "zamitnut";

export interface Uver {
  id: string;
  klient_id: string;
  banka: string | null;
  castka: number;
  stav: UverStav;
  datum: string | null; // podání / schválení
  poznamka: string | null;
  created_at: string;
}

export const UVER_STAV: { id: UverStav; nazev: string; barva: string }[] = [
  { id: "ceka", nazev: "Čeká se", barva: "#d97706" },
  { id: "schvalen", nazev: "Schválen", barva: "#16a34a" },
  { id: "zamitnut", nazev: "Zamítnut", barva: "#dc2626" },
];

/** Záznam o prodeji – podle něj jde prodej vrátit (krok zpět). */
export interface HistorieProdej {
  id: string;
  typ: "prodej";
  data: {
    byt_id: string;
    novy_byt_id: string | null;
    kupec_id: string | null;
    kupec_faze_pred: string | null;
    pred: Partial<Byt>; // jak byt vypadal před prodejem
    popis: string;
  };
  vraceno: boolean;
  created_at: string;
}
export interface HistorieFaze {
  id: string;
  typ: "faze";
  data: { byt_id: string; z: string; na: string };
  vraceno: boolean;
  created_at: string;
}
export interface HistorieNovy {
  id: string;
  typ: "novy";
  data: { byt_id: string; popis: string };
  vraceno: boolean;
  created_at: string;
}
export type Historie = HistorieProdej | HistorieFaze | HistorieNovy;

export interface Nastaveni { id: string; klic: string; hodnota: string; created_at: string }

// ---------- Partneři ----------

/** Člověk / firma, se kterou spolupracujeme: kupují se na ni byty nebo nám dohazuje lidi – a bere za to odměnu. */
export interface Partner {
  id: string;
  jmeno: string;
  prijmeni: string;
  nazev_firmy: string | null;
  ico: string | null;
  email: string | null;
  telefon: string | null;
  stitky: string[];
  poznamky: string | null;
  kun?: string | null;
  created_at: string;
}

/** Odměna partnerovi za jeden obchod (byt / přivedeného člověka); částka pevně, nebo % ze základu. */
export interface Odmena {
  id: string;
  partner_id: string;
  popis: string;
  byt_id: string | null;
  investor_id: string | null;
  klient_id: string | null;
  zaklad: number | null; // z čeho se počítá % (např. zisk z bytu)
  procento: number | null;
  castka: number; // výsledná částka (u % dopočítaná)
  datum: string | null;
  vyplaceno: boolean;
  datum_vyplaty: string | null;
  poznamka: string | null;
  created_at: string;
}

export interface DB {
  partneri: Partner[];
  odmeny: Odmena[];
  historie: Historie[];
  ukoly: Ukol[];
  nastaveni: Nastaveni[];
  investori: Investor[];
  pohyby: Pohyb[];
  byty: Byt[];
  naklady: Naklad[];
  alokace: Alokace[];
  klienti: Klient[];
  uvery: Uver[];
}

export type Tabulka = keyof DB;

export const BYT_FAZE: { id: BytFaze; nazev: string; barva: string }[] = [
  { id: "hledani", nazev: "Hledá se byt", barva: "#64748b" },
  { id: "sporime", nazev: "Šetříme na byt", barva: "#a16207" },
  { id: "rezervace", nazev: "Rezervováno", barva: "#7c3aed" },
  { id: "koupeno", nazev: "Koupeno", barva: "#2563eb" },
  { id: "rekonstrukce", nazev: "Rekonstrukce", barva: "#ea580c" },
  { id: "prodej", nazev: "V prodeji", barva: "#0891b2" },
  { id: "prodano", nazev: "Prodáno", barva: "#16a34a" },
];

export const INVESTOR_FAZE: { id: InvestorFaze; nazev: string; barva: string }[] = [
  { id: "novy", nazev: "Nový / jednáme", barva: "#64748b" },
  { id: "ceka", nazev: "Čeká na byt", barva: "#a16207" },
  { id: "sporime", nazev: "Šetříme na byt", barva: "#7c3aed" },
  { id: "investovano", nazev: "Investováno", barva: "#2563eb" },
  { id: "rozhodnuti", nazev: "Konec období – rozhodnutí", barva: "#ea580c" },
  { id: "ukonceno", nazev: "Ukončeno", barva: "#16a34a" },
];

export const KLIENT_FAZE: { id: KlientFaze; nazev: string; barva: string }[] = [
  { id: "novy", nazev: "Nový zájemce", barva: "#64748b" },
  { id: "vyrizuje_uver", nazev: "Vyřizuje se úvěr", barva: "#a16207" },
  { id: "uver_schvalen", nazev: "Úvěr schválen", barva: "#7c3aed" },
  { id: "hleda_byt", nazev: "Hledáme mu byt", barva: "#2563eb" },
  { id: "flipuje", nazev: "Flipuje", barva: "#ea580c" },
  { id: "hotovo", nazev: "Hotovo", barva: "#16a34a" },
];

export const UCEL_NAZEV: Record<Ucel, string> = {
  byt: "Jen na byt",
  reko: "Jen na rekonstrukci",
  oboje: "Byt i rekonstrukce",
};

export const STITEK_BARVY = ["#2563eb", "#16a34a", "#ea580c", "#7c3aed", "#db2777", "#0891b2", "#a16207", "#dc2626"];

export function barvaStitku(text: string): string {
  let h = 0;
  for (const ch of text.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return STITEK_BARVY[h % STITEK_BARVY.length];
}


// ---------- Účty a úkoly ----------

export type UkolStav = "otevreno" | "odevzdano" | "splneno" | "vraceno";

export interface Ukol {
  id: string;
  nazev: string;
  popis: string | null;
  investor_id: string | null;
  klient_id: string | null;
  partner_id?: string | null;
  termin: string | null; // datum, nepovinné
  body: number;
  stav: UkolStav;
  odevzdano_at: string | null;
  poznamka_resitele: string | null;
  potvrzeno_at: string | null;
  ziskane_body: number | null;
  poznamka_admina: string | null;
  created_at: string;
}

export interface Profil {
  user_id: string;
  role: "admin" | "clen";
  investor_id: string | null;
  klient_id: string | null;
  partner_id?: string | null;
  jmeno_uctu: string;
  aktivni: boolean;
  created_at: string;
}
