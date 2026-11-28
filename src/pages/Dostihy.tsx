// Dostihy: investoři závodí jako koně podle zvoleného ukazatele.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Flag, RotateCcw, Trophy } from "lucide-react";
import { useStore } from "@/lib/store";
import { investorStav, jmenoInvestora, type InvestorStav } from "@/lib/calc";
import { kc, kcKratce, pct } from "@/lib/format";
import { PageHeader, Prazdne } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Metrika = "ziskCelkem" | "zisk" | "vynos" | "roi" | "kapital" | "vklady";

const METRIKY: Record<Metrika, { nazev: string; popis: string; hodnota: (s: InvestorStav) => number | null; format: (n: number) => string }> = {
  ziskCelkem: { nazev: "Zisk vč. rozjetých bytů", popis: "skutečný zisk + odhad z bytů, které ještě běží", hodnota: (s) => s.realizovanyZisk + s.ocekavanyZisk, format: kc },
  zisk: { nazev: "Skutečný zisk", popis: "jen z prodaných bytů", hodnota: (s) => s.realizovanyZisk, format: kc },
  vynos: { nazev: "Výnos p.a.", popis: "skutečný roční výnos (po 3 měsících od začátku)", hodnota: (s) => s.vynosPa, format: (n) => pct(n) },
  roi: { nazev: "ROI celkem", popis: "zisk ÷ vklady", hodnota: (s) => s.roi, format: (n) => pct(n) },
  kapital: { nazev: "Kapitál v poolu", popis: "vklady + reinvestovaný zisk", hodnota: (s) => s.kapital, format: kc },
  vklady: { nazev: "Vloženo", popis: "kolik kdo poslal", hodnota: (s) => s.vklady, format: kc },
};

const BARVY = ["#e11d48", "#2563eb", "#16a34a", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#4f46e5"];
const MEDAILE = ["🥇", "🥈", "🥉"];

export default function Dostihy() {
  const { db, nacita } = useStore();
  const [metrika, setMetrika] = useState<Metrika>("ziskCelkem");
  const [sFirmou, setSFirmou] = useState(false);
  const [start, setStart] = useState(0); // přepnutím se závod spustí znovu
  const [bezi, setBezi] = useState(false);

  const m = METRIKY[metrika];
  const zavodnici = useMemo(() => {
    return db.investori
      .filter((i) => i.faze !== "ukonceno" && (sFirmou || !i.je_firma))
      .map((i) => {
        const s = investorStav(i, db);
        return { i, s, h: m.hodnota(s) };
      })
      .sort((a, b) => (b.h ?? -Infinity) - (a.h ?? -Infinity));
  }, [db, m, sFirmou]);

  const max = Math.max(0, ...zavodnici.map((z) => z.h ?? 0));

  useEffect(() => {
    setBezi(false);
    const t = requestAnimationFrame(() => requestAnimationFrame(() => setBezi(true)));
    return () => cancelAnimationFrame(t);
  }, [metrika, sFirmou, start, db]);

  if (nacita) return null;

  const pozice = (h: number | null) => (!bezi || h == null || h <= 0 || max <= 0 ? 0 : (h / max) * 100);

  return (
    <div className="space-y-6">
      <style>{`
        @keyframes cval { 0%,100% { transform: translateY(0) scaleX(-1) } 50% { transform: translateY(-3px) scaleX(-1) } }
        .kun { display:inline-block; transform: scaleX(-1); }
        .kun.bezi { animation: cval .28s ease-in-out 10; }
        .draha { transition: left 2.6s cubic-bezier(.2,.7,.25,1); }
        .cil { background-image: repeating-conic-gradient(var(--foreground) 0 25%, transparent 0 50%); background-size: 8px 8px; opacity: .55; }
      `}</style>

      <PageHeader title="Dostihy" sub="Kdo z investorů vede? Koně běží podle zvoleného ukazatele, vítěz je v cíli.">
        <Button variant="outline" onClick={() => setStart((x) => x + 1)}><RotateCcw className="size-4" /> Znovu odstartovat</Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={metrika} onValueChange={(v) => setMetrika(v as Metrika)}>
          <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
          <SelectContent>
            {Object.entries(METRIKY).map(([k, v]) => <SelectItem key={k} value={k}>{v.nazev}</SelectItem>)}
          </SelectContent>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Switch checked={sFirmou} onCheckedChange={setSFirmou} /> Závodí i firma
        </label>
        <span className="text-xs text-muted-foreground">{m.popis}</span>
      </div>

      {zavodnici.length === 0 ? <Prazdne>Zatím nikdo nezávodí – přidej investory.</Prazdne> : (
        <>
          {/* stupně vítězů */}
          <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
            {[1, 0, 2].map((idx) => {
              const z = zavodnici[idx];
              if (!z) return <div key={idx} />;
              const vyska = idx === 0 ? "h-28 sm:h-32" : idx === 1 ? "h-20 sm:h-24" : "h-14 sm:h-16";
              return (
                <Link key={z.i.id} to={`/investori/${z.i.id}`} className="flex flex-col items-center text-center">
                  <div className="text-2xl sm:text-3xl">{MEDAILE[idx]}</div>
                  <div className="mt-1 line-clamp-1 text-sm font-semibold">{jmenoInvestora(z.i)}</div>
                  <div className="num text-xs text-muted-foreground">{z.h == null ? "–" : m.format(z.h)}</div>
                  <div className={cn("mt-2 flex w-full items-start justify-center rounded-t-lg border border-b-0 pt-2 text-lg font-bold text-muted-foreground", vyska, idx === 0 ? "bg-accent" : "bg-card")}>{idx + 1}.</div>
                </Link>
              );
            })}
          </div>

          {/* závodní dráha */}
          <div className="overflow-hidden rounded-xl border bg-card">
            <div className="flex items-center justify-between border-b px-4 py-2 text-xs text-muted-foreground">
              <span>START</span>
              <span className="flex items-center gap-1"><Flag className="size-3.5" /> CÍL</span>
            </div>
            <ol>
              {zavodnici.map((z, idx) => {
                const barva = BARVY[idx % BARVY.length];
                const p = pozice(z.h);
                return (
                  <li key={z.i.id} className="relative border-b last:border-b-0" style={{ background: idx % 2 ? "transparent" : "color-mix(in oklab, var(--muted) 45%, transparent)" }}>
                    <div className="flex items-center gap-3 px-3 pt-2 text-sm">
                      <span className="num w-6 shrink-0 text-center font-bold" style={{ color: barva }}>{idx + 1}.</span>
                      <Link to={`/investori/${z.i.id}`} className="min-w-0 flex-1 truncate font-medium hover:underline">{jmenoInvestora(z.i)}</Link>
                      <span className="num shrink-0 font-semibold">{z.h == null ? <span className="text-muted-foreground">zatím bez dat</span> : m.format(z.h)}</span>
                    </div>
                    <div className="relative mx-3 mb-2 mt-1 h-12">
                      {/* dráha */}
                      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 border-t border-dashed" />
                      <div className="cil absolute inset-y-0 right-0 w-2" />
                      {/* stopa */}
                      <div className="draha absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-40" style={{ left: 0, width: `calc(${p}% * 0.9)`, background: barva, transition: "width 2.6s cubic-bezier(.2,.7,.25,1)" }} />
                      {/* kůň */}
                      <div className="draha absolute top-1/2 -translate-y-1/2" style={{ left: `calc(${p}% * 0.9)` }}>
                        <span className={cn("kun text-[40px] leading-none", bezi && "bezi")} role="img" aria-label="kůň">🏇</span>
                        {idx === 0 && bezi && z.h != null && z.h > 0 && <Trophy className="absolute -right-3 -top-2 size-4 text-warn" />}
                        <span className="absolute -bottom-0.5 left-1/2 size-2 -translate-x-1/2 rounded-full" style={{ background: barva }} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {zavodnici.length > 1 && zavodnici[0].h != null && zavodnici[1].h != null && (
            <p className="text-sm text-muted-foreground">
              Vede <span className="font-semibold text-foreground">{jmenoInvestora(zavodnici[0].i)}</span>
              {" "}o {metrika === "vynos" || metrika === "roi" ? pct(zavodnici[0].h! - zavodnici[1].h!) : kcKratce(zavodnici[0].h! - zavodnici[1].h!)} před
              {" "}<span className="font-semibold text-foreground">{jmenoInvestora(zavodnici[1].i)}</span>.
            </p>
          )}
        </>
      )}
    </div>
  );
}
