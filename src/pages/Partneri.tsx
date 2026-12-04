// Partneři: lidé a firmy, se kterými spolupracujeme (kupují se na ně byty, dohazují lidi) a kteří berou odměnu.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { jmenoPartnera, partnerStav } from "@/lib/partneri";
import type { Partner } from "@/lib/types";
import { kc, sklon } from "@/lib/format";
import { PageHeader, Prazdne, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { novyPartner, ocistit, partnerFields } from "@/components/forms";

export default function Partneri() {
  const { db, vlozit } = useStore();
  const nav = useNavigate();
  const [novy, setNovy] = useState(false);
  const dluh = db.partneri.reduce((a, p) => a + partnerStav(p, db).dluzime, 0);

  return (
    <div>
      <PageHeader title="Partneři" sub={<>Spolupracují s námi – kupují se na ně byty nebo nám přivádějí lidi – a berou za to odměnu.{dluh > 0 && <> Dlužíme celkem <b className="num text-warn">{kc(dluh)}</b>.</>}</>}>
        <Button onClick={() => setNovy(true)}><Plus className="size-4" /> Nový partner</Button>
      </PageHeader>
      {db.partneri.length === 0 ? <Prazdne>Zatím žádní partneři.</Prazdne> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {db.partneri.map((p) => {
            const s = partnerStav(p, db);
            const lidi = s.investori.length + s.klienti.length;
            return (
              <Link key={p.id} to={`/partneri/${p.id}`} className="rounded-xl border bg-card p-4 transition hover:border-primary/40">
                <div className="font-medium">{jmenoPartnera(p)}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {[p.nazev_firmy, sklon(s.byty.length, "byt na firmu", "byty na firmu", "bytů na firmu"), lidi ? `přivedl ${sklon(lidi, "člověka", "lidi", "lidí")}` : null].filter(Boolean).join(" · ")}
                </div>
                <div className="num mt-3 flex justify-between text-sm">
                  <span>Odměny <b>{kc(s.celkem)}</b></span>
                  {s.dluzime > 0 ? <span className="font-semibold text-warn">dlužíme {kc(s.dluzime)}</span> : <span className="text-muted-foreground">vše vyplaceno</span>}
                </div>
                <div className="mt-2"><Stitky items={p.stitky} /></div>
              </Link>
            );
          })}
        </div>
      )}
      <FormDialog open={novy} onOpenChange={setNovy} title="Nový partner" wide fields={partnerFields(db)} initial={novyPartner()}
        onSubmit={async (v) => { const r = await vlozit("partneri", { ...ocistit<Partner>(v), jmeno: (v.jmeno as string) ?? "", prijmeni: (v.prijmeni as string) ?? "" }); if (r) nav(`/partneri/${r.id}`); return !!r; }} />
    </div>
  );
}
