// Poradce v aplikaci: chat s Claude (Sonnet) přes Edge Function „poradce“. API klíč je jen na serveru.
import { supabase, URL_, KEY } from "./db";

export interface Zprava { role: "user" | "assistant"; text: string }
export interface ApiZprava { role: "user" | "assistant"; content: string }

/** Historie pro API: jen neprázdné, posledních `max`, vždy začíná otázkou uživatele. */
export function zpravyProApi(h: Zprava[], max = 20): ApiZprava[] {
  let z = h.filter((x) => x.text.trim()).map((x) => ({ role: x.role, content: x.text.trim() }));
  z = z.slice(-max);
  while (z.length && z[0].role !== "user") z.shift();
  return z;
}

export async function zeptatSe(kontext: string, historie: Zprava[]): Promise<{ ok: true; text: string } | { ok: false; chyba: string }> {
  const zpravy = zpravyProApi(historie);
  if (!zpravy.length) return { ok: false, chyba: "Napiš otázku." };
  if (!supabase) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: true, text: "Toto je ukázka – v demu poradce neodpovídá doopravdy.\n\nNaživo ti tady odpoví Claude Sonnet podle aktuálních dat Stáda: kdo má volné peníze, co hlídat, kam dát který vklad." };
  }
  const { data: s } = await supabase.auth.getSession();
  try {
    const r = await fetch(`${URL_}/functions/v1/poradce`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY!, Authorization: `Bearer ${s.session?.access_token ?? ""}` },
      body: JSON.stringify({ kontext, zpravy }),
    });
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; text?: string; chyba?: string };
    return r.ok && j.ok && j.text ? { ok: true, text: j.text } : { ok: false, chyba: j.chyba ?? `Chyba serveru (${r.status})` };
  } catch {
    return { ok: false, chyba: "Nepodařilo se připojit – zkontroluj internet." };
  }
}

export interface CastTextu { t: string; b?: boolean; i?: boolean }

/** Řádek odpovědi → části: **tučně**, *kurzíva* (hvězdičky zmizí; osamělá hvězdička zůstane). */
export function castiTextu(radek: string): CastTextu[] {
  const out: CastTextu[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*?[^*\s]|[^*\s])\*/g;
  let pos = 0;
  for (const m of radek.matchAll(re)) {
    if (m.index > pos) out.push({ t: radek.slice(pos, m.index) });
    out.push(m[1] != null ? { t: m[1], b: true } : { t: m[2], i: true });
    pos = m.index + m[0].length;
  }
  if (pos < radek.length) out.push({ t: radek.slice(pos) });
  return out;
}

export const PORADCE_UDALOST = "stado:poradce";

/** Otevře Poradce odkudkoli v aplikaci; připravená otázka se vloží do pole (odešle ji až správce). */
export function otevritPoradce(otazka?: string, cil: EventTarget = window) {
  cil.dispatchEvent(new CustomEvent<string | undefined>(PORADCE_UDALOST, { detail: otazka }));
}
