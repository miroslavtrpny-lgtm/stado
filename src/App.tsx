import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { StoreProvider } from "@/lib/store";
import { prihlasen } from "@/lib/db";
import Layout from "@/components/Layout";
import Login from "@/pages/Login";
import Prehled from "@/pages/Prehled";
import Nastenka from "@/pages/Nastenka";
import Investori from "@/pages/Investori";
import InvestorDetail from "@/pages/InvestorDetail";
import Vypis from "@/pages/Vypis";
import Byty from "@/pages/Byty";
import BytDetail from "@/pages/BytDetail";
import Klienti from "@/pages/Klienti";
import KlientDetail from "@/pages/KlientDetail";
import Dostihy from "@/pages/Dostihy";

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
        </HashRouter>
        <Toaster position="top-center" />
      </StoreProvider>
    </TooltipProvider>
  );
}
