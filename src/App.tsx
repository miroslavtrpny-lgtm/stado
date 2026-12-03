import { Suspense, lazy, useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { prihlasen } from "@/lib/db";
import Layout from "@/components/Layout";
import Login from "@/pages/Login";
const nactiPrehled = () => import("@/pages/Prehled");
const Prehled = lazy(nactiPrehled);
const nactiNastenka = () => import("@/pages/Nastenka");
const Nastenka = lazy(nactiNastenka);
const nactiInvestori = () => import("@/pages/Investori");
const Investori = lazy(nactiInvestori);
const nactiInvestorDetail = () => import("@/pages/InvestorDetail");
const InvestorDetail = lazy(nactiInvestorDetail);
const nactiVypis = () => import("@/pages/Vypis");
const Vypis = lazy(nactiVypis);
const nactiByty = () => import("@/pages/Byty");
const Byty = lazy(nactiByty);
const nactiBytDetail = () => import("@/pages/BytDetail");
const BytDetail = lazy(nactiBytDetail);
const nactiKlienti = () => import("@/pages/Klienti");
const Klienti = lazy(nactiKlienti);
const nactiKlientDetail = () => import("@/pages/KlientDetail");
const KlientDetail = lazy(nactiKlientDetail);
const nactiDostihy = () => import("@/pages/Dostihy");
const Dostihy = lazy(nactiDostihy);

export default function App() {
  const [stav, setStav] = useState<"?" | "ano" | "ne">("?");
  useEffect(() => {
    prihlasen().then((p) => setStav(p ? "ano" : "ne"));
  }, []);

  // po přihlášení v klidu stáhnout všechny stránky → přepínání bez „Načítám…“
  useEffect(() => {
    if (stav !== "ano") return;
    const vse = () => [nactiPrehled, nactiNastenka, nactiInvestori, nactiInvestorDetail, nactiVypis, nactiByty, nactiBytDetail, nactiKlienti, nactiKlientDetail, nactiDostihy].forEach((f) => f().catch(() => {}));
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
      <StoreProvider>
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
