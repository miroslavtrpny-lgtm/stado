import { Suspense, lazy, useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { mujProfil, odhlasit, prihlasen, supabase } from "@/lib/db";
import type { Profil } from "@/lib/types";
import Layout, { Logo } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import Login from "@/pages/Login";
// Když po aktualizaci webu chybí starý soubor stránky, obnovíme stránku (jednou) místo zaseknutí.
function sObnovou<T>(f: () => Promise<T>): Promise<T> {
  return f().catch((e) => {
    try {
      const k = "stado-reload";
      if (Date.now() - Number(sessionStorage.getItem(k) ?? 0) > 10_000) {
        sessionStorage.setItem(k, String(Date.now()));
        window.location.reload();
        return new Promise<T>(() => {});
      }
    } catch {
      /* bez sessionStorage */
    }
    throw e;
  });
}

const nactiPrehled = () => import("@/pages/Prehled");
const Prehled = lazy(() => sObnovou(nactiPrehled));
const nactiNastenka = () => import("@/pages/Nastenka");
const Nastenka = lazy(() => sObnovou(nactiNastenka));
const nactiInvestori = () => import("@/pages/Investori");
const Investori = lazy(() => sObnovou(nactiInvestori));
const nactiInvestorDetail = () => import("@/pages/InvestorDetail");
const InvestorDetail = lazy(() => sObnovou(nactiInvestorDetail));
const nactiVypis = () => import("@/pages/Vypis");
const Vypis = lazy(() => sObnovou(nactiVypis));
const nactiByty = () => import("@/pages/Byty");
const Byty = lazy(() => sObnovou(nactiByty));
const nactiBytDetail = () => import("@/pages/BytDetail");
const BytDetail = lazy(() => sObnovou(nactiBytDetail));
const nactiKlienti = () => import("@/pages/Klienti");
const Klienti = lazy(() => sObnovou(nactiKlienti));
const nactiKlientDetail = () => import("@/pages/KlientDetail");
const KlientDetail = lazy(() => sObnovou(nactiKlientDetail));
const nactiDostihy = () => import("@/pages/Dostihy");
const nactiObchody = () => import("@/pages/Obchody");
const Obchody = lazy(() => sObnovou(nactiObchody));
const Dostihy = lazy(() => sObnovou(nactiDostihy));
const nactiUkoly = () => import("@/pages/Ukoly");
const Ukoly = lazy(() => sObnovou(nactiUkoly));
const nactiPartneri = () => import("@/pages/Partneri");
const Partneri = lazy(() => sObnovou(nactiPartneri));
const nactiPartnerDetail = () => import("@/pages/PartnerDetail");
const PartnerDetail = lazy(() => sObnovou(nactiPartnerDetail));
const nactiNahled = () => import("@/pages/NahledPortalu");
const NahledPortalu = lazy(() => sObnovou(nactiNahled));
const PortalApp = lazy(() => sObnovou(() => import("@/portal/PortalApp")));

/** Obrazovka bez přístupu (zablokovaný účet, účet bez profilu, chyba načtení). */
function BezPristupu({ text, onLogout, onZnovu }: { text: string; onLogout: () => void; onZnovu?: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6 text-center shadow-sm">
        <div className="flex justify-center"><Logo /></div>
        <p className="text-sm">{text}</p>
        <div className="flex justify-center gap-2">
          {onZnovu && <Button variant="outline" onClick={onZnovu}>Zkusit znovu</Button>}
          <Button onClick={async () => { await odhlasit(); onLogout(); }}>Odhlásit</Button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [stav, setStav] = useState<"?" | "ano" | "ne">("?");
  const [profil, setProfil] = useState<Profil | null | "?" | "chyba">("?");
  const [pokus, setPokus] = useState(0);
  useEffect(() => {
    prihlasen().then((p) => setStav(p ? "ano" : "ne"));
    // odhlášení jinde / vypršení relace → zpět na přihlášení
    const sub = supabase?.auth.onAuthStateChange((udalost, session) => {
      if (udalost === "SIGNED_OUT" || (udalost === "TOKEN_REFRESHED" && !session)) setStav("ne");
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);

  // po přihlášení zjistit roli: admin → celá aplikace, investor/klient → portál
  useEffect(() => {
    if (stav !== "ano") { setProfil("?"); return; }
    let zruseno = false;
    mujProfil().then((p) => !zruseno && setProfil(p)).catch(() => !zruseno && setProfil("chyba"));
    return () => { zruseno = true; };
  }, [stav, pokus]);
  const jeAdmin = profil !== "?" && profil !== "chyba" && profil?.role === "admin" && profil.aktivni;

  // po přihlášení v klidu stáhnout všechny stránky → přepínání bez „Načítám…“
  useEffect(() => {
    if (!jeAdmin) return;
    const vse = () => [nactiPrehled, nactiNastenka, nactiInvestori, nactiInvestorDetail, nactiVypis, nactiByty, nactiBytDetail, nactiKlienti, nactiKlientDetail, nactiDostihy, nactiObchody, nactiUkoly, nactiNahled].forEach((f) => f().catch(() => {}));
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (ric) ric(vse);
    else setTimeout(vse, 1200);
  }, [jeAdmin]);

  if (stav === "?") return null;
  if (stav === "ne")
    return (
      <>
        <Login onLogin={() => setStav("ano")} />
        <Toaster position="top-center" />
      </>
    );

  const ven = () => setStav("ne");
  if (profil === "?") return null;
  if (profil === "chyba") return <BezPristupu text="Nepodařilo se ověřit účet – zkontroluj internet." onLogout={ven} onZnovu={() => setPokus((x) => x + 1)} />;
  if (!profil) return <BezPristupu text="Tento účet nemá v aplikaci přístup. Ozvi se správci." onLogout={ven} />;
  if (!profil.aktivni) return <BezPristupu text="Účet je zablokovaný. Ozvi se správci." onLogout={ven} />;
  if (profil.role !== "admin")
    return (
      <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Načítám…</div>}>
        <PortalApp profil={profil} onLogout={ven} />
      </Suspense>
    );

  return (
    <TooltipProvider>
      <StoreProvider onOdhlaseni={() => setStav("ne")}>
        <HashRouter>
          <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Načítám…</div>}>
          <Routes>
            <Route path="/investori/:id/vypis" element={<Vypis />} />
            <Route element={<Layout onLogout={() => setStav("ne")} />}>
              <Route index element={<Prehled />} />
              <Route path="nastenka" element={<Nastenka />} />
              <Route path="investori" element={<Investori />} />
              <Route path="investori/:id" element={<InvestorDetail />} />
              <Route path="byty" element={<Byty />} />
              <Route path="byty/:id" element={<BytDetail />} />
              <Route path="klienti" element={<Klienti />} />
              <Route path="klienti/:id" element={<KlientDetail />} />
              <Route path="partneri" element={<Partneri />} />
              <Route path="partneri/:id" element={<PartnerDetail />} />
              <Route path="dostihy" element={<Dostihy />} />
              <Route path="ukoly" element={<Ukoly />} />
              <Route path="nahled/:typ/:id" element={<NahledPortalu />} />
              <Route path="obchody" element={<Obchody />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          </Suspense>
        </HashRouter>
        <Toaster position="top-center" />
      </StoreProvider>
    </TooltipProvider>
  );
}
