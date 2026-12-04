import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import * as api from "./db";
import type { DB, Tabulka } from "./types";

interface Store {
  db: DB;
  nacita: boolean;
  chybaNacteni: string | null;
  vlozit: <T extends Tabulka>(t: T, row: Partial<DB[T][number]>) => Promise<DB[T][number] | null>;
  upravit: <T extends Tabulka>(t: T, id: string, patch: Partial<DB[T][number]>) => Promise<boolean>;
  smazat: (t: Tabulka, id: string) => Promise<boolean>;
  obnovit: () => Promise<void>;
}

const prazdna: DB = { partneri: [], odmeny: [], investori: [], pohyby: [], byty: [], naklady: [], alokace: [], klienti: [], uvery: [], historie: [], ukoly: [], nastaveni: [] };
const Ctx = createContext<Store | null>(null);

type Chyba = { message?: string; code?: string; status?: number };

/** Vypršelé / neplatné přihlášení? */
function jePrihlaseni(e: unknown): boolean {
  const c = e as Chyba;
  const m = (c?.message ?? "").toLowerCase();
  return c?.status === 401 || c?.code === "PGRST301" || c?.code === "PGRST303" || m.includes("jwt") || m.includes("not authenticated");
}
function jeSit(e: unknown): boolean {
  const m = ((e as Chyba)?.message ?? String(e)).toLowerCase();
  return m.includes("failed to fetch") || m.includes("network") || m.includes("load failed") || !navigator.onLine;
}
function lidsky(e: unknown): string {
  if (jeSit(e)) return "Bez připojení k internetu – zkus to za chvíli.";
  if (jePrihlaseni(e)) return "Přihlášení vypršelo – přihlas se znovu.";
  return (e as Chyba)?.message ?? String(e);
}

export function StoreProvider({ children, onOdhlaseni }: { children: ReactNode; onOdhlaseni?: () => void }) {
  const [db, setDb] = useState<DB>(prazdna);
  const [nacita, setNacita] = useState(true);
  const [chybaNacteni, setChybaNacteni] = useState<string | null>(null);
  const posledni = useRef(0);

  const resChybu = useCallback(async (e: unknown, co: string) => {
    console.error(e);
    if (jePrihlaseni(e)) {
      toast.error("Přihlášení vypršelo", { description: "Přihlas se prosím znovu." });
      await api.odhlasit();
      onOdhlaseni?.();
      return;
    }
    toast.error(co, { description: lidsky(e) });
  }, [onOdhlaseni]);

  const obnovit = useCallback(async () => {
    try {
      const d = await api.nacistVse();
      setDb(d);
      setChybaNacteni(null);
      posledni.current = Date.now();
    } catch (e) {
      setChybaNacteni(lidsky(e));
      await resChybu(e, "Data se nepodařilo načíst");
    } finally {
      setNacita(false);
    }
  }, [resChybu]);

  useEffect(() => {
    void obnovit();
  }, [obnovit]);

  // Po návratu do aplikace (jiná karta, telefon z kapsy) načíst čerstvá data – změny z jiného zařízení se hned ukážou.
  useEffect(() => {
    const f = () => {
      if (document.visibilityState === "visible" && Date.now() - posledni.current > 20_000) void obnovit();
    };
    document.addEventListener("visibilitychange", f);
    window.addEventListener("online", f);
    return () => {
      document.removeEventListener("visibilitychange", f);
      window.removeEventListener("online", f);
    };
  }, [obnovit]);

  const vlozit: Store["vlozit"] = async (t, row) => {
    try {
      const r = await api.vlozit(t, row);
      await obnovit();
      return r;
    } catch (e) {
      await resChybu(e, "Uložení se nepovedlo");
      return null;
    }
  };

  const upravit: Store["upravit"] = async (t, id, patch) => {
    // okamžitě v UI (drag & drop), pak uložit
    setDb((d) => ({ ...d, [t]: (d[t] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
    try {
      await api.upravit(t, id, patch);
      return true;
    } catch (e) {
      await resChybu(e, "Uložení se nepovedlo");
      await obnovit();
      return false;
    }
  };

  const smazat: Store["smazat"] = async (t, id) => {
    try {
      await api.smazat(t, id);
      await obnovit();
      return true;
    } catch (e) {
      await resChybu(e, "Smazání se nepovedlo");
      return false;
    }
  };

  return <Ctx.Provider value={{ db, nacita, chybaNacteni, vlozit, upravit, smazat, obnovit }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider chybí");
  return s;
}
