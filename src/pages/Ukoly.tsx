import { useState } from "react";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { dnes } from "@/lib/calc";
import { filtrUkolu, type FiltrUkolu } from "@/lib/ukoly";
import { PageHeader, Prazdne } from "@/components/common";
import { Button } from "@/components/ui/button";
import { UkolDialog } from "@/components/UkolDialog";
import { UkolKarta } from "@/components/UkolKarta";
import { cn } from "@/lib/utils";

const FILTRY: { id: FiltrUkolu; nazev: string }[] = [
  { id: "ceka", nazev: "Čeká na potvrzení" },
  { id: "otevrene", nazev: "Otevřené" },
  { id: "poTerminu", nazev: "Po termínu" },
  { id: "hotove", nazev: "Hotové" },
  { id: "vse", nazev: "Vše" },
];

const PRAZDNE: Record<FiltrUkolu, string> = {
  ceka: "Nic nečeká na potvrzení.",
  otevrene: "Žádné otevřené úkoly.",
  poTerminu: "Nikdo nemá úkol po termínu.",
  hotove: "Zatím žádný splněný úkol.",
  vse: "Zatím žádné úkoly. Zadej první tlačítkem „Nový úkol“.",
};

export default function Ukoly() {
  const { db, nacita } = useStore();
  const [filtr, setFiltr] = useState<FiltrUkolu>("ceka");
  const [novy, setNovy] = useState(false);
  if (nacita) return null;
  const d = dnes();
  const seznam = filtrUkolu(db.ukoly, filtr, d).sort((a, b) =>
    filtr === "hotove" ? (b.potvrzeno_at ?? "").localeCompare(a.potvrzeno_at ?? "") : (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.created_at.localeCompare(b.created_at));

  return (
    <div className="space-y-5">
      <PageHeader title="Úkoly" sub="Zadávej úkoly investorům a klientům. Za splnění v termínu dostanou body do Dostihů.">
        <Button onClick={() => setNovy(true)}><Plus className="size-4" /> Nový úkol</Button>
      </PageHeader>

      <div className="flex flex-wrap gap-1.5" role="tablist">
        {FILTRY.map((f) => {
          const n = filtrUkolu(db.ukoly, f.id, d).length;
          const ano = filtr === f.id;
          return (
            <button key={f.id} role="tab" aria-selected={ano} onClick={() => setFiltr(f.id)}
              className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition", ano ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {f.nazev}
              <span className={cn("num rounded-full px-1.5 text-[10px]", ano ? "bg-primary-foreground/20" : f.id === "ceka" && n ? "bg-warn text-white" : f.id === "poTerminu" && n ? "bg-bad text-white" : "bg-muted")}>{n}</span>
            </button>
          );
        })}
      </div>

      {seznam.length === 0 ? <Prazdne>{PRAZDNE[filtr]}</Prazdne> : (
        <ul className="space-y-2">{seznam.map((u) => <UkolKarta key={u.id} u={u} />)}</ul>
      )}

      <UkolDialog open={novy} onOpenChange={setNovy} />
    </div>
  );
}
