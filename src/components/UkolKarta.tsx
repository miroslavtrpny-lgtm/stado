// Jeden úkol v seznamu pro admina: komu, termín, body, stav a akce (potvrdit / vrátit / upravit / smazat).
import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Check, MessageSquare, Pencil, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Potvrdit } from "@/components/common";
import { FormDialog } from "@/components/FormDialog";
import { UkolDialog, jmenoOsoby } from "@/components/UkolDialog";
import { useStore } from "@/lib/store";
import { denPraha, dnes } from "@/lib/calc";
import { datum } from "@/lib/format";
import { STAV_UKOLU, bodyZaUkol, vcas } from "@/lib/ukoly";
import type { Ukol } from "@/lib/types";
import { cn } from "@/lib/utils";

export function UkolKarta({ u, skrytKomu }: { u: Ukol; skrytKomu?: boolean }) {
  const { db, upravit, smazat } = useStore();
  const [edit, setEdit] = useState(false);
  const [vratit, setVratit] = useState(false);
  const [del, setDel] = useState(false);
  const st = STAV_UKOLU[u.stav];
  const kdo = jmenoOsoby(db, u);
  const otevreny = u.stav === "otevreno" || u.stav === "vraceno";
  const poTerminu = otevreny && u.termin != null && u.termin < dnes();
  const navrhBodu = u.stav === "odevzdano" ? bodyZaUkol(u) : null;

  const potvrdit = async () => {
    const body = bodyZaUkol(u);
    if (await upravit("ukoly", u.id, { stav: "splneno", potvrzeno_at: new Date().toISOString(), ziskane_body: body })) toast.success(`Potvrzeno · +${body} b.`);
  };

  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: st.barva }}>{st.nazev}</span>
            {poTerminu && <span className="rounded-full bg-bad/15 px-2 py-0.5 text-[11px] font-bold text-bad">Po termínu</span>}
            <span className="font-medium">{u.nazev}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
            {!skrytKomu && <Link to={kdo.odkaz} className="font-medium text-foreground hover:underline">{kdo.jmeno}</Link>}
            <span className="inline-flex items-center gap-1"><CalendarClock className="size-3.5" />{u.termin ? datum(u.termin) : "bez termínu"}</span>
            <span className="num">
              {u.stav === "splneno" ? `${u.ziskane_body ?? 0} b. získáno` : navrhBodu != null ? `${navrhBodu} b. po potvrzení (z ${u.body})` : `${u.body} b.`}
            </span>
            {u.odevzdano_at && <span>odevzdáno {datum(denPraha(u.odevzdano_at))}{u.termin && !vcas(u) ? " · pozdě" : ""}</span>}
          </div>
          {u.popis && <p className="mt-1.5 whitespace-pre-wrap text-sm text-muted-foreground">{u.popis}</p>}
          {u.poznamka_resitele && (
            <p className="mt-1.5 flex gap-1.5 rounded-lg bg-muted px-2.5 py-1.5 text-sm"><MessageSquare className="mt-0.5 size-3.5 shrink-0" /> {u.poznamka_resitele}</p>
          )}
          {u.stav === "vraceno" && u.poznamka_admina && <p className="mt-1.5 text-xs text-bad">Vráceno: {u.poznamka_admina}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {u.stav === "odevzdano" && (
            <>
              <Button size="sm" onClick={potvrdit}><Check className="size-4" /> Potvrdit</Button>
              <Button size="sm" variant="outline" onClick={() => setVratit(true)}><Undo2 className="size-4" /> Vrátit</Button>
            </>
          )}
          <button onClick={() => setEdit(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Upravit úkol"><Pencil className="size-3.5" /></button>
          <button onClick={() => setDel(true)} className={cn("rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-bad")} aria-label="Smazat úkol"><Trash2 className="size-3.5" /></button>
        </div>
      </div>

      <UkolDialog open={edit} onOpenChange={setEdit} upravit={u} />
      <FormDialog open={vratit} onOpenChange={setVratit} title="Vrátit k dopracování" description={`${kdo.jmeno} uvidí důvod a může úkol odevzdat znovu.`}
        fields={[{ key: "poznamka_admina", label: "Co je potřeba doplnit", type: "textarea", placeholder: "např. chybí podpis na 2. straně" }]}
        initial={{ poznamka_admina: "" }} submitLabel="Vrátit"
        onSubmit={(v) => upravit("ukoly", u.id, { stav: "vraceno", poznamka_admina: (v.poznamka_admina as string) ?? null })} />
      <Potvrdit open={del} onOpenChange={setDel} title="Smazat úkol?" text={`„${u.nazev}“ pro ${kdo.jmeno}. Body za něj zmizí.`} onConfirm={() => void smazat("ukoly", u.id)} />
    </li>
  );
}
