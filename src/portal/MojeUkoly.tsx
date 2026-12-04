// Úkoly člena: po termínu nahoře, pak podle termínu; „Hotovo“ s poznámkou; body a spolehlivost.
import { useState } from "react";
import { CalendarClock, Check, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Prazdne } from "@/components/common";
import { FormDialog } from "@/components/FormDialog";
import { dnes } from "@/lib/calc";
import { datum, pct } from "@/lib/format";
import { STAV_UKOLU, souhrnUkolu, type Osoba } from "@/lib/ukoly";
import type { Ukol } from "@/lib/types";
import { cn } from "@/lib/utils";

const otevreny = (u: Ukol) => u.stav === "otevreno" || u.stav === "vraceno";

export function MojeUkoly({ ukoly, osoby, onOdevzdat }: { ukoly: Ukol[]; osoby: Osoba[]; onOdevzdat?: (id: string, poznamka: string | null) => Promise<void> }) {
  const [hotovo, setHotovo] = useState<Ukol | null>(null);
  const d = dnes();
  const s = souhrnUkolu(ukoly, osoby, d);
  const poTerminu = (u: Ukol) => otevreny(u) && u.termin != null && u.termin < d;
  const termin = (u: Ukol) => u.termin ?? "9999-12-31";
  const aktivni = ukoly.filter(otevreny).sort((a, b) => Number(poTerminu(b)) - Number(poTerminu(a)) || termin(a).localeCompare(termin(b)));
  const cekaji = ukoly.filter((u) => u.stav === "odevzdano");
  const hotove = ukoly.filter((u) => u.stav === "splneno").sort((a, b) => (b.potvrzeno_at ?? "").localeCompare(a.potvrzeno_at ?? ""));

  const karta = (u: Ukol) => {
    const st = STAV_UKOLU[u.stav];
    const pozde = poTerminu(u);
    return (
      <li key={u.id} className={cn("rounded-xl border bg-card p-3", pozde && "border-bad/60 bg-bad/5")}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{u.nazev}</div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className={cn("inline-flex items-center gap-1", pozde && "font-semibold text-bad")}>
                <CalendarClock className="size-3.5" />{u.termin ? `${pozde ? "Po termínu · " : "do "}${datum(u.termin)}` : "bez termínu"}
              </span>
              <span className="num">{u.stav === "splneno" ? `+${u.ziskane_body ?? 0} b.` : `${u.body} b.`}</span>
              {u.stav !== "otevreno" && <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: st.barva }}>{st.nazev}</span>}
            </div>
            {u.popis && <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{u.popis}</p>}
            {u.stav === "vraceno" && u.poznamka_admina && <p className="mt-1.5 rounded-lg bg-bad/10 px-2.5 py-1.5 text-sm text-bad">Vráceno: {u.poznamka_admina}</p>}
            {u.poznamka_resitele && u.stav !== "otevreno" && (
              <p className="mt-1.5 flex gap-1.5 text-xs text-muted-foreground"><MessageSquare className="mt-0.5 size-3.5 shrink-0" /> {u.poznamka_resitele}</p>
            )}
          </div>
          {onOdevzdat && otevreny(u) && <Button size="sm" onClick={() => setHotovo(u)}><Check className="size-4" /> Hotovo</Button>}
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl border bg-card p-3"><div className="num text-2xl font-bold">{s.body}</div><div className="text-xs text-muted-foreground">mých bodů</div></div>
        <div className="rounded-xl border bg-card p-3"><div className="num text-2xl font-bold">{pct(s.spolehlivost, 0)}</div><div className="text-xs text-muted-foreground">včas</div></div>
        <div className="rounded-xl border bg-card p-3"><div className={cn("num text-2xl font-bold", s.poTerminu > 0 && "text-bad")}>{s.otevreno}</div><div className="text-xs text-muted-foreground">k udělání</div></div>
      </div>
      <p className="text-xs text-muted-foreground">Za úkol hotový před termínem je bod navíc za každý den náskoku, po termínu body ubývají.</p>

      <section className="space-y-2">
        <h2 className="font-semibold">K udělání</h2>
        {aktivni.length === 0 ? <Prazdne>Všechno hotovo 👍</Prazdne> : <ul className="space-y-2">{aktivni.map(karta)}</ul>}
      </section>
      {cekaji.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Čeká na potvrzení</h2>
          <ul className="space-y-2">{cekaji.map(karta)}</ul>
        </section>
      )}
      {hotove.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Hotové</h2>
          <ul className="space-y-2">{hotove.slice(0, 20).map(karta)}</ul>
        </section>
      )}

      {onOdevzdat && (
        <FormDialog open={!!hotovo} onOpenChange={(o) => !o && setHotovo(null)} title="Označit jako hotové" description={hotovo?.nazev}
          fields={[{ key: "poznamka", label: "Poznámka pro správce", type: "textarea", placeholder: "nepovinné, např. „posláno poštou“" }]}
          initial={{ poznamka: "" }} submitLabel="Hotovo"
          onSubmit={async (v) => {
            if (!hotovo) return false;
            try {
              await onOdevzdat(hotovo.id, (v.poznamka as string) ?? null);
              return true;
            } catch {
              return false;
            }
          }} />
      )}
    </div>
  );
}
