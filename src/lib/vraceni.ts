// Krok zpět: vrácení prodeje bytu (obnoví prodávající byt, smaže byt kupujícího, vrátí stav klienta).
import { jeAktivni, jmenoKlienta, nazevBytu } from "./calc";
import type { Byt, DB, HistorieProdej, Klient } from "./types";

export interface Prodej {
  bytId: string; // prodaný byt (prodávající)
  novyBytId: string | null; // byt, který vznikl kupujícímu
  kupecId: string | null;
  cas: string;
  popis: string;
  log: HistorieProdej | null;
}

const kc = (n: number | null | undefined) => (n == null ? "–" : Math.round(n).toLocaleString("cs-CZ") + " Kč");

/** Všechny prodeje, které jde vrátit, od nejnovějšího. */
export function prodeje(db: DB): Prodej[] {
  const out: Prodej[] = [];
  const zalogovane = new Set<string>();
  for (const h of db.historie ?? []) {
    if (h.typ !== "prodej" || h.vraceno) continue;
    if (h.data.novy_byt_id) zalogovane.add(h.data.novy_byt_id);
    const b = db.byty.find((x) => x.id === h.data.byt_id);
    if (!b || b.faze !== "prodano") continue;
    out.push({ bytId: h.data.byt_id, novyBytId: h.data.novy_byt_id, kupecId: h.data.kupec_id, cas: h.created_at, popis: h.data.popis, log: h });
  }
  // starší prodeje bez záznamu: poznáme je podle bytu kupujícího (předchozí_id)
  for (const novy of db.byty) {
    if (!novy.predchozi_id || zalogovane.has(novy.id)) continue;
    const b = db.byty.find((x) => x.id === novy.predchozi_id);
    if (!b || b.faze !== "prodano") continue;
    const prodavajici = b.klient_id ? db.klienti.find((k) => k.id === b.klient_id) : null;
    const kupec = novy.klient_id ? db.klienti.find((k) => k.id === novy.klient_id) : null;
    out.push({
      bytId: b.id, novyBytId: novy.id, kupecId: novy.klient_id, cas: novy.created_at, log: null,
      popis: `${nazevBytu(b)}: ${prodavajici ? jmenoKlienta(prodavajici) : "firma"} → ${kupec ? jmenoKlienta(kupec) : "?"} za ${kc(novy.kupni_cena)}`,
    });
  }
  return out.sort((a, b) => b.cas.localeCompare(a.cas));
}

/** Jde prodej vrátit? Ne, když kupující byt už dál prodal (nejdřív se musí vrátit ten pozdější prodej). */
export function lzeVratit(db: DB, p: Prodej): string | null {
  if (!p.novyBytId) return null;
  const novy = db.byty.find((x) => x.id === p.novyBytId);
  if (!novy) return null;
  if (novy.faze === "prodano" || db.byty.some((x) => x.predchozi_id === novy.id))
    return "Kupující tento byt už prodal dál – nejdřív vrať ten pozdější prodej.";
  return null;
}

export function coSeSmaze(db: DB, p: Prodej): string[] {
  if (!p.novyBytId) return [];
  const n = db.naklady.filter((x) => x.byt_id === p.novyBytId).length;
  const a = db.alokace.filter((x) => x.byt_id === p.novyBytId).length;
  const out: string[] = [];
  if (n) out.push(`${n} nákladů na rekonstrukci u bytu kupujícího`);
  if (a) out.push(`${a} přiřazení investorů u bytu kupujícího`);
  return out;
}

interface Ops {
  upravit: (t: "byty" | "klienti" | "historie", id: string, patch: Record<string, unknown>) => Promise<boolean>;
  smazat: (t: "byty", id: string) => Promise<boolean>;
}

export async function vratitProdej(db: DB, p: Prodej, ops: Ops): Promise<boolean> {
  const byt = db.byty.find((x) => x.id === p.bytId) as Byt | undefined;
  if (!byt) return false;
  const obnova: Partial<Byt> = p.log
    ? p.log.data.pred
    : {
        faze: "koupeno",
        prodejni_cena: null,
        datum_prodeje: null,
        vyplata_klientovi: null,
        vyplaceno_klientovi: false,
        stitky: (byt.stitky ?? []).filter((t) => !t.toLowerCase().startsWith("prodáno")),
      };
  if (!(await ops.upravit("byty", byt.id, obnova as Record<string, unknown>))) return false;
  if (p.novyBytId && db.byty.some((x) => x.id === p.novyBytId)) await ops.smazat("byty", p.novyBytId);
  if (p.kupecId) {
    const kupec = db.klienti.find((k) => k.id === p.kupecId) as Klient | undefined;
    const jineByty = db.byty.filter((b) => b.klient_id === p.kupecId && b.id !== p.novyBytId && jeAktivni(b)).length;
    const faze = p.log?.data.kupec_faze_pred ?? (jineByty ? kupec?.faze : "uver_schvalen");
    if (kupec && faze && faze !== kupec.faze) await ops.upravit("klienti", kupec.id, { faze });
  }
  if (p.log) await ops.upravit("historie", p.log.id, { vraceno: true });
  return true;
}

// ---------- Krok zpět pro jakoukoli poslední akci ----------

export interface Akce {
  typ: "prodej" | "novy" | "faze";
  cas: string;
  popis: string;
  bytId: string;
  prodej?: Prodej;
  logId?: string;
  z?: string;
  na?: string;
}

const FAZE: Record<string, string> = { hledani: "Hledá se byt", sporime: "Šetříme na byt", rezervace: "Rezervováno", koupeno: "Koupeno", rekonstrukce: "Rekonstrukce", prodej: "V prodeji", prodano: "Prodáno" };

/** Všechny akce, které jde vrátit, od nejnovější. */
export function akce(db: DB): Akce[] {
  const out: Akce[] = prodeje(db).map((p) => ({ typ: "prodej" as const, cas: p.cas, popis: `Prodej: ${p.popis}`, bytId: p.bytId, prodej: p, logId: p.log?.id }));
  for (const h of db.historie ?? []) {
    if (h.vraceno) continue;
    const b = db.byty.find((x) => x.id === h.data.byt_id);
    if (!b) continue;
    if (h.typ === "novy") out.push({ typ: "novy", cas: h.created_at, popis: `Založení bytu: ${h.data.popis}`, bytId: b.id, logId: h.id });
    if (h.typ === "faze" && b.faze === h.data.na)
      out.push({ typ: "faze", cas: h.created_at, popis: `Změna fáze: ${nazevBytu(b)} – ${FAZE[h.data.z] ?? h.data.z} → ${FAZE[h.data.na] ?? h.data.na}`, bytId: b.id, logId: h.id, z: h.data.z, na: h.data.na });
  }
  return out.sort((a, b) => b.cas.localeCompare(a.cas));
}

export function lzeVratitAkci(db: DB, a: Akce): string | null {
  if (a.typ === "prodej" && a.prodej) return lzeVratit(db, a.prodej);
  if (a.typ === "novy") {
    const b = db.byty.find((x) => x.id === a.bytId);
    if (!b) return null;
    if (b.faze === "prodano" || db.byty.some((x) => x.predchozi_id === b.id)) return "Byt už byl prodán – nejdřív vrať jeho prodej.";
  }
  return null;
}

export function coSeSmazeAkce(db: DB, a: Akce): string[] {
  if (a.typ === "prodej" && a.prodej) return coSeSmaze(db, a.prodej);
  if (a.typ === "novy") {
    const n = db.naklady.filter((x) => x.byt_id === a.bytId).length;
    const al = db.alokace.filter((x) => x.byt_id === a.bytId).length;
    return [n ? `${n} nákladů na rekonstrukci` : "", al ? `${al} přiřazení investorů` : ""].filter(Boolean);
  }
  return [];
}

export async function vratitAkci(db: DB, a: Akce, ops: Ops): Promise<boolean> {
  if (a.typ === "prodej" && a.prodej) return vratitProdej(db, a.prodej, ops);
  if (a.typ === "novy") {
    if (!(await ops.smazat("byty", a.bytId))) return false;
    if (a.logId) await ops.upravit("historie", a.logId, { vraceno: true });
    return true;
  }
  if (a.typ === "faze" && a.z) {
    if (!(await ops.upravit("byty", a.bytId, { faze: a.z }))) return false;
    if (a.logId) await ops.upravit("historie", a.logId, { vraceno: true });
    return true;
  }
  return false;
}
