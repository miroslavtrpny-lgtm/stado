import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KanbanSquare, Plus, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { aktualniByty, retezBytu, bytNaklady, bytZisk, delkaFlipu, jmenoKlienta, nazevBytu } from "@/lib/calc";
import { BYT_FAZE, type Byt } from "@/lib/types";
import { datum, kc, pct } from "@/lib/format";
import { FazeBadge, PageHeader, Prazdne, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormDialog } from "@/components/FormDialog";
import { bytFields, novyByt, ocistit } from "@/components/forms";
import { cn } from "@/lib/utils";

export default function Byty() {
  const { db, vlozit } = useStore();
  const nav = useNavigate();
  const [hledat, setHledat] = useState("");
  const [faze, setFaze] = useState("aktivni");
  const [mesto, setMesto] = useState("vse");
  const [novy, setNovy] = useState(false);
  const q = hledat.trim().toLowerCase();
  const mesta = [...new Set(db.byty.map((b) => b.mesto).filter(Boolean) as string[])].sort();

  const fyzicke = aktualniByty(db);
  const rows = fyzicke
    .filter((b) => !q || [nazevBytu(b), b.mesto, b.dispozice, b.poznamky].some((t) => t?.toLowerCase().includes(q)))
    .filter((b) => faze === "vse" || (faze === "aktivni" ? b.faze !== "prodano" : b.faze === faze))
    .filter((b) => mesto === "vse" || b.mesto === mesto)
    .sort((a, b) => BYT_FAZE.findIndex((f) => f.id === a.faze) - BYT_FAZE.findIndex((f) => f.id === b.faze));

  return (
    <div>
      <PageHeader title="Byty" sub={`${fyzicke.length} bytů`}>
        <Button variant="outline" asChild><Link to="/nastenka"><KanbanSquare className="size-4" /> Nástěnka</Link></Button>
        <Button onClick={() => setNovy(true)}><Plus className="size-4" /> Nový byt</Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={hledat} onChange={(e) => setHledat(e.target.value)} placeholder="Adresa, město…" className="pl-8" />
        </div>
        <Select value={faze} onValueChange={setFaze}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="aktivni">Rozpracované</SelectItem>
            <SelectItem value="vse">Všechny</SelectItem>
            {BYT_FAZE.map((f) => <SelectItem key={f.id} value={f.id}>{f.nazev}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={mesto} onValueChange={setMesto}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="vse">Všechna města</SelectItem>
            {mesta.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {rows.length === 0 ? <Prazdne>Žádné byty pro tento filtr.</Prazdne> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((b) => {
            const n = bytNaklady(b, db);
            const z = bytZisk(b, db);
            const f = BYT_FAZE.find((x) => x.id === b.faze)!;
            const k = b.klient_id ? db.klienti.find((x) => x.id === b.klient_id) : null;
            const d = delkaFlipu(b);
            return (
              <Link key={b.id} to={`/byty/${b.id}`} className="rounded-xl border bg-card p-4 transition hover:border-primary/40">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium leading-snug">{nazevBytu(b)}</div>
                  <FazeBadge {...f} />
                </div>
                {retezBytu(db, b).length > 1 && <div className="mt-0.5 text-[11px] font-medium text-primary">↻ {retezBytu(db, b).length - 1}× přeprodán · teď {b.financovani === "klient" ? db.klienti.find((x) => x.id === b.klient_id)?.prijmeni : "firma"}</div>}
                <div className="mt-1 text-xs text-muted-foreground">{[b.dispozice, b.financovani === "klient" ? `klient ${k ? jmenoKlienta(k) : ""}` : "investoři", b.datum_koupe && `koupeno ${datum(b.datum_koupe)}`, d != null && `${d} dní`].filter(Boolean).join(" · ")}</div>
                <div className="num mt-3 grid grid-cols-3 gap-2 text-xs">
                  <div><div className="text-muted-foreground">Kupní</div>{kc(b.kupni_cena)}</div>
                  <div><div className="text-muted-foreground">Náklady celk.</div>{kc(n.celkem)}</div>
                  <div><div className="text-muted-foreground">{z.odhad ? "Zisk (odhad)" : "Zisk"}</div><span className={cn(z.zisk != null && (z.zisk >= 0 ? "text-good" : "text-bad"))}>{kc(z.zisk)}</span>{z.roi != null && <span className="text-muted-foreground"> · {pct(z.roi, 0)}</span>}</div>
                </div>
                <div className="mt-2"><Stitky items={b.stitky} /></div>
              </Link>
            );
          })}
        </div>
      )}
      <FormDialog open={novy} onOpenChange={setNovy} title="Nový byt" wide fields={bytFields(db)} initial={novyByt()}
        onSubmit={async (v) => { const r = await vlozit("byty", ocistit<Byt>(v)); if (r) nav(`/byty/${r.id}`); return !!r; }} />
    </div>
  );
}
