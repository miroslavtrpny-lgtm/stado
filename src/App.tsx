import { Suspense, lazy, useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { prihlasen, supabase } from "@/lib/db";
import Layout from "@/components/Layout";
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

export default function App() {
  const [stav, setStav] = useState<"?" | "ano" | "ne">("?");
  useEffect(() => {
    prihlasen().then((p) => setStav(p ? "ano" : "ne"));
    // odhlášení jinde / vypršení relace → zpět na přihlášení
    const sub = supabase?.auth.onAuthStateChange((udalost, session) => {
      if (udalost === "SIGNED_OUT" || (udalost === "TOKEN_REFRESHED" && !session)) setStav("ne");
    });
    return () => sub?.data.subscription.unsubscribe();
  }, []);

  // po přihlášení v klidu stáhnout všechny stránky → přepínání bez „Načítám…“
  useEffect(() => {
    if (stav !== "ano") return;
    const vse = () => [nactiPrehled, nactiNastenka, nactiInvestori, nactiInvestorDetail, nactiVypis, nactiByty, nactiBytDetail, nactiKlienti, nactiKlientDetail, nactiDostihy, nactiObchody].forEach((f) => f().catch(() => {}));
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    if (ric) ric(vse);
    else setTimeout(vse, 1200);
  }, [stav]);

  if (stav === "?") return null;
  if (stav === "ne")
    return (
      <>
        <Login onLogin={() => setStav("ano")} />
        <Toaster position="top-center" />
      </>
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
              <Route path="dostihy" element={<Dostihy />} />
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
