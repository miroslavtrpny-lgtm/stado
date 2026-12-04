// Úkoly: body za splnění, spolehlivost, zisk pro firmu po lidech a celkové skóre (čisté funkce).
import { bytRozdeleni, denPraha, dnyMezi, jeAktivni, klientskyFlip, nasledovnik } from "./calc";
import type { DB, Ukol } from "./types";

const den = (iso: string) => denPraha(iso); // termín platí do půlnoci pražského času

/** Odevzdáno nejpozději v den termínu (bez termínu = vždy včas). */
export function vcas(u: Pick<Ukol, "termin" | "odevzdano_at">): boolean {
  if (!u.termin || !u.odevzdano_at) return true;
  return den(u.odevzdano_at) <= u.termin;
}

/**
 * Body při potvrzení: před termínem +1 za každý den náskoku (max +50 %), v den termínu plné body,
 * po termínu −10 % za každý den zpoždění (min 0). Bez termínu plné body. Rozhoduje čas odevzdání.
 */
export function bodyZaUkol(u: Pick<Ukol, "body" | "termin" | "odevzdano_at">): number {
  if (!u.termin || !u.odevzdano_at) return u.body;
  const rozdil = dnyMezi(den(u.odevzdano_at), u.termin); // kladné = náskok
  if (rozdil > 0) return u.body + Math.min(rozdil, Math.floor(u.body * 0.5));
  if (rozdil === 0) return u.body;
  return Math.max(0, Math.round((u.body * (10 + rozdil)) / 10)); // celá čísla → bez chyb zaokrouhlení
}

export type Osoba = { typ: "investor" | "klient" | "partner"; id: string };

export const patriOsobe = (u: Pick<Ukol, "investor_id" | "klient_id" | "partner_id">, o: Osoba) =>
  o.typ === "investor" ? u.investor_id === o.id : o.typ === "klient" ? u.klient_id === o.id : u.partner_id === o.id;

export function statistikaUkolu(ukoly: Ukol[], osoba: Osoba, dnes: string) {
  const moje = ukoly.filter((u) => patriOsobe(u, osoba));
  const splnene = moje.filter((u) => u.stav === "splneno");
  const otevrene = moje.filter((u) => u.stav === "otevreno" || u.stav === "vraceno");
  const poTerminu = otevrene.filter((u) => u.termin != null && u.termin < dnes).length;
  const vcasPocet = splnene.filter(vcas).length;
  const jmenovatel = splnene.length + poTerminu;
  return {
    body: splnene.reduce((a, u) => a + (u.ziskane_body ?? 0), 0),
    splneno: splnene.length,
    vcas: vcasPocet,
    otevreno: otevrene.length,
    poTerminu,
    spolehlivost: jmenovatel ? vcasPocet / jmenovatel : null,
  };
}

/**
 * Komu se připíše zisk firmy z uskutečněných prodejů (každá koruna právě jednomu):
 * marže firemního bytu → kupující klient; podíl firmy z klientského prodeje → prodávající klient;
 * investorský byt prodaný mimo klienty → investoři poměrně podle částek; jinak nikomu.
 * Klíče: "investor:<id>" / "klient:<id>".
 */
export function ziskProFirmu(db: DB): Map<string, number> {
  const out = new Map<string, number>();
  const pridej = (k: string, v: number) => v && out.set(k, (out.get(k) ?? 0) + v);
  const firemni = new Set(db.investori.filter((i) => i.je_firma).map((i) => i.id));

  for (const b of db.byty) {
    if (jeAktivni(b)) continue;
    if (b.financovani === "klient") {
      const f = klientskyFlip(b, db);
      if (b.klient_id && f.poplatek) pridej(`klient:${b.klient_id}`, f.poplatek);
      continue;
    }
    const r = bytRozdeleni(b, db);
    if (r.zisk == null) continue;
    const podilFirmy = (r.firmaZisk ?? 0) + r.radky.filter((x) => firemni.has(x.investor_id)).reduce((a, x) => a + (x.zisk ?? 0), 0);
    if (!podilFirmy) continue;
    const kupec = nasledovnik(db, b);
    if (kupec?.klient_id) {
      pridej(`klient:${kupec.klient_id}`, podilFirmy);
      continue;
    }
    const investori = r.radky.filter((x) => !firemni.has(x.investor_id));
    const celkem = investori.reduce((a, x) => a + x.castka, 0);
    if (!celkem) continue;
    let zbyva = podilFirmy;
    investori.forEach((x, i) => {
      const dil = i === investori.length - 1 ? zbyva : Math.round((podilFirmy * x.castka) / celkem);
      zbyva -= dil;
      pridej(`investor:${x.investor_id}`, dil);
    });
  }
  return out;
}

export const skore = (body: number, zisk: number, kcZaBod: number) => body + (kcZaBod > 0 ? zisk / kcZaBod : 0);

export type FiltrUkolu = "ceka" | "otevrene" | "poTerminu" | "hotove" | "vse";

export const STAV_UKOLU: Record<Ukol["stav"], { nazev: string; barva: string }> = {
  otevreno: { nazev: "Otevřený", barva: "#3b82f6" },
  odevzdano: { nazev: "Čeká na potvrzení", barva: "#f59e0b" },
  vraceno: { nazev: "Vrácený", barva: "#ef4444" },
  splneno: { nazev: "Splněno", barva: "#10b981" },
};

const jeOtevreny = (u: Ukol) => u.stav === "otevreno" || u.stav === "vraceno";

export function filtrUkolu(ukoly: Ukol[], f: FiltrUkolu, dnes: string): Ukol[] {
  if (f === "ceka") return ukoly.filter((u) => u.stav === "odevzdano");
  if (f === "otevrene") return ukoly.filter(jeOtevreny);
  if (f === "poTerminu") return ukoly.filter((u) => jeOtevreny(u) && u.termin != null && u.termin < dnes);
  if (f === "hotove") return ukoly.filter((u) => u.stav === "splneno");
  return ukoly;
}

/** Statistika přes všechny vazby jednoho účtu (člověk může být investor i klient). */
export function souhrnUkolu(ukoly: Ukol[], osoby: Osoba[], dnes: string) {
  const s = osoby.map((o) => statistikaUkolu(ukoly, o, dnes));
  const soucet = (k: "body" | "splneno" | "vcas" | "otevreno" | "poTerminu") => s.reduce((a, x) => a + x[k], 0);
  const jmenovatel = soucet("splneno") + soucet("poTerminu");
  return {
    body: soucet("body"),
    splneno: soucet("splneno"),
    vcas: soucet("vcas"),
    otevreno: soucet("otevreno"),
    poTerminu: soucet("poTerminu"),
    spolehlivost: jmenovatel ? soucet("vcas") / jmenovatel : null,
  };
}
