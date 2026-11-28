import { Suspense, lazy, useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { prihlasen } from "@/lib/db";
import Layout from "@/components/Layout";
import Login from "@/pages/Login";
const Prehled = lazy(() => import("@/pages/Prehled"));
const Nastenka = lazy(() => import("@/pages/Nastenka"));
const Investori = lazy(() => import("@/pages/Investori"));
const InvestorDetail = lazy(() => import("@/pages/InvestorDetail"));
const Vypis = lazy(() => import("@/pages/Vypis"));
const Byty = lazy(() => import("@/pages/Byty"));
const BytDetail = lazy(() => import("@/pages/BytDetail"));
const Klienti = lazy(() => import("@/pages/Klienti"));
const KlientDetail = lazy(() => import("@/pages/KlientDetail"));
const Dostihy = lazy(() => import("@/pages/Dostihy"));

export default function App() {
  const [stav, setStav] = useState<"?" | "ano" | "ne">("?");
  useEffect(() => {
    prihlasen().then((p) => setStav(p ? "ano" : "ne"));
  }, []);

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
