// Datová vrstva: Supabase (ostrý provoz) nebo localStorage (DEMO, když chybí .env).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DB, Profil, Tabulka, Ukol } from "./types";
import { naEmail } from "./ucet";
import { PRAZDNY_PORTAL, portalZDb, type PortalData } from "./portal";
import { demoData } from "./demo-data";

export const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
export const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = URL_ && KEY ? createClient(URL_, KEY) : null;
export const DEMO = !supabase;

const TABULKY: Tabulka[] = ["investori", "pohyby", "byty", "naklady", "alokace", "klienti", "uvery", "historie", "ukoly", "nastaveni", "partneri", "odmeny"];
const LS_KEY = "stado-demo-db";

type Row = { id: string } & Record<string, unknown>;

function cisla(t: Tabulka, r: Row): Row {
  // Supabase vrací numeric jako string – převést na number
  const out: Row = { ...r };
  for (const [k, v] of Object.entries(out)) {
    if (typeof v === "string" && /^(castka|kupni_cena|ostatni_naklady|rozpocet_reko|predpokladana_cena|prodejni_cena|vyse_uveru|ocekavany_vynos|odhad|odhad_po_reko|vyplata_klientovi|zaklad|procento)$/.test(k))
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
      d.ukoly ??= [];
      d.nastaveni ??= [];
      d.partneri ??= [];
      d.odmeny ??= [];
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
    // účty jako v databázi (v1.7): jiná vazba zůstane, jinak se účet smaže
    if (t === "investori" || t === "klienti" || t === "partneri") {
      const k = t === "investori" ? "investor_id" : t === "klienti" ? "klient_id" : "partner_id";
      const jine = (["investor_id", "klient_id", "partner_id"] as const).filter((x) => x !== k);
      d.ukoly = d.ukoly.filter((u) => u[k] !== id);
      d.odmeny = d.odmeny.map((o) => (k !== "partner_id" && o[k] === id ? { ...o, [k]: null } : o)).filter((o) => o.partner_id !== id);
      ulozDemoUcty(demoUcty().filter((u) => u[k] !== id || jine.some((x) => u[x])).map((u) => (u[k] === id ? { ...u, [k]: null } : u)));
    }
    if (t === "partneri") {
      d.byty = d.byty.map((b) => (b.partner_id === id ? { ...b, partner_id: null } : b));
      d.investori = d.investori.map((i) => (i.partner_id === id ? { ...i, partner_id: null } : i));
      d.klienti = d.klienti.map((k) => (k.partner_id === id ? { ...k, partner_id: null } : k));
    }
    if (t === "byty") {
      d.odmeny = d.odmeny.map((o) => (o.byt_id === id ? { ...o, byt_id: null } : o));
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
  if (!supabase) return !!sessionStorage.getItem(DEMO_SESSION);
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

/** Přihlášení e-mailem (admin) nebo uživatelským jménem (investor/klient → jmeno@stado.local). */
export async function prihlasit(vstup: string, heslo: string): Promise<string | null> {
  if (!supabase) {
    if (!vstup || !heslo) return "Vyplň e-mail a heslo.";
    const ucet = demoUcty().find((u) => naEmail(u.jmeno_uctu) === naEmail(vstup));
    if (ucet) {
      if (ucet.heslo !== heslo) return "Špatné jméno nebo heslo.";
      if (!ucet.aktivni) return "Účet je zablokovaný.";
      sessionStorage.setItem(DEMO_SESSION, ucet.user_id);
    } else sessionStorage.setItem(DEMO_SESSION, "admin");
    return null;
  }
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: naEmail(vstup), password: heslo });
    if (!error) return null;
    const m = error.message.toLowerCase();
    if (error.status === 429 || m.includes("rate")) return "Moc pokusů za sebou – počkej minutu a zkus to znovu.";
    if (m.includes("banned")) return "Účet je zablokovaný.";
    if (m.includes("email not confirmed")) return "E-mail ještě není potvrzený.";
    if (m.includes("invalid")) return "Špatné jméno / e-mail nebo heslo.";
    return `Přihlášení se nepovedlo: ${error.message}`;
  } catch {
    return "Nepodařilo se připojit – zkontroluj internet.";
  }
}

export async function odhlasit() {
  if (!supabase) sessionStorage.removeItem(DEMO_SESSION);
  else await supabase.auth.signOut();
}

// ---------- Účty a role ----------

type DemoUcet = Profil & { heslo: string };
const LS_UCTY = "stado-demo-ucty";
const DEMO_ADMIN: Profil = { user_id: "admin", role: "admin", investor_id: null, klient_id: null, partner_id: null, jmeno_uctu: "admin", aktivni: true, created_at: "1970-01-01T00:00:00Z" };

function demoUcty(): DemoUcet[] {
  try {
    return JSON.parse(localStorage.getItem(LS_UCTY) ?? "[]") as DemoUcet[];
  } catch {
    return [];
  }
}
function ulozDemoUcty(u: DemoUcet[]) {
  try {
    localStorage.setItem(LS_UCTY, JSON.stringify(u));
  } catch {
    /* zakázané úložiště */
  }
}

/** Profil přihlášeného (role a vazba na investora/klienta). */
export async function mujProfil(): Promise<Profil | null> {
  if (!supabase) {
    const id = sessionStorage.getItem(DEMO_SESSION);
    if (!id) return null;
    if (id === "admin" || id === "1") return DEMO_ADMIN;
    const u = demoUcty().find((x) => x.user_id === id);
    if (!u) return null;
    const { heslo: _h, ...profil } = u;
    void _h;
    return profil;
  }
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user.id;
  if (!uid) return null;
  const { data, error } = await supabase.from("profily").select("*").eq("user_id", uid).maybeSingle();
  if (error) throw error;
  return (data as Profil | null) ?? null;
}

export async function nacistProfily(): Promise<Profil[]> {
  if (!supabase) return demoUcty().map(({ heslo: _h, ...p }) => { void _h; return p; });
  const { data, error } = await supabase.from("profily").select("*").order("created_at");
  if (error) throw error;
  return data as Profil[];
}

// ---------- Portál (člen čte jen přes RPC) ----------

/** Data přihlášeného člena; null = zablokovaný účet nebo bez vazby (stejně jako RPC moje_data). */
export async function nacistMojeData(): Promise<PortalData | null> {
  if (!supabase) {
    const p = await mujProfil();
    if (!p || !p.aktivni || (!p.investor_id && !p.klient_id && !p.partner_id)) return null;
    return portalZDb(lsLoad(), p.investor_id, p.klient_id, p.partner_id ?? null);
  }
  const { data, error } = await supabase.rpc("moje_data");
  if (error) throw error;
  return data ? { ...PRAZDNY_PORTAL, ...(data as Partial<PortalData>) } : null;
}

export async function nacistMojeUkoly(): Promise<Ukol[]> {
  if (!supabase) {
    const p = await mujProfil();
    if (!p?.aktivni) return [];
    return lsLoad().ukoly.filter((u) => (p.investor_id && u.investor_id === p.investor_id) || (p.klient_id && u.klient_id === p.klient_id) || (p.partner_id && u.partner_id === p.partner_id));
  }
  const { data, error } = await supabase.rpc("moje_ukoly");
  if (error) throw error;
  return data as Ukol[];
}

export async function odevzdatUkol(id: string, poznamka: string | null): Promise<void> {
  if (!supabase) {
    const d = lsLoad();
    d.ukoly = d.ukoly.map((u) => (u.id === id && (u.stav === "otevreno" || u.stav === "vraceno") ? { ...u, stav: "odevzdano", odevzdano_at: new Date().toISOString(), poznamka_resitele: poznamka } : u));
    lsSave(d);
    return;
  }
  const { error } = await supabase.rpc("odevzdat_ukol", { p_id: id, p_poznamka: poznamka });
  if (error) throw error;
}

// ---------- Správa účtů (Edge Function sprava-uctu; v demu jen v prohlížeči) ----------

export type AkceUctu = "vytvorit" | "propojit" | "zmenit_heslo" | "aktivni" | "smazat";

export async function spravaUctu(akce: AkceUctu, data: Record<string, unknown>): Promise<{ ok: boolean; chyba?: string; user_id?: string }> {
  if (!supabase) {
    const u = demoUcty();
    if (akce === "vytvorit") {
      const jmeno = String(data.jmeno ?? "").trim().toLowerCase();
      if (u.some((x) => x.jmeno_uctu === jmeno)) return { ok: false, chyba: "Toto jméno už existuje." };
      const novy: DemoUcet = { user_id: crypto.randomUUID(), role: "clen", investor_id: (data.investor_id as string) ?? null, klient_id: (data.klient_id as string) ?? null, partner_id: (data.partner_id as string) ?? null, jmeno_uctu: jmeno, aktivni: true, created_at: new Date().toISOString(), heslo: String(data.heslo ?? "") };
      ulozDemoUcty([...u, novy]);
      return { ok: true, user_id: novy.user_id };
    }
    const i = u.findIndex((x) => x.user_id === data.user_id);
    if (i < 0) return { ok: false, chyba: "Účet nenalezen." };
    if (akce === "smazat") u.splice(i, 1);
    if (akce === "zmenit_heslo") u[i].heslo = String(data.heslo ?? "");
    if (akce === "aktivni") u[i].aktivni = !!data.aktivni;
    if (akce === "propojit") u[i] = { ...u[i], investor_id: (data.investor_id as string) ?? u[i].investor_id, klient_id: (data.klient_id as string) ?? u[i].klient_id, partner_id: (data.partner_id as string) ?? u[i].partner_id ?? null };
    ulozDemoUcty(u);
    return { ok: true };
  }
  const { data: s } = await supabase.auth.getSession();
  try {
    const r = await fetch(`${URL_}/functions/v1/sprava-uctu`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY!, Authorization: `Bearer ${s.session?.access_token ?? ""}` },
      body: JSON.stringify({ akce, ...data }),
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; chyba?: string; user_id?: string };
    return r.ok && j.ok ? { ok: true, user_id: j.user_id } : { ok: false, chyba: j.chyba ?? `Chyba serveru (${r.status})` };
  } catch {
    return { ok: false, chyba: "Nepodařilo se připojit – zkontroluj internet." };
  }
}
