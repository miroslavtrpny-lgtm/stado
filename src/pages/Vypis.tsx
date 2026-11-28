// Tisknutelný výpis pro investora → v prohlížeči „Tisk → Uložit jako PDF“.
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { dnes, investorStav, jmenoInvestora, nazevBytu } from "@/lib/calc";
import { BYT_FAZE } from "@/lib/types";
import { datum, kc, pct } from "@/lib/format";
import { Button } from "@/components/ui/button";

export default function Vypis() {
  const { id } = useParams();
  const { db, nacita } = useStore();
  const inv = db.investori.find((i) => i.id === id);
  if (nacita || !inv) return null;
  const s = investorStav(inv, db);
  const pohyby = db.pohyby.filter((p) => p.investor_id === inv.id).sort((a, b) => a.datum.localeCompare(b.datum));
  const typ = { vklad: "Vklad", vyber: "Výběr kapitálu", vyplata: "Výplata zisku" } as const;

  return (
    <div className="min-h-dvh bg-white text-[#16201b] print:min-h-0">
      <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4 print:hidden">
        <Link to={`/investori/${inv.id}`} className="inline-flex items-center gap-1 text-sm text-neutral-500"><ArrowLeft className="size-4" /> Zpět</Link>
        <Button onClick={() => window.print()}><Printer className="size-4" /> Uložit jako PDF / tisk</Button>
      </div>
      <article className="mx-auto max-w-3xl px-6 pb-12 text-sm leading-relaxed print:px-0">
        <header className="mb-8 flex items-start justify-between border-b-2 border-[#0f5132] pb-4">
          <div>
            <div className="text-2xl font-bold text-[#0f5132]">Stádo</div>
            <div className="text-neutral-500">Výpis investice</div>
          </div>
          <div className="text-right text-neutral-500">ke dni {datum(dnes())}</div>
        </header>

        <section className="mb-6 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="text-xs uppercase tracking-wide text-neutral-500">Investor</div>
            <div className="font-semibold">{jmenoInvestora(inv)}</div>
            <div>{inv.ulice}</div>
            <div>{[inv.psc, inv.mesto].filter(Boolean).join(" ")}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-neutral-500">Smlouva</div>
            <div>{inv.cislo_smlouvy ?? "–"} ze dne {datum(inv.datum_smlouvy)}</div>
            <div>Období: {datum(s.zacatek)} – {datum(s.konec)}</div>
            {inv.ocekavany_vynos != null && <div>Předpokládaný výnos: {inv.ocekavany_vynos} % p.a.</div>}
          </div>
        </section>

        <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Vloženo", kc(s.vklady - s.vybery)],
            ["Zisk z prodejů", kc(s.realizovanyZisk)],
            ["Aktuální hodnota", kc(s.kapital)],
            ["Výnos p.a.", pct(s.vynosPa)],
          ].map(([l, v]) => (
            <div key={l} className="rounded-lg border p-3">
              <div className="text-xs text-neutral-500">{l}</div>
              <div className="num mt-1 text-base font-semibold">{v}</div>
            </div>
          ))}
        </section>

        <h2 className="mb-2 font-semibold">Projekty</h2>
        <div className="mb-8 overflow-x-auto"><table className="w-full min-w-[480px]">
          <thead className="border-b text-left text-xs text-neutral-500">
            <tr><th className="py-1.5">Byt</th><th>Stav</th><th className="text-right">Vloženo</th><th className="text-right">Podíl</th><th className="text-right">Zisk</th></tr>
          </thead>
          <tbody className="divide-y">
            {s.byty.map((x) => (
              <tr key={x.byt.id}>
                <td className="py-1.5">{nazevBytu(x.byt)}</td>
                <td>{BYT_FAZE.find((f) => f.id === x.byt.faze)?.nazev}</td>
                <td className="num text-right">{kc(x.castka)}</td>
                <td className="num text-right">{pct(x.podil)}</td>
                <td className="num text-right">{x.zisk == null ? "–" : `${x.aktivni ? "≈ " : ""}${kc(x.zisk)}`}</td>
              </tr>
            ))}
          </tbody>
        </table></div>

        <h2 className="mb-2 font-semibold">Pohyby</h2>
        <table className="w-full">
          <thead className="border-b text-left text-xs text-neutral-500">
            <tr><th className="py-1.5">Datum</th><th>Typ</th><th>Poznámka</th><th className="text-right">Částka</th></tr>
          </thead>
          <tbody className="divide-y">
            {pohyby.map((p) => (
              <tr key={p.id}>
                <td className="num py-1.5">{datum(p.datum)}</td>
                <td>{typ[p.typ]}</td>
                <td className="text-neutral-500">{p.poznamka}</td>
                <td className="num text-right">{p.typ === "vklad" ? "+" : "−"}{kc(p.castka)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-8 text-xs text-neutral-500">Zisk u rozpracovaných projektů (≈) je odhad podle předpokládané prodejní ceny. Zisk z prodaných bytů je reinvestován a vyplácí se na konci investičního období.</p>
      </article>
    </div>
  );
}
