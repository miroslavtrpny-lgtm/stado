import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { dnes, investorStav, jmenoInvestora } from "@/lib/calc";
import { INVESTOR_FAZE, UCEL_NAZEV, type Investor } from "@/lib/types";
import { datum, kc, pct } from "@/lib/format";
import { FazeBadge, PageHeader, Prazdne, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormDialog } from "@/components/FormDialog";
import { novyInvestorFields, novyInvestorKratce, novyInvestorZFormulare, vsechnyStitky } from "@/components/forms";
import { cn } from "@/lib/utils";

export default function Investori() {
  const { db, vlozit } = useStore();
  const nav = useNavigate();
  const [hledat, setHledat] = useState("");
  const [stitek, setStitek] = useState("vse");
  const [ucel, setUcel] = useState("vse");
  const [razeni, setRazeni] = useState("kapital");
  const [novy, setNovy] = useState(false);

  const q = hledat.trim().toLowerCase();
  const rows = db.investori
    .map((i) => ({ i, s: investorStav(i, db) }))
    .filter(({ i }) => !q || [jmenoInvestora(i), i.email, i.telefon, i.mesto, i.cislo_smlouvy, i.poznamky].some((t) => t?.toLowerCase().includes(q)))
    .filter(({ i }) => stitek === "vse" || i.stitky.includes(stitek))
    .filter(({ i }) => ucel === "vse" || i.ucel === ucel)
    .sort((a, b) => {
      if (razeni === "volne") return b.s.volne - a.s.volne;
      if (razeni === "konec") return (a.s.konec ?? "9").localeCompare(b.s.konec ?? "9");
      if (razeni === "jmeno") return jmenoInvestora(a.i).localeCompare(jmenoInvestora(b.i), "cs");
      return b.s.kapital - a.s.kapital;
    });
  const faze = (i: Investor) => INVESTOR_FAZE.find((f) => f.id === i.faze) ?? INVESTOR_FAZE[0];

  return (
    <div>
      <PageHeader title="Investoři" sub={`${db.investori.length} v evidenci`}>
        <Button onClick={() => setNovy(true)}><Plus className="size-4" /> Nový investor</Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={hledat} onChange={(e) => setHledat(e.target.value)} placeholder="Jméno, telefon, smlouva…" className="pl-8" />
        </div>
        <Select value={ucel} onValueChange={setUcel}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="vse">Jakýkoli účel peněz</SelectItem>
            {Object.entries(UCEL_NAZEV).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={stitek} onValueChange={setStitek}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="vse">Všechny štítky</SelectItem>
            {vsechnyStitky(db.investori).map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={razeni} onValueChange={setRazeni}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="kapital">Podle kapitálu</SelectItem>
            <SelectItem value="volne">Podle volných peněz</SelectItem>
            <SelectItem value="konec">Podle konce období</SelectItem>
            <SelectItem value="jmeno">Podle jména</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? <Prazdne>Nikdo neodpovídá filtru.</Prazdne> : (
        <>
          {/* mobil: karty */}
          <div className="space-y-2 md:hidden">
            {rows.map(({ i, s }) => (
              <Link key={i.id} to={`/investori/${i.id}`} className="block rounded-xl border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{jmenoInvestora(i)}</div>
                  <FazeBadge {...faze(i)} />
                </div>
                <div className="num mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div><div className="text-muted-foreground">Kapitál</div>{kc(s.kapital)}</div>
                  <div><div className="text-muted-foreground">Volné</div><span className={cn(s.volne > 0 && "text-good")}>{kc(s.volne)}</span></div>
                  <div><div className="text-muted-foreground">Zisk</div>{kc(s.realizovanyZisk)}</div>
                </div>
                <div className="mt-2"><Stitky items={i.stitky} /></div>
              </Link>
            ))}
          </div>
          {/* desktop: tabulka */}
          <div className="hidden overflow-x-auto rounded-xl border bg-card md:block">
            <table className="w-full text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Investor</th>
                  <th className="px-2 py-2.5 font-medium">Fáze</th>
                  <th className="px-2 py-2.5 font-medium">Účel</th>
                  <th className="px-2 py-2.5 text-right font-medium">Kapitál</th>
                  <th className="px-2 py-2.5 text-right font-medium">V bytech</th>
                  <th className="px-2 py-2.5 text-right font-medium">Volné</th>
                  <th className="px-2 py-2.5 text-right font-medium">Zisk</th>
                  <th className="px-2 py-2.5 text-right font-medium">Výnos p.a.</th>
                  <th className="px-4 py-2.5 text-right font-medium">Konec období</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map(({ i, s }) => (
                  <tr key={i.id} onClick={() => nav(`/investori/${i.id}`)} className="cursor-pointer hover:bg-muted/50">
                    <td className="px-4 py-2.5">
                      <div className="font-medium">{jmenoInvestora(i)}</div>
                      <Stitky items={i.stitky} />
                    </td>
                    <td className="px-2 py-2.5"><FazeBadge {...faze(i)} /></td>
                    <td className="px-2 py-2.5 text-xs text-muted-foreground">{UCEL_NAZEV[i.ucel]}</td>
                    <td className="num px-2 py-2.5 text-right">{kc(s.kapital)}</td>
                    <td className="num px-2 py-2.5 text-right">{kc(s.alokovano)}</td>
                    <td className={cn("num px-2 py-2.5 text-right font-medium", s.volne > 0 && "text-good", s.volne < 0 && "text-bad")}>{kc(s.volne)}</td>
                    <td className="num px-2 py-2.5 text-right">{kc(s.realizovanyZisk)}</td>
                    <td className="num px-2 py-2.5 text-right">{pct(s.vynosPa)}</td>
                    <td className={cn("num px-4 py-2.5 text-right", !i.je_firma && s.dnyDoKonce != null && s.dnyDoKonce <= 60 && "font-medium text-warn")}>{i.je_firma ? "–" : datum(s.konec)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <FormDialog open={novy} onOpenChange={setNovy} title="Nový investor" description="Jen to hlavní. Rodné číslo, adresu, smlouvu a další doplníš později přes Upravit."
        fields={novyInvestorFields} initial={novyInvestorKratce()}
        onSubmit={async (v) => {
          const { investor, vklad } = novyInvestorZFormulare(v, dnes());
          const r = await vlozit("investori", investor);
          if (!r) return false;
          if (vklad) await vlozit("pohyby", { investor_id: r.id, typ: "vklad", castka: vklad.castka, datum: vklad.datum, poznamka: null });
          nav(`/investori/${r.id}`);
          return true;
        }} />
    </div>
  );
}
