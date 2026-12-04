// Dostihy: investoři, úvěroví klienti i partneři závodí jako koně na 3D dostihové dráze. Každý může mít svého koně (zlatý, diamantový…).
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";
import { dnes, investorStav, jmenoInvestora, jmenoKlienta, klientStav, type InvestorStav } from "@/lib/calc";
import { kc, kcKratce, parseCastka, pct } from "@/lib/format";
import { skore, statistikaUkolu, ziskProFirmu, type Osoba } from "@/lib/ukoly";
import { jmenoPartnera } from "@/lib/partneri";
import { Input } from "@/components/ui/input";
import { PageHeader, Prazdne } from "@/components/common";
import { Kun, SKINY, skinPro } from "@/components/Kun";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

type Metrika = "skore" | "body" | "spolehlivost" | "ziskFirme" | "ziskCelkem" | "zisk" | "vynos" | "roi" | "kapital" | "vklady";

/** Úkoly a zisk pro firmu jednoho člověka (stejné pro investora i klienta). */
interface Extra { body: number; spolehlivost: number | null; ziskFirme: number; skore: number }
const bodu = (n: number) => `${n.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} b.`;
const KC_ZA_BOD = 10_000;

type KlientStav = ReturnType<typeof klientStav>;

const METRIKY: Record<Metrika, { nazev: string; popis: string; hodnota: (s: InvestorStav, x: Extra) => number | null; klient: (s: KlientStav, x: Extra) => number | null; format: (n: number) => string; procenta?: boolean }> = {
  skore: { nazev: "Celkové skóre", popis: "body za úkoly + zisk, který člověk přinesl firmě, přepočtený na body", hodnota: (_, x) => x.skore, klient: (_, x) => x.skore, format: bodu },
  body: { nazev: "Body za úkoly", popis: "součet bodů za potvrzené úkoly (dřív = víc, po termínu méně)", hodnota: (_, x) => x.body, klient: (_, x) => x.body, format: bodu },
  spolehlivost: { nazev: "Spolehlivost", popis: "kolik úkolů odevzdal včas (počítají se i otevřené po termínu)", hodnota: (_, x) => x.spolehlivost, klient: (_, x) => x.spolehlivost, format: (n) => pct(n, 0), procenta: true },
  ziskFirme: { nazev: "Zisk pro firmu", popis: "skutečný zisk firmy z prodaných bytů, který tenhle člověk přinesl", hodnota: (_, x) => x.ziskFirme, klient: (_, x) => x.ziskFirme, format: kc },
  ziskCelkem: { nazev: "Zisk vč. rozjetých bytů", popis: "skutečný zisk + odhad z bytů, které ještě běží (u klienta jeho část po našem poplatku)", hodnota: (s) => s.realizovanyZisk + s.ocekavanyZisk, klient: (s) => s.ziskKlienta + s.ocekavanyZiskKlienta, format: kc },
  zisk: { nazev: "Skutečný zisk", popis: "jen z prodaných bytů", hodnota: (s) => s.realizovanyZisk, klient: (s) => s.ziskKlienta, format: kc },
  vynos: { nazev: "Výnos p.a.", popis: "skutečný roční výnos investora (klienti tu nemají data)", hodnota: (s) => s.vynosPa, klient: () => null, format: (n) => pct(n), procenta: true },
  roi: { nazev: "ROI celkem", popis: "investor: zisk ÷ vklady · klient: zisk ÷ náklady prodaných bytů", hodnota: (s) => s.roi, klient: (s) => s.roi, format: (n) => pct(n), procenta: true },
  kapital: { nazev: "Kapitál / schválený úvěr", popis: "investor: vklady + reinvestovaný zisk · klient: schválené úvěry", hodnota: (s) => s.kapital, klient: (s) => s.vyse, format: kc },
  vklady: { nazev: "Vloženo / využitý úvěr", popis: "investor: kolik poslal · klient: kolik úvěru je v bytech", hodnota: (s) => s.vklady, klient: (s) => s.vyuzito, format: kc },
};

interface Zavodnik {
  id: string;
  tabulka: "investori" | "klienti" | "partneri";
  jmeno: string;
  odkaz: string;
  created_at: string;
  kun: string | null | undefined;
  h: number | null;
  dres: string;
  skin: ReturnType<typeof skinPro>;
}

const DRESY = ["#e11d48", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#4f46e5", "#0f766e", "#be123c"];
const MEDAILE = ["🥇", "🥈", "🥉"];
const NAKLON = 54; // úhel kamery (stupně)
const DOBA = 3200; // délka závodu v ms

/** „1 bod = … Kč“ – kolik korun zisku pro firmu odpovídá jednomu bodu za úkoly. */
function KcZaBod({ hodnota, onUlozit }: { hodnota: number; onUlozit: (n: number) => Promise<void> }) {
  const [text, setText] = useState(String(hodnota));
  useEffect(() => setText(String(hodnota)), [hodnota]);
  const ulozit = () => {
    const n = parseCastka(text);
    if (n == null || n <= 0) { setText(String(hodnota)); return; }
    if (n !== hodnota) void onUlozit(Math.round(n));
  };
  return (
    <label className="flex items-center gap-1.5 text-sm">
      1 bod =
      <Input value={text} onChange={(e) => setText(e.target.value)} onBlur={ulozit} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className="num h-8 w-24" inputMode="numeric" aria-label="Kolik Kč zisku pro firmu je jeden bod" />
      Kč zisku
    </label>
  );
}

export default function Dostihy() {
  const { db, nacita, upravit, vlozit } = useStore();
  const [metrika, setMetrika] = useState<Metrika>("skore");
  const [sFirmou, setSFirmou] = useState(false);
  const [sKlienty, setSKlienty] = useState(true);
  const [sPartnery, setSPartnery] = useState(true);
  const [start, setStart] = useState(0);
  const [faze, setFaze] = useState<"start" | "bezi" | "cil">("start");
  const [vyber, setVyber] = useState<Zavodnik | null>(null);
  const [uzky, setUzky] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);

  useEffect(() => {
    const f = () => setUzky(window.innerWidth < 640);
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);

  const m = METRIKY[metrika];
  const nastaveniBodu = db.nastaveni.find((n) => n.klic === "kc_za_bod");
  const kcZaBod = Number(nastaveniBodu?.hodnota) > 0 ? Number(nastaveniBodu!.hodnota) : KC_ZA_BOD;
  const zavodnici = useMemo<Zavodnik[]>(() => {
    const zisky = ziskProFirmu(db);
    const d = dnes();
    const extra = (o: Osoba): Extra => {
      const st = statistikaUkolu(db.ukoly, o, d);
      const ziskFirme = zisky.get(`${o.typ}:${o.id}`) ?? 0;
      return { body: st.body, spolehlivost: st.spolehlivost, ziskFirme, skore: skore(st.body, ziskFirme, kcZaBod) };
    };
    const inv = db.investori
      .filter((i) => i.faze !== "ukonceno" && (sFirmou || !i.je_firma))
      .map((i) => ({ id: i.id, tabulka: "investori" as const, jmeno: jmenoInvestora(i), odkaz: `/investori/${i.id}`, created_at: i.created_at, kun: i.kun, h: m.hodnota(investorStav(i, db), extra({ typ: "investor", id: i.id })) }));
    const kl = sKlienty
      ? db.klienti.map((k) => ({ id: k.id, tabulka: "klienti" as const, jmeno: jmenoKlienta(k), odkaz: `/klienti/${k.id}`, created_at: k.created_at, kun: k.kun, h: m.klient(klientStav(k, db), extra({ typ: "klient", id: k.id })) }))
      : [];
    // partneři mají jen úkoly (body, spolehlivost); peněžní ukazatele u nich nejsou
    const jenUkoly: Metrika[] = ["skore", "body", "spolehlivost"];
    const par = sPartnery
      ? db.partneri.map((p) => {
          const x = extra({ typ: "partner", id: p.id });
          return { id: p.id, tabulka: "partneri" as const, jmeno: jmenoPartnera(p), odkaz: `/partneri/${p.id}`, created_at: p.created_at, kun: p.kun, h: jenUkoly.includes(metrika) ? m.hodnota({} as InvestorStav, x) : null };
        })
      : [];
    return [...inv, ...kl, ...par]
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((z, idx) => ({ ...z, dres: DRESY[idx % DRESY.length], skin: skinPro(z.id, z.kun) }))
      .sort((a, b) => (b.h ?? -Infinity) - (a.h ?? -Infinity));
  }, [db, m, metrika, sFirmou, sKlienty, sPartnery, kcZaBod]);

  // dráhy podle pořadí v evidenci (ať kůň neskáče mezi dráhami při změně ukazatele)
  const drahy = useMemo(() => [...zavodnici].sort((a, b) => a.created_at.localeCompare(b.created_at)), [zavodnici]);
  const max = Math.max(0, ...zavodnici.map((z) => z.h ?? 0));

  useEffect(() => {
    setFaze("start");
    let t2 = 0;
    const t1 = window.setTimeout(() => {
      setFaze("bezi");
      t2 = window.setTimeout(() => setFaze("cil"), DOBA);
    }, 350);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [metrika, sFirmou, sKlienty, sPartnery, start, zavodnici.length]);

  if (nacita) return null;

  const L = uzky ? 46 : 62; // šířka jedné dráhy na zemi
  const okraj = uzky ? 16 : 22;
  const vyskaPlochy = drahy.length * L + 2 * okraj;
  const velikostKone = uzky ? 64 : 92;
  const vyskaSceny = Math.round(vyskaPlochy * Math.cos((NAKLON * Math.PI) / 180) + (uzky ? 120 : 150));
  const START = uzky ? 22 : 15; // kůň stojí za startovní čarou celý viditelný
  const CIL = 91;
  const xPozice = (h: number | null) => {
    if (faze === "start" || h == null || h <= 0 || max <= 0) return START;
    return START + (h / max) * (CIL - START);
  };
  const poradi = new Map(zavodnici.map((z, idx) => [z.id, idx]));

  return (
    <div className="space-y-6">
      <style>{`
        @keyframes prach { 0%{opacity:.7;transform:translate(0,0) scale(.4)} 100%{opacity:0;transform:translate(-26px,-10px) scale(1.4)} }
        @keyframes vlajka { 0%,100%{transform:skewY(0)} 50%{transform:skewY(-8deg)} }
        .prach span{position:absolute;bottom:2px;width:10px;height:10px;border-radius:50%;background:#d6b48a;animation:prach .6s linear infinite}
      `}</style>

      <PageHeader title="Dostihy" sub="Kdo vede – investoři, úvěroví klienti i partneři? Klikni na koně v tabulce a vyber mu vzhled.">
        <Button variant="outline" onClick={() => setStart((x) => x + 1)}><RotateCcw className="size-4" /> Znovu odstartovat</Button>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <Select value={metrika} onValueChange={(v) => setMetrika(v as Metrika)}>
          <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(METRIKY).map(([k, v]) => <SelectItem key={k} value={k}>{v.nazev}</SelectItem>)}</SelectContent>
        </Select>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><Switch checked={sKlienty} onCheckedChange={setSKlienty} /> Úvěroví klienti</label>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><Switch checked={sPartnery} onCheckedChange={setSPartnery} /> Partneři</label>
        <label className="flex cursor-pointer items-center gap-2 text-sm"><Switch checked={sFirmou} onCheckedChange={setSFirmou} /> Firma</label>
        {metrika === "skore" && <KcZaBod hodnota={kcZaBod} onUlozit={async (n) => {
          if (nastaveniBodu) await upravit("nastaveni", nastaveniBodu.id, { hodnota: String(n) });
          else await vlozit("nastaveni", { klic: "kc_za_bod", hodnota: String(n) });
        }} />}
        <span className="text-xs text-muted-foreground">{m.popis}</span>
      </div>

      {zavodnici.length === 0 ? <Prazdne>Zatím nikdo nezávodí – přidej investory nebo úvěrové klienty.</Prazdne> : (
        <>
          {/* ======== 3D SCÉNA ======== */}
          <div className="relative -mx-4 overflow-hidden select-none sm:mx-0 sm:rounded-2xl sm:border" style={{ height: vyskaSceny, background: "linear-gradient(#5fb4f0 0%, #a9dcfb 22%, #dff3ff 34%)" }}>
            {/* mraky */}
            <div className="absolute left-[8%] top-3 h-5 w-20 rounded-full bg-white/80 blur-[1px]" />
            <div className="absolute left-[55%] top-6 h-4 w-28 rounded-full bg-white/70 blur-[1px]" />
            {/* tribuna */}
            <div className="absolute inset-x-0" style={{ top: uzky ? 28 : 34, height: uzky ? 56 : 70 }}>
              <div className="absolute inset-x-[4%] top-0 h-3 rounded-t-md" style={{ background: "linear-gradient(#7f1d1d,#991b1b)" }} />
              <div className="absolute inset-x-[4%] top-3 h-1.5" style={{ background: "repeating-linear-gradient(90deg,#fff 0 14px,#b91c1c 14px 28px)" }} />
              <div className="absolute inset-x-[4%] bottom-0 top-[18px]" style={{
                backgroundColor: "#334155",
                backgroundImage: "radial-gradient(circle at 3px 3px,#fca5a5 2px,transparent 2.5px),radial-gradient(circle at 9px 6px,#fde68a 2px,transparent 2.5px),radial-gradient(circle at 6px 10px,#93c5fd 2px,transparent 2.5px),radial-gradient(circle at 12px 2px,#f5f5f4 2px,transparent 2.5px)",
                backgroundSize: "14px 13px",
              }} />
              {[12, 38, 64, 88].map((x) => (
                <div key={x} className="absolute -top-5" style={{ left: `${x}%` }}>
                  <div className="h-6 w-0.5 bg-slate-600" />
                  <div className="absolute left-0.5 top-0 h-3 w-5 origin-left" style={{ background: DRESY[x % DRESY.length], animation: "vlajka 1.2s ease-in-out infinite" }} />
                </div>
              ))}
            </div>
            {/* tráva v dálce */}
            <div className="absolute inset-x-0" style={{ top: uzky ? 84 : 104, bottom: 0, background: "linear-gradient(#3f8f3a,#2f7a2c)" }} />

            {/* 3D plocha */}
            <div className="absolute inset-x-0 bottom-0" style={{ height: vyskaPlochy, perspective: uzky ? 700 : 1000, perspectiveOrigin: "50% -30%" }}>
              <div className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: `rotateX(${NAKLON}deg) translateZ(0)`, transformOrigin: "50% 100%", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}>
                {/* tráva + pruhy sekání */}
                <div className="absolute inset-0" style={{ background: "repeating-linear-gradient(90deg,#3a8a35 0 60px,#348030 60px 120px)" }} />
                {/* hlína */}
                <div className="absolute inset-x-0" style={{ top: okraj, bottom: okraj, background: "linear-gradient(#b98654,#a87444)", boxShadow: "inset 0 0 30px rgba(0,0,0,.25)" }}>
                  <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "repeating-linear-gradient(90deg,transparent 0 3px,rgba(0,0,0,.18) 3px 4px)" }} />
                  {/* čáry drah */}
                  {drahy.slice(1).map((_, i) => <div key={i} className="absolute inset-x-0 h-px bg-white/35" style={{ top: (i + 1) * L }} />)}
                  {/* start */}
                  <div className="absolute inset-y-0 w-1 bg-white/80" style={{ left: `${START}%` }} />
                  {/* cíl – šachovnice */}
                  <div className="absolute inset-y-0 w-3" style={{ left: `${CIL}%`, backgroundImage: "repeating-conic-gradient(#111 0 25%,#fff 0 50%)", backgroundSize: "6px 6px" }} />
                  {/* metry */}
                  {[30, 50, 70].map((x) => <div key={x} className="absolute inset-y-0 w-px bg-white/20" style={{ left: `${x}%` }} />)}
                </div>
                {/* zábradlí (stojí kolmo k zemi) */}
                {[okraj - 2, vyskaPlochy - okraj + 2].map((y, i) => (
                  <div key={i} className="absolute inset-x-0 h-4" style={{ top: y - 16, transformOrigin: "50% 100%", transform: "rotateX(-90deg)" }}>
                    <div className="absolute inset-x-0 top-0 h-1 rounded bg-white shadow" />
                    <div className="absolute inset-x-0 top-0 bottom-0" style={{ backgroundImage: "repeating-linear-gradient(90deg,#fff 0 2px,transparent 2px 40px)" }} />
                  </div>
                ))}
                {/* cílový sloup */}
                <div className="absolute" style={{ left: `${CIL}%`, top: okraj - 2, transformOrigin: "0 0", transform: "rotateX(-90deg)" }}>
                  <div className="absolute bottom-0 left-0 h-16 w-1 bg-white shadow" />
                  <div className="absolute bottom-14 -left-5 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white shadow">CÍL</div>
                </div>

                {/* koně */}
                {drahy.map((z, d) => {
                  const misto = poradi.get(z.id) ?? 0;
                  const x = xPozice(z.h);
                  const y = okraj + d * L + L * 0.78;
                  return (
                    // pohyb přes transform (běží na grafické kartě, nepřepočítává stránku)
                    <div key={z.id} className="absolute left-0 h-0 w-full" style={{
                      top: y, transformStyle: "preserve-3d", willChange: "transform", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden",
                      transform: `translateX(${x}%)`,
                      transition: faze === "start" ? "none" : `transform ${DOBA}ms cubic-bezier(.25,.6,.3,1)`,
                    }}>
                    <div className="absolute left-0 top-0 h-0 w-0" style={{ transformStyle: "preserve-3d", transform: `rotateX(-${NAKLON}deg)`, transformOrigin: "0 0" }}>
                      <div className="absolute bottom-0 right-0 flex flex-col items-end">
                        <div className={cn("mb-0.5 max-w-[96px] truncate rounded-full sm:max-w-[150px] px-1.5 py-px text-[10px] font-bold text-white shadow", faze === "cil" && misto === 0 && (z.h ?? 0) > 0 && "ring-2 ring-yellow-300")} style={{ background: z.dres }}>
                          {faze === "cil" && misto < 3 && (z.h ?? 0) > 0 ? MEDAILE[misto] + " " : ""}{z.jmeno}
                        </div>
                        <div className="relative">
                          {faze === "bezi" && <div className="prach absolute -left-1 bottom-0"><span /><span style={{ animationDelay: ".2s", left: 6 }} /><span style={{ animationDelay: ".4s", left: 2 }} /></div>}
                          <Kun skin={z.skin} dres={z.dres} cislo={d + 1} bezi={faze === "bezi"} velikost={velikostKone} lehky />
                        </div>
                      </div>
                    </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ======== VÝSLEDKY ======== */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
            <div className="grid grid-cols-3 items-end gap-2 lg:col-span-2">
              {[1, 0, 2].map((idx) => {
                const z = zavodnici[idx];
                if (!z) return <div key={idx} />;
                const vyska = idx === 0 ? "h-24" : idx === 1 ? "h-16" : "h-11";
                return (
                  <button key={z.id} onClick={() => setVyber(z)} className="flex min-w-0 flex-col items-center text-center">
                    <Kun skin={z.skin} dres={z.dres} velikost={uzky ? (idx === 0 ? 70 : 56) : idx === 0 ? 92 : 72} className="h-auto max-w-full" />
                    <div className="mt-1 line-clamp-2 text-xs font-semibold leading-tight sm:text-sm">{MEDAILE[idx]} {z.jmeno}</div>
                    <div className="num text-xs text-muted-foreground">{z.h == null ? "–" : m.format(z.h)}</div>
                    <div className={cn("mt-2 flex w-full items-start justify-center rounded-t-lg border border-b-0 pt-1.5 text-lg font-black", vyska)}
                      style={{ background: idx === 0 ? "linear-gradient(#fde68a,#f59e0b)" : idx === 1 ? "linear-gradient(#f4f4f5,#a1a1aa)" : "linear-gradient(#f6c99a,#b8692e)", color: "#1f1309" }}>{idx + 1}</div>
                  </button>
                );
              })}
            </div>

            <ol className="divide-y rounded-xl border bg-card lg:col-span-3">
              {zavodnici.map((z, idx) => (
                <li key={z.id} className="flex items-center gap-3 px-3 py-2">
                  <span className="num w-6 text-center text-sm font-black" style={{ color: z.dres }}>{idx + 1}.</span>
                  <button onClick={() => setVyber(z)} className="shrink-0 rounded-lg p-0.5 hover:bg-muted" title="Změnit koně">
                    <Kun skin={z.skin} dres={z.dres} velikost={52} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <Link to={z.odkaz} className="flex min-w-0 items-center gap-1.5 text-sm font-medium hover:underline"><span className="truncate">{z.jmeno}</span>{z.tabulka === "klienti" && <span className="shrink-0 rounded bg-violet-500/15 px-1 py-px text-[10px] font-bold text-violet-600 dark:text-violet-300">KLIENT</span>}</Link>
                    <button onClick={() => setVyber(z)} className="text-xs text-muted-foreground hover:text-foreground">{z.skin.nazev} kůň · změnit</button>
                  </div>
                  <span className="num shrink-0 text-sm font-semibold">{z.h == null ? <span className="font-normal text-muted-foreground">bez dat</span> : m.format(z.h)}</span>
                </li>
              ))}
            </ol>
          </div>

          {zavodnici.length > 1 && zavodnici[0].h != null && zavodnici[1].h != null && (
            <p className="text-sm text-muted-foreground">
              Vede <span className="font-semibold text-foreground">{zavodnici[0].jmeno}</span> o{" "}
              {m.procenta ? pct(zavodnici[0].h! - zavodnici[1].h!) : m.format === kc ? kcKratce(zavodnici[0].h! - zavodnici[1].h!) : m.format(zavodnici[0].h! - zavodnici[1].h!)} před{" "}
              <span className="font-semibold text-foreground">{zavodnici[1].jmeno}</span>.
            </p>
          )}
        </>
      )}

      {/* výběr koně */}
      <Dialog open={!!vyber} onOpenChange={(o) => !o && setVyber(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Kůň pro {vyber?.jmeno ?? ""}</DialogTitle>
            <DialogDescription>Vyber vzhled. Uloží se a uvidíš ho při každém závodě.</DialogDescription>
          </DialogHeader>
          {vyber && (["legendární", "vzácný", "běžný"] as const).map((v) => (
            <div key={v}>
              <div className="mb-2 mt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{v === "legendární" ? "✨ Legendární" : v === "vzácný" ? "💎 Vzácní" : "Klasičtí"}</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SKINY.filter((s) => s.vzacnost === v).map((s) => {
                  const aktualni = skinPro(vyber.id, vyber.kun).id === s.id;
                  return (
                    <button key={s.id}
                      onClick={async () => { await upravit(vyber.tabulka, vyber.id, { kun: s.id }); setVyber(null); }}
                      className={cn("flex flex-col items-center rounded-xl border p-2 transition hover:border-primary", aktualni && "border-primary bg-accent")}>
                      <Kun skin={s} dres={zavodnici.find((z) => z.id === vyber.id)?.dres} velikost={96} bezi />
                      <span className="mt-1 text-sm font-medium">{s.nazev}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </DialogContent>
      </Dialog>
    </div>
  );
}
