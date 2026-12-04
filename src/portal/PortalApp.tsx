// Aplikace pro přihlášeného investora / klienta / partnera: jen jeho přehled a úkoly (data přes RPC, nic cizího).
import { useCallback, useEffect, useRef, useState } from "react";
import { HashRouter, NavLink, Navigate, Route, Routes } from "react-router-dom";
import { LayoutDashboard, ListChecks, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Logo } from "@/components/Layout";
import { Prazdne } from "@/components/common";
import { mujProfil, nacistMojeData, nacistMojeUkoly, odevzdatUkol, odhlasit } from "@/lib/db";
import { PRAZDNY_PORTAL, type PortalData } from "@/lib/portal";
import { TipNaPlochu } from "@/components/TipNaPlochu";
import type { Profil, Ukol } from "@/lib/types";
import type { Osoba } from "@/lib/ukoly";
import { cn } from "@/lib/utils";
import { MujPrehled, jmenoClena } from "./MujPrehled";
import { MojeUkoly } from "./MojeUkoly";

export function osobyProfilu(p: Pick<Profil, "investor_id" | "klient_id" | "partner_id">): Osoba[] {
  return [
    ...(p.investor_id ? [{ typ: "investor" as const, id: p.investor_id }] : []),
    ...(p.klient_id ? [{ typ: "klient" as const, id: p.klient_id }] : []),
    ...(p.partner_id ? [{ typ: "partner" as const, id: p.partner_id }] : []),
  ];
}

export default function PortalApp({ profil, onLogout }: { profil: Profil; onLogout: () => void }) {
  const [data, setData] = useState<PortalData | null>(null);
  const [ukoly, setUkoly] = useState<Ukol[]>([]);
  const [chyba, setChyba] = useState<string | null>(null);
  const [zablokovany, setZablokovany] = useState(false);
  const posledni = useRef(0);

  const odhlasitSe = useCallback(async () => {
    await odhlasit();
    onLogout();
  }, [onLogout]);

  const nacist = useCallback(async () => {
    try {
      const [d, u] = await Promise.all([nacistMojeData(), nacistMojeUkoly()]);
      // prázdná odpověď = účet mezitím zablokovaný nebo odpojený
      if (!d) {
        const p = await mujProfil();
        if (!p || !p.aktivni) { setZablokovany(true); return; }
      }
      setZablokovany(false);
      setData(d ?? PRAZDNY_PORTAL);
      setUkoly(u);
      setChyba(null);
      posledni.current = Date.now();
    } catch (e) {
      const m = ((e as Error)?.message ?? "").toLowerCase();
      if (m.includes("jwt") || (e as { status?: number })?.status === 401) {
        toast.error("Přihlášení vypršelo – přihlas se znovu.");
        void odhlasitSe();
        return;
      }
      setChyba("Data se nepodařilo načíst – zkontroluj internet a zkus to znovu.");
    }
  }, [odhlasitSe]);

  useEffect(() => {
    void nacist();
    const f = () => document.visibilityState === "visible" && Date.now() - posledni.current > 20_000 && void nacist();
    document.addEventListener("visibilitychange", f);
    window.addEventListener("online", f);
    return () => {
      document.removeEventListener("visibilitychange", f);
      window.removeEventListener("online", f);
    };
  }, [nacist]);

  const osoby = osobyProfilu(profil);
  const kUdelani = ukoly.filter((u) => u.stav === "otevreno" || u.stav === "vraceno").length;
  const jmeno = data ? jmenoClena(data) : "";

  const odevzdat = async (id: string, poznamka: string | null) => {
    try {
      await odevzdatUkol(id, poznamka);
      toast.success("Odesláno ke kontrole");
      await nacist();
    } catch (e) {
      toast.error("Nepodařilo se odeslat", { description: (e as Error)?.message });
      throw e;
    }
  };

  const NAV = [
    { to: "/", label: "Přehled", icon: LayoutDashboard, end: true, pocet: 0 },
    { to: "/ukoly", label: "Úkoly", icon: ListChecks, end: false, pocet: kUdelani },
  ];

  return (
    <HashRouter>
      <div className="min-h-dvh">
        <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Logo />
              <div className="min-w-0">
                <div className="font-semibold leading-tight">Stádo</div>
                <div className="truncate text-[11px] text-muted-foreground">{jmeno || profil.jmeno_uctu}</div>
              </div>
            </div>
            <nav className="flex items-center gap-1">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end}
                  className={({ isActive }) => cn("relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground hover:bg-muted", isActive && "bg-accent text-accent-foreground")}>
                  <n.icon className="size-4" /><span className="hidden min-[380px]:inline">{n.label}</span>
                  {n.pocet > 0 && <span className="num rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{n.pocet}</span>}
                </NavLink>
              ))}
              <button onClick={() => void odhlasitSe()} className="rounded-lg p-2 text-muted-foreground hover:bg-muted" aria-label="Odhlásit"><LogOut className="size-4" /></button>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-4xl px-4 pb-16 pt-5">
          <TipNaPlochu />
          {zablokovany ? (
            <Prazdne>Účet je zablokovaný nebo už nemá přístup. Ozvi se správci. <button className="ml-1 text-primary underline" onClick={() => void odhlasitSe()}>Odhlásit</button></Prazdne>
          ) : chyba ? (
            <Prazdne>{chyba} <button className="ml-1 text-primary underline" onClick={() => void nacist()}>Zkusit znovu</button></Prazdne>
          ) : !data ? (
            <div className="p-8 text-sm text-muted-foreground">Načítám…</div>
          ) : (
            <Routes>
              <Route index element={<MujPrehled data={data} />} />
              <Route path="ukoly" element={<MojeUkoly ukoly={ukoly} osoby={osoby} onOdevzdat={odevzdat} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>
      <Toaster position="top-center" />
    </HashRouter>
  );
}
