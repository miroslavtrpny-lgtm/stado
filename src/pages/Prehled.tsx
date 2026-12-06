import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Banknote, Building2, CalendarClock, CheckCircle2, Clock, Coins, Hammer, Landmark, Lightbulb, PiggyBank, Siren, Timer, TrendingUp, Users, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/lib/store";
import { aktualniByty, doporuceni, jmenoInvestora, nazevBytu, prehled, ziskFirmy, ziskPoMesicich, type Doporuceni } from "@/lib/calc";
import { BYT_FAZE } from "@/lib/types";
import { datum, kc, kcKratce, pct, sklon } from "@/lib/format";
import { PageHeader, Panel, Prazdne, Stat } from "@/components/common";
import { cn } from "@/lib/utils";
import { ZeptejSePoradce } from "@/components/ZeptejSePoradce";

const tip = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--popover-foreground)" },
  labelStyle: { color: "var(--muted-foreground)" },
};

const UROVEN = {
  akce: { nazev: "Udělej hned", barva: "var(--bad)", Icon: Siren },
  pozor: { nazev: "Pohlídej", barva: "var(--warn)", Icon: AlertTriangle },
  tip: { nazev: "Tip", barva: "#2563eb", Icon: Lightbulb },
} as const;

const TYP_IKONA = { financovani: Banknote, konec: CalendarClock, volne: PiggyBank, klient: Landmark, reko: Hammer, prodej: Timer, data: AlertTriangle } as const;

function KartaDoporuceni({ d }: { d: Doporuceni }) {
  const u = UROVEN[d.uroven];
  const Ikona = TYP_IKONA[d.typ];
  return (
    <Link to={d.odkaz} className="group flex gap-3 rounded-xl border bg-card p-3 transition hover:shadow-sm"
      style={{ borderLeft: `4px solid ${u.barva}`, background: `color-mix(in oklab, ${u.barva} 6%, var(--card))` }}>
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklab, ${u.barva} 16%, transparent)`, color: u.barva }}>
        <Ikona className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold leading-snug">{d.titulek}</div>
        <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{d.text}</div>
        <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold" style={{ color: u.barva }}>
          {d.akce} <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}

export default function Prehled() {
  const { db, nacita, chybaNacteni } = useStore();
  const [vse, setVse] = useState(false);
  if (nacita) return <div className="text-sm text-muted-foreground">Načítám…</div>;
  if (chybaNacteni && !db.byty.length && !db.klienti.length && !db.investori.length)
    return <Prazdne>Data se nepodařilo načíst ({chybaNacteni}). Zkus „Zkusit znovu“ nahoře.</Prazdne>;
  const p = prehled(db);
  const dop = doporuceni(db);
  const zf = ziskFirmy(db);
  const pocty = { akce: dop.filter((d) => d.uroven === "akce").length, pozor: dop.filter((d) => d.uroven === "pozor").length, tip: dop.filter((d) => d.uroven === "tip").length };
  const zobrazit = vse ? dop : dop.slice(0, 4);
  const mesice = ziskPoMesicich(db).map((m) => ({ ...m, popisek: m.mesic.slice(5) + "/" + m.mesic.slice(2, 4) }));
  const rozdeleni = [
    { nazev: "V bytech", hodnota: p.vBytech, barva: "#2563eb" },
    { nazev: "V rekonstrukci", hodnota: p.vReko, barva: "#ea580c" },
    { nazev: "Volné", hodnota: p.volne, barva: "#16a34a" },
  ].filter((x) => x.hodnota > 0);
  const faze = BYT_FAZE.map((f) => ({ id: f.id, nazev: f.nazev, pocet: aktualniByty(db).filter((b) => b.faze === f.id).length, barva: f.barva }));
  const top = [...p.stavy].filter((x) => !x.i.je_firma).sort((a, b) => b.s.kapital - a.s.kapital);

  return (
    <div className="space-y-6">
      <PageHeader title="Přehled" sub={`${sklon(p.pocetInvestoru, "aktivní investor", "aktivní investoři", "aktivních investorů")} · ${sklon(p.aktivniByty, "rozjetý byt", "rozjeté byty", "rozjetých bytů")} · ${sklon(p.prodaneByty, "prodaný", "prodané", "prodaných")}`} />

      {/* ===== CO DĚLAT TEĎ ===== */}
      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold">Co dělat teď</h2>
          <div className="order-last w-full sm:order-none sm:ml-auto sm:w-auto"><ZeptejSePoradce /></div>
          {(["akce", "pozor", "tip"] as const).map((u) => pocty[u] > 0 && (
            <span key={u} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold" style={{ background: `color-mix(in oklab, ${UROVEN[u].barva} 14%, transparent)`, color: UROVEN[u].barva }}>
              {pocty[u]}× {UROVEN[u].nazev}
            </span>
          ))}
        </div>
        {dop.length === 0 ? (
          <div className="flex items-center gap-3 rounded-xl border border-good/30 bg-good/10 p-4 text-sm font-medium text-good">
            <CheckCircle2 className="size-5" /> Všechno je v pořádku, nic nečeká.
          </div>
        ) : (
          <>
            <div className="grid gap-2.5 md:grid-cols-2">
              {zobrazit.map((d, i) => <KartaDoporuceni key={i} d={d} />)}
            </div>
            {dop.length > 4 && (
              <button onClick={() => setVse((x) => !x)} className="mt-2.5 w-full rounded-lg border border-dashed py-2 text-sm font-medium text-muted-foreground hover:bg-muted">
                {vse ? "Zobrazit méně" : `Zobrazit všech ${dop.length} doporučení`}
              </button>
            )}
          </>
        )}
      </section>

      {/* ===== HLAVNÍ ČÍSLA ===== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Wallet} barva="var(--good)" zvyraznit label="Volné k použití" value={kcKratce(p.volne)} tone="good" sub="nepřiřazené žádnému bytu" />
        <Stat icon={Coins} barva="#0f766e" label="Kapitál v poolu" value={kcKratce(p.kapital)} sub={`vloženo ${kcKratce(p.vlozeno)} + zisk`} />
        <Stat icon={Building2} barva="#2563eb" label="V bytech + reko" value={kcKratce(p.vBytech + p.vReko)} sub={`byty ${kcKratce(p.vBytech)} · reko ${kcKratce(p.vReko)}`} />
        <Stat icon={TrendingUp} barva="#16a34a" zvyraznit label="Zisk z prodejů" value={kcKratce(p.ziskCelkem)} tone="good" sub={`průměr ${kcKratce(p.prumernyZisk)} / byt`} />
        <Stat icon={Landmark} barva="#7c3aed" label="Volný úvěr klientů" value={kcKratce(p.uverZbyva)} sub="nevyužitá kapacita" />
        <Stat icon={TrendingUp} barva="#0891b2" label="Průměrné ROI bytu" value={pct(p.prumerneRoi)} sub="zisk ÷ náklady" />
        <Stat icon={Clock} barva="#a16207" label="Průměrná délka flipu" value={p.prumernaDelka != null ? `${p.prumernaDelka} dní` : "–"} sub="od koupě po prodej" />
        <Stat icon={Banknote} barva="#db2777" zvyraznit label="Zisk firmy" value={kcKratce(zf.realizovano)} sub={`+ čeká ${kcKratce(zf.ocekavano)} z rozjetých`} />
      </div>

      <Panel title={<span className="flex items-center gap-2"><Banknote className="size-4 text-[#db2777]" /> Zisk firmy</span>}
        action={<span className="num text-sm font-bold text-good">{kc(zf.realizovano)} <span className="font-medium text-muted-foreground">+ {kc(zf.ocekavano)} čeká</span></span>}>
        {zf.radky.length === 0 ? <Prazdne>Zatím žádný zisk firmy. Počítá se z marží bytů za peníze firmy a z poplatků 25/35 % z flipů klientů.</Prazdne> : (
          <ul className="divide-y">
            {[...zf.radky].sort((a, b) => Number(a.odhad) - Number(b.odhad) || b.castka - a.castka).map((r) => (
              <li key={r.byt.id + r.druh}>
                <Link to={`/byty/${r.byt.id}`} className="flex items-center gap-3 py-2 hover:opacity-80">
                  <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase", r.druh === "marze" ? "bg-primary/15 text-primary" : "bg-[#db2777]/15 text-[#db2777]")}>{r.druh === "marze" ? "Marže" : "Poplatek"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{nazevBytu(r.byt)}</div>
                    <div className="truncate text-xs text-muted-foreground">{r.popis}</div>
                  </div>
                  <div className="num shrink-0 text-right text-sm">
                    <div className={cn("font-semibold", r.castka >= 0 ? "text-good" : "text-bad")}>{r.odhad ? "≈ " : ""}{kc(r.castka)}</div>
                    <div className="text-[11px] text-muted-foreground">{r.odhad ? "očekávaný" : "hotovo"}</div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <Panel title="Kde jsou peníze">
          {rozdeleni.length === 0 ? <Prazdne>Zatím žádný kapitál.</Prazdne> : (
            <div className="flex items-center gap-4 lg:block">
              <div className="h-36 w-36 shrink-0 lg:h-44 lg:w-full">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={rozdeleni} dataKey="hodnota" nameKey="nazev" innerRadius="62%" outerRadius="95%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                      {rozdeleni.map((r) => <Cell key={r.nazev} fill={r.barva} />)}
                    </Pie>
                    <Tooltip {...tip} formatter={(v) => kc(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="min-w-0 flex-1 space-y-1.5 text-sm lg:mt-3">
                {rozdeleni.map((r) => (
                  <li key={r.nazev} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 whitespace-nowrap"><span className="size-2.5 rounded-sm" style={{ background: r.barva }} />{r.nazev}</span>
                    <span className="num font-semibold">{kcKratce(r.hodnota)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>

        <Panel title="Zisk z prodejů po měsících" className="lg:col-span-2">
          {mesice.length === 0 ? <Prazdne>Zatím nic prodáno.</Prazdne> : (
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={mesice} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="popisek" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => kcKratce(v)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={64} />
                  <Tooltip {...tip} formatter={(v) => [kc(Number(v)), "Zisk"]} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="zisk" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Byty podle fáze" action={<Link to="/nastenka" className="text-xs font-semibold text-primary hover:underline">Nástěnka →</Link>}>
          <ul className="space-y-2">
            {faze.map((f) => (
              <li key={f.id} className="flex items-center gap-3 text-sm">
                <span className="w-28 shrink-0 truncate text-muted-foreground sm:w-32">{f.nazev}</span>
                <div className="h-5 min-w-0 flex-1 overflow-hidden rounded bg-muted">
                  <div className="h-full rounded" style={{ width: `${Math.max(f.pocet ? 6 : 0, (f.pocet / Math.max(1, aktualniByty(db).length)) * 100)}%`, background: f.barva }} />
                </div>
                <span className="num w-6 text-right font-semibold">{f.pocet}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={<span className="flex items-center gap-2"><Users className="size-4" /> Investoři</span>} action={<Link to="/investori" className="text-xs font-semibold text-primary hover:underline">Všichni →</Link>}>
          {top.length === 0 ? <Prazdne>Přidej prvního investora.</Prazdne> : (
            <ul className="divide-y">
              {top.slice(0, 6).map(({ i, s }) => (
                <li key={i.id}>
                  <Link to={`/investori/${i.id}`} className="flex items-center gap-3 py-2 hover:opacity-80">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{jmenoInvestora(i)}</div>
                      <div className={cn("text-xs text-muted-foreground", s.dnyDoKonce != null && s.dnyDoKonce <= 60 && "font-semibold text-warn")}>
                        konec {datum(s.konec)}{s.vynosPa != null && ` · ${pct(s.vynosPa)} p.a.`}
                      </div>
                    </div>
                    <div className="num text-right text-sm">
                      <div className="font-semibold">{kcKratce(s.kapital)}</div>
                      <div className={cn("text-xs", s.volne > 0 ? "font-semibold text-good" : s.volne < 0 ? "text-bad" : "text-muted-foreground")}>volné {kcKratce(s.volne)}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
