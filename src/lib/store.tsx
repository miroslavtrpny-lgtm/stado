import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import * as api from "./db";
import type { DB, Tabulka } from "./types";

interface Store {
  db: DB;
  nacita: boolean;
  vlozit: <T extends Tabulka>(t: T, row: Partial<DB[T][number]>) => Promise<DB[T][number] | null>;
  upravit: <T extends Tabulka>(t: T, id: string, patch: Partial<DB[T][number]>) => Promise<boolean>;
  smazat: (t: Tabulka, id: string) => Promise<boolean>;
  obnovit: () => Promise<void>;
}

const prazdna: DB = { investori: [], pohyby: [], byty: [], naklady: [], alokace: [], klienti: [], uvery: [], historie: [] };
const Ctx = createContext<Store | null>(null);

function chyba(e: unknown) {
  console.error(e);
  toast.error("Uložení se nepovedlo", { description: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e) });
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(prazdna);
  const [nacita, setNacita] = useState(true);

  const obnovit = useCallback(async () => {
    try {
      setDb(await api.nacistVse());
    } catch (e) {
      chyba(e);
    } finally {
      setNacita(false);
    }
  }, []);

  useEffect(() => {
    void obnovit();
  }, [obnovit]);

  const vlozit: Store["vlozit"] = async (t, row) => {
    try {
      const r = await api.vlozit(t, row);
      await obnovit();
      return r;
    } catch (e) {
      chyba(e);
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
      chyba(e);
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
      chyba(e);
      return false;
    }
  };

  return <Ctx.Provider value={{ db, nacita, vlozit, upravit, smazat, obnovit }}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("StoreProvider chybí");
  return s;
}
