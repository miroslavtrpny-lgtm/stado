// Datová vrstva: Supabase (ostrý provoz) nebo localStorage (DEMO, když chybí .env).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DB, Tabulka } from "./types";
import { demoData } from "./demo-data";

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = URL_ && KEY ? createClient(URL_, KEY) : null;
export const DEMO = !supabase;

const TABULKY: Tabulka[] = ["investori", "pohyby", "byty", "naklady", "alokace", "klienti", "uvery", "historie"];
const LS_KEY = "stado-demo-db";

type Row = { id: string } & Record<string, unknown>;

function cisla(t: Tabulka, r: Row): Row {
  // Supabase vrací numeric jako string – převést na number
  const out: Row = { ...r };
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === "string" && /^(castka|kupni_cena|ostatni_naklady|rozpocet_reko|predpokladana_cena|prodejni_cena|vyse_uveru|ocekavany_vynos|odhad|odhad_po_reko|vyplata_klientovi)$/.test(k))
      out[k] = Number(v);
  }
  void t;
  return out;
}

function lsLoad(): DB {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const d = JSON.parse(raw) as DB;
      d.uvery ??= []; // starší demo data
      d.historie ??= [];
      return d;
    }
  } catch {
    /* prázdné */
  }
  const d = demoData();
  lsSave(d);
  return d;
}
function lsSave(d: DB) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(d));
  } catch {
    /* plné / zakázané úložiště */
  }
}

export async function nacistVse(): Promise<DB> {
  if (!supabase) return lsLoad();
  const res = await Promise.all(TABULKY.map((t) => supabase!.from(t).select("*").order("created_at")));
  const db = {} as Record<Tabulka, Row[]>;
  res.forEach((r, i) => {
    if (r.error) throw r.error;
    db[TABULKY[i]] = (r.data as Row[]).map((x) => cisla(TABULKY[i], x));
  });
  return db as unknown as DB;
}

export async function vlozit<T extends Tabulka>(t: T, row: Partial<DB[T][number]>): Promise<DB[T][number]> {
  const clean = Object.fromEntries(Object.entries(row).filter(([, v]) => v !== undefined));
  if (!supabase) {
    const d = lsLoad();
    const full = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...clean } as DB[T][number];
    (d[t] as DB[T][number][]).push(full);
    lsSave(d);
    return full;
  }
  const { data, error } = await supabase.from(t).insert(clean).select().single();
  if (error) throw error;
  return cisla(t, data as Row) as unknown as DB[T][number];
}

export async function upravit<T extends Tabulka>(t: T, id: string, patch: Partial<DB[T][number]>): Promise<void> {
  if (!supabase) {
    const d = lsLoad();
    d[t] = (d[t] as unknown as Row[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) as unknown as DB[T];
    lsSave(d);
    return;
  }
  const { id: _ignore, created_at: _c, ...rest } = patch as Row & { created_at?: string };
  void _ignore; void _c;
  const { error } = await supabase.from(t).update(rest).eq("id", id);
  if (error) throw error;
}

export async function smazat(t: Tabulka, id: string): Promise<void> {
  if (!supabase) {
    const d = lsLoad();
    d[t] = (d[t] as unknown as Row[]).filter((r) => r.id !== id) as never;
    // kaskáda jako v databázi
    if (t === "investori") {
      d.pohyby = d.pohyby.filter((p) => p.investor_id !== id);
      d.alokace = d.alokace.filter((a) => a.investor_id !== id);
    }
    if (t === "byty") {
      d.naklady = d.naklady.filter((n) => n.byt_id !== id);
      d.alokace = d.alokace.filter((a) => a.byt_id !== id);
    }
    if (t === "klienti") {
      d.byty = d.byty.map((b) => (b.klient_id === id ? { ...b, klient_id: null } : b));
      d.uvery = d.uvery.filter((u) => u.klient_id !== id);
    }
    lsSave(d);
    return;
  }
  const { error } = await supabase.from(t).delete().eq("id", id);
  if (error) throw error;
}

export function resetDemo() {
  lsSave(demoData());
}

// ---------- Přihlášení ----------

const DEMO_SESSION = "stado-demo-login";

export async function prihlasen(): Promise<boolean> {
  if (!supabase) return sessionStorage.getItem(DEMO_SESSION) === "1";
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

export async function prihlasit(email: string, heslo: string): Promise<string | null> {
  if (!supabase) {
    if (!email || !heslo) return "Vyplň e-mail a heslo.";
    sessionStorage.setItem(DEMO_SESSION, "1");
    return null;
  }
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password: heslo });
    if (!error) return null;
    const m = error.message.toLowerCase();
    if (error.status === 429 || m.includes("rate")) return "Moc pokusů za sebou – počkej minutu a zkus to znovu.";
    if (m.includes("email not confirmed")) return "E-mail ještě není potvrzený.";
    if (m.includes("invalid")) return "Špatný e-mail nebo heslo.";
    return `Přihlášení se nepovedlo: ${error.message}`;
  } catch {
    return "Nepodařilo se připojit – zkontroluj internet.";
  }
}

export async function odhlasit() {
  if (!supabase) sessionStorage.removeItem(DEMO_SESSION);
  else await supabase.auth.signOut();
}
