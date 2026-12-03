import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { jmenoKlienta, klientStav } from "@/lib/calc";
import { KLIENT_FAZE, UVER_STAV, type Klient } from "@/lib/types";
import { kc, sklon } from "@/lib/format";
import { FazeBadge, PageHeader, Prazdne, Progress, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { klientFields, novyKlient, ocistit } from "@/components/forms";

export default function Klienti() {
  const { db, vlozit } = useStore();
  const nav = useNavigate();
  const [novy, setNovy] = useState(false);

  return (
    <div>
      <PageHeader title="Úvěroví klienti" sub="Lidé, kterým vyřídíme úvěr a flipují s námi na vlastní kapitál. Bereme 25 % ze zisku, 35 % když najdeme kupce.">
        <Button onClick={() => setNovy(true)}><Plus className="size-4" /> Nový klient</Button>
      </PageHeader>
      {db.klienti.length === 0 ? <Prazdne>Zatím žádní klienti.</Prazdne> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {db.klienti.map((k) => {
            const s = klientStav(k, db);
            const f = KLIENT_FAZE.find((x) => x.id === k.faze) ?? KLIENT_FAZE[0];
            return (
              <Link key={k.id} to={`/klienti/${k.id}`} className="rounded-xl border bg-card p-4 transition hover:border-primary/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{jmenoKlienta(k)}</div>
                  <FazeBadge {...f} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground">{[k.mesto, sklon(s.byty.length, "byt", "byty", "bytů")].filter(Boolean).join(" · ")}</div>
                <div className="num mt-3 flex justify-between text-xs"><span>Využito {kc(s.vyuzito)}</span><span className="text-muted-foreground">ze schválených {kc(s.vyse)}</span></div>
                <div className="mt-1.5"><Progress value={s.vyuzito} max={s.vyse} /></div>
                <div className="num mt-2 text-sm">Zbývá <span className="font-semibold text-good">{kc(s.zbyva)}</span></div>
                {s.uvery.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {s.uvery.map((u) => {
                      const st = UVER_STAV.find((x) => x.id === u.stav)!;
                      return <span key={u.id} className="num rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: `color-mix(in oklab, ${st.barva} 15%, transparent)`, color: st.barva }}>{kc(u.castka)} · {st.nazev}</span>;
                    })}
                  </div>
                )}
                <div className="mt-2"><Stitky items={k.stitky} /></div>
              </Link>
            );
          })}
        </div>
      )}
      <FormDialog open={novy} onOpenChange={setNovy} title="Nový úvěrový klient" wide fields={klientFields(db)} initial={novyKlient()}
        onSubmit={async (v) => { const r = await vlozit("klienti", ocistit<Klient>(v)); if (r) nav(`/klienti/${r.id}`); return !!r; }} />
    </div>
  );
}
