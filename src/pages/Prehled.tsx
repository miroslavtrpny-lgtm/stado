import { Link } from "react-router-dom";
import { AlertTriangle, Bell, Info } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useStore } from "@/lib/store";
import { jmenoInvestora, novinky, prehled, ziskPoMesicich } from "@/lib/calc";
import { BYT_FAZE } from "@/lib/types";
import { datum, kc, kcKratce, pct } from "@/lib/format";
import { PageHeader, Panel, Prazdne, Stat } from "@/components/common";
import { cn } from "@/lib/utils";

const tip = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--popover-foreground)" },
  labelStyle: { color: "var(--muted-foreground)" },
};

export default function Prehled() {
  const { db, nacita } = useStore();
  if (nacita) return <div className="text-sm text-muted-foreground">Načítám…</div>;
  const p = prehled(db);
  const nov = novinky(db);
  const mesice = ziskPoMesicich(db).map((m) => ({ ...m, popisek: m.mesic.slice(5) + "/" + m.mesic.slice(2, 4) }));
  const rozdeleni = [
    { nazev: "V bytech", hodnota: p.vBytech, barva: "#2563eb" },
    { nazev: "V rekonstrukci", hodnota: p.vReko, barva: "#ea580c" },
    { nazev: "Volné", hodnota: p.volne, barva: "#16a34a" },
  ].filter((x) => x.hodnota > 0);
  const faze = BYT_FAZE.map((f) => ({ nazev: f.nazev, pocet: db.byty.filter((b) => b.faze === f.id).length, barva: f.barva }));
  const top = [...p.stavy].filter((x) => !x.i.je_firma).sort((a, b) => b.s.kapital - a.s.kapital);

  return (
    <div className="space-y-6">
      <PageHeader title="Přehled" sub={`${p.pocetInvestoru} aktivních investorů · ${p.aktivniByty} rozjetých bytů · ${p.prodaneByty} prodaných`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Kapitál v poolu" value={kcKratce(p.kapital)} sub={`vloženo ${kcKratce(p.vlozeno)} + reinvestovaný zisk`} />
        <Stat label="Volné k použití" value={kcKratce(p.volne)} tone={p.volne > 0 ? "good" : undefined} sub="nepřiřazené žádnému bytu" />
        <Stat label="V bytech + reko" value={kcKratce(p.vBytech + p.vReko)} sub={`byty ${kcKratce(p.vBytech)} · reko ${kcKratce(p.vReko)}`} />
        <Stat label="Volný úvěr klientů" value={kcKratce(p.uverZbyva)} sub="nevyužitá kapacita úvěrů" />
        <Stat label="Zisk z prodaných bytů" value={kcKratce(p.ziskCelkem)} tone="good" sub={`průměr ${kcKratce(p.prumernyZisk)} / byt`} />
        <Stat label="Průměrné ROI bytu" value={pct(p.prumerneRoi)} sub="zisk ÷ celkové náklady" />
        <Stat label="Průměrná délka flipu" value={p.prumernaDelka != null ? `${p.prumernaDelka} dní` : "–"} sub="od koupě po prodej" />
        <Stat label="Poplatky z klientských flipů" value={kcKratce(p.poplatkyKlienti)} sub="25 % / 35 % ze zisku" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title={<span className="flex items-center gap-2"><Bell className="size-4" /> Novinky a úkoly</span>} className="lg:col-span-2">
          {nov.length === 0 ? (
            <Prazdne>Vše v pořádku, nic nečeká.</Prazdne>
          ) : (
            <ul className="divide-y">
              {nov.map((n, i) => (
                <li key={i}>
                  <Link to={n.odkaz} className="flex items-start gap-3 py-2.5 text-sm hover:opacity-80">
                    {n.uroven === "akce" ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" /> : n.uroven === "pozor" ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" /> : <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <span>{n.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Kde jsou peníze">
          {rozdeleni.length === 0 ? (
            <Prazdne>Zatím žádný kapitál.</Prazdne>
          ) : (
            <>
              <div className="h-44">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={rozdeleni} dataKey="hodnota" nameKey="nazev" innerRadius={48} outerRadius={72} paddingAngle={2} stroke="none">
                      {rozdeleni.map((r) => <Cell key={r.nazev} fill={r.barva} />)}
                    </Pie>
                    <Tooltip {...tip} formatter={(v) => kc(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {rozdeleni.map((r) => (
                  <li key={r.nazev} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 whitespace-nowrap"><span className="size-2.5 rounded-sm" style={{ background: r.barva }} />{r.nazev}</span>
                    <span className="num font-medium">{kc(r.hodnota)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Zisk z prodejů po měsících">
          {mesice.length === 0 ? <Prazdne>Zatím nic prodáno.</Prazdne> : (
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={mesice} margin={{ left: 0, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="popisek" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => kcKratce(v)} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} width={64} />
                  <Tooltip {...tip} formatter={(v) => [kc(Number(v)), "Zisk"]} cursor={{ fill: "var(--muted)" }} />
                  <Bar dataKey="zisk" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
        <Panel title="Byty podle fáze" action={<Link to="/nastenka" className="text-xs text-primary hover:underline">Nástěnka →</Link>}>
          <ul className="space-y-2">
            {faze.map((f) => (
              <li key={f.nazev} className="flex items-center gap-3 text-sm">
                <span className="w-32 shrink-0 text-muted-foreground">{f.nazev}</span>
                <div className="h-5 flex-1 overflow-hidden rounded bg-muted">
                  <div className="h-full rounded" style={{ width: `${Math.max(f.pocet ? 6 : 0, (f.pocet / Math.max(1, db.byty.length)) * 100)}%`, background: f.barva }} />
                </div>
                <span className="num w-6 text-right font-medium">{f.pocet}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Investoři" action={<Link to="/investori" className="text-xs text-primary hover:underline">Všichni →</Link>}>
        {top.length === 0 ? <Prazdne>Přidej prvního investora.</Prazdne> : (
          <div className="-mx-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Investor</th>
                  <th className="px-2 py-2 text-right font-medium">Kapitál</th>
                  <th className="px-2 py-2 text-right font-medium">Volné</th>
                  <th className="px-2 py-2 text-right font-medium">Zisk</th>
                  <th className="px-2 py-2 text-right font-medium">Výnos p.a.</th>
                  <th className="px-4 py-2 text-right font-medium">Konec období</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {top.map(({ i, s }) => (
                  <tr key={i.id} className="hover:bg-muted/50">
                    <td className="px-4 py-2"><Link to={`/investori/${i.id}`} className="font-medium hover:underline">{jmenoInvestora(i)}</Link></td>
                    <td className="num px-2 py-2 text-right">{kc(s.kapital)}</td>
                    <td className={cn("num px-2 py-2 text-right", s.volne > 0 && "text-good", s.volne < 0 && "text-bad")}>{kc(s.volne)}</td>
                    <td className="num px-2 py-2 text-right">{kc(s.realizovanyZisk)}</td>
                    <td className="num px-2 py-2 text-right">{pct(s.vynosPa)}{i.ocekavany_vynos != null && <span className="text-muted-foreground"> / {i.ocekavany_vynos} %</span>}</td>
                    <td className={cn("num px-4 py-2 text-right", s.dnyDoKonce != null && s.dnyDoKonce <= 60 && "text-warn")}>{datum(s.konec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
