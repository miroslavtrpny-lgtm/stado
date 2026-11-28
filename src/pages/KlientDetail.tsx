import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Lightbulb, Pencil, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { bytNaklady, jeAktivni, jmenoKlienta, klientskyFlip, klientStav, nazevBytu } from "@/lib/calc";
import { BYT_FAZE, KLIENT_FAZE, type Byt, type Klient } from "@/lib/types";
import { datum, kc } from "@/lib/format";
import { FazeBadge, PageHeader, Panel, Potvrdit, Prazdne, Progress, Radek, Stat, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { bytFields, klientFields, novyByt, ocistit } from "@/components/forms";
import { cn } from "@/lib/utils";

export default function KlientDetail() {
  const { id } = useParams();
  const { db, nacita, upravit, vlozit, smazat } = useStore();
  const nav = useNavigate();
  const [edit, setEdit] = useState(false);
  const [novyBytOpen, setNovyByt] = useState(false);
  const [del, setDel] = useState(false);

  const k = db.klienti.find((x) => x.id === id);
  if (nacita) return null;
  if (!k) return <Prazdne>Klient nenalezen. <Link to="/klienti" className="text-primary underline">Zpět</Link></Prazdne>;
  const s = klientStav(k, db);
  const f = KLIENT_FAZE.find((x) => x.id === k.faze) ?? KLIENT_FAZE[0];

  // Doporučení: byty jiných klientů / investorů, které by mohl koupit ze zbytku úvěru
  const tipy = db.byty
    .filter((b) => jeAktivni(b) && b.klient_id !== k.id && ["rekonstrukce", "prodej", "koupeno"].includes(b.faze))
    .map((b) => ({ b, cena: b.predpokladana_cena ?? bytNaklady(b, db).celkem }))
    .filter((x) => x.cena > 0 && x.cena <= s.zbyva)
    .sort((a, b) => b.cena - a.cena)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <Link to="/klienti" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Úvěroví klienti</Link>
      <PageHeader title={jmenoKlienta(k)} sub={<span className="flex flex-wrap items-center gap-2"><FazeBadge {...f} /> {k.banka} <Stitky items={k.stitky} /></span>}>
        <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="size-4" /> Upravit</Button>
        <Button variant="ghost" size="icon" onClick={() => setDel(true)} aria-label="Smazat"><Trash2 className="size-4" /></Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Výše úvěru" value={kc(s.vyse)} sub={k.datum_schvaleni ? `schváleno ${datum(k.datum_schvaleni)}` : undefined} />
        <div className="rounded-xl border bg-card p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Zbývá z úvěru</div>
          <div className={cn("num mt-1 text-xl font-semibold sm:text-2xl", s.zbyva > 0 && "text-good", s.zbyva < 0 && "text-bad")}>{kc(s.zbyva)}</div>
          <div className="mt-2"><Progress value={s.vyuzito} max={s.vyse} /></div>
          <div className="mt-1 text-xs text-muted-foreground">využito {kc(s.vyuzito)} v rozjetých bytech</div>
        </div>
        <Stat label="Naše poplatky" value={kc(s.poplatky)} tone="good" sub="z prodaných flipů" />
        <Stat label="Klient vydělal" value={kc(s.ziskKlienta)} />
      </div>

      {tipy.length > 0 && (
        <Panel title={<span className="flex items-center gap-2"><Lightbulb className="size-4 text-warn" /> Co s jeho zbývajícím úvěrem</span>}>
          <p className="mb-2 text-sm text-muted-foreground">Rozjeté byty, které by ze zbytku úvěru ({kc(s.zbyva)}) mohl koupit:</p>
          <ul className="divide-y">
            {tipy.map(({ b, cena }) => {
              const vlastnik = b.financovani === "klient" ? db.klienti.find((x) => x.id === b.klient_id) : null;
              return (
                <li key={b.id}>
                  <Link to={`/byty/${b.id}`} className="flex items-center justify-between gap-3 py-2 text-sm hover:opacity-80">
                    <span><span className="font-medium">{nazevBytu(b)}</span> <span className="text-xs text-muted-foreground">· {vlastnik ? `klient ${jmenoKlienta(vlastnik)}` : "investoři"} · {BYT_FAZE.find((f) => f.id === b.faze)?.nazev}</span></span>
                    <span className="num">≈ {kc(cena)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Panel className="lg:col-span-3" title="Jeho byty" action={<Button size="sm" onClick={() => setNovyByt(true)}><Plus className="size-4" /> Byt</Button>}>
          {s.byty.length === 0 ? <Prazdne>Zatím žádný byt.</Prazdne> : (
            <ul className="divide-y">
              {s.byty.map((b) => {
                const fl = klientskyFlip(b, db);
                return (
                  <li key={b.id}>
                    <Link to={`/byty/${b.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:opacity-80">
                      <div>
                        <div className="text-sm font-medium">{nazevBytu(b)}</div>
                        <div className="mt-0.5"><FazeBadge {...BYT_FAZE.find((x) => x.id === b.faze)!} /></div>
                      </div>
                      <div className="num text-right text-xs">
                        <div>kupní {kc(b.kupni_cena)}</div>
                        {fl.zisk != null && <div className="text-good">{fl.odhad ? "≈ " : ""}poplatek {kc(fl.poplatek)}</div>}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel className="lg:col-span-2" title="Údaje">
          <Radek label="Telefon">{k.telefon}</Radek>
          <Radek label="E-mail">{k.email}</Radek>
          <Radek label="Adresa">{[k.ulice, [k.psc, k.mesto].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null}</Radek>
          <Radek label="Rodné číslo">{k.rodne_cislo}</Radek>
          <Radek label="Datum narození">{k.datum_narozeni ? datum(k.datum_narozeni) : null}</Radek>
          <Radek label="Banka">{k.banka}</Radek>
          {k.poznamky && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{k.poznamky}</p>}
        </Panel>
      </div>

      <FormDialog open={edit} onOpenChange={setEdit} title="Upravit klienta" wide fields={klientFields(db)} initial={{ ...k }}
        onSubmit={(v) => upravit("klienti", k.id, ocistit<Klient>(v))} />
      <FormDialog open={novyBytOpen} onOpenChange={setNovyByt} title="Nový byt klienta" wide fields={bytFields(db)} initial={novyByt({ financovani: "klient", klient_id: k.id })}
        onSubmit={async (v) => { const r = await vlozit("byty", ocistit<Byt>(v)); if (r) nav(`/byty/${r.id}`); return !!r; }} />
      <Potvrdit open={del} onOpenChange={setDel} title="Smazat klienta?" text="Jeho byty zůstanou, jen bez přiřazeného klienta."
        onConfirm={async () => { if (await smazat("klienti", k.id)) nav("/klienti"); }} />
    </div>
  );
}
