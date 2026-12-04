// Úkoly jednoho člověka v jeho detailu: body, spolehlivost, seznam a „Nový úkol“.
import { useState } from "react";
import { ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, Prazdne } from "@/components/common";
import { UkolDialog } from "@/components/UkolDialog";
import { UkolKarta } from "@/components/UkolKarta";
import { useStore } from "@/lib/store";
import { dnes } from "@/lib/calc";
import { pct } from "@/lib/format";
import { patriOsobe, statistikaUkolu, type Osoba } from "@/lib/ukoly";

export function UkolyPanel({ osoba, className }: { osoba: Osoba; className?: string }) {
  const { db } = useStore();
  const [novy, setNovy] = useState(false);
  const s = statistikaUkolu(db.ukoly, osoba, dnes());
  const poradi = { odevzdano: 0, vraceno: 1, otevreno: 2, splneno: 3 } as const;
  const moje = db.ukoly.filter((u) => patriOsobe(u, osoba)).sort((a, b) => poradi[a.stav] - poradi[b.stav] || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const preset = osoba.typ === "investor" ? { investor_id: osoba.id } : osoba.typ === "klient" ? { klient_id: osoba.id } : { partner_id: osoba.id };

  return (
    <Panel
      className={className}
      title={<span className="flex items-center gap-2"><ListChecks className="size-4" /> Úkoly</span>}
      action={<Button size="sm" onClick={() => setNovy(true)}><Plus className="size-4" /> Nový úkol</Button>}
    >
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-muted p-2"><div className="num text-lg font-bold">{s.body}</div><div className="text-[11px] text-muted-foreground">bodů</div></div>
        <div className="rounded-lg bg-muted p-2"><div className="num text-lg font-bold">{pct(s.spolehlivost, 0)}</div><div className="text-[11px] text-muted-foreground">spolehlivost</div></div>
        <div className="rounded-lg bg-muted p-2"><div className="num text-lg font-bold">{s.otevreno}</div><div className="text-[11px] text-muted-foreground">otevřené{s.poTerminu ? ` · ${s.poTerminu} po termínu` : ""}</div></div>
      </div>
      {moje.length === 0 ? <Prazdne>Zatím žádný úkol.</Prazdne> : <ul className="space-y-2">{moje.map((u) => <UkolKarta key={u.id} u={u} skrytKomu />)}</ul>}
      <UkolDialog open={novy} onOpenChange={setNovy} preset={preset} />
    </Panel>
  );
}
