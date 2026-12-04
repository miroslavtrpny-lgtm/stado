import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Banknote, Hourglass, Landmark, Lightbulb, Pencil, Plus, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { bytNaklady, dnes, jeAktivni, nabizetKlientovi, jmenoKlienta, klientskyFlip, klientStav, nazevBytu } from "@/lib/calc";
import { BYT_FAZE, KLIENT_FAZE, UVER_STAV, type Byt, type Klient, type Uver } from "@/lib/types";
import { datum, kc } from "@/lib/format";
import { FazeBadge, PageHeader, Panel, Potvrdit, Prazdne, Progress, Radek, Stat, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { NovyBytDialog } from "@/components/NovyBytDialog";
import { bytFields, klientFields, novyByt, ocistit, uverFields } from "@/components/forms";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { UkolyPanel } from "@/components/UkolyPanel";
import { PristupPanel } from "@/components/PristupPanel";
import { PartnerRadek } from "@/components/PartnerRadek";
import { RadekAkce } from "@/components/RadekAkce";

export default function KlientDetail() {
  const { id } = useParams();
  const { db, nacita, upravit, vlozit, smazat } = useStore();
  const nav = useNavigate();
  const [edit, setEdit] = useState(false);
  const [novyBytOpen, setNovyByt] = useState(false);
  const [del, setDel] = useState(false);
  const [uver, setUver] = useState<Partial<Uver> | null>(null);

  const k = db.klienti.find((x) => x.id === id);
  if (nacita) return null;
  if (!k) return <Prazdne>Klient nenalezen. <Link to="/klienti" className="text-primary underline">Zpět</Link></Prazdne>;
  const s = klientStav(k, db);
  const f = KLIENT_FAZE.find((x) => x.id === k.faze) ?? KLIENT_FAZE[0];

  // Doporučení: byty jiných klientů / investorů, které by mohl koupit ze zbytku úvěru
  const tipy = db.byty
    .filter((b) => jeAktivni(b) && b.klient_id !== k.id && ["rekonstrukce", "prodej", "koupeno"].includes(b.faze) && nabizetKlientovi(b, k))
    .map((b) => ({ b, cena: b.predpokladana_cena ?? bytNaklady(b, db).celkem }))
    .filter((x) => x.cena > 0 && x.cena <= s.zbyva)
    .sort((a, b) => b.cena - a.cena)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <Link to="/klienti" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Úvěroví klienti</Link>
      <PageHeader title={jmenoKlienta(k)} sub={<span className="flex flex-wrap items-center gap-2"><FazeBadge {...f} /> <Stitky items={k.stitky} /></span>}>
        <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="size-4" /> Upravit</Button>
        <Button variant="ghost" size="icon" onClick={() => setDel(true)} aria-label="Smazat"><Trash2 className="size-4" /></Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Landmark} barva="var(--good)" zvyraznit label="Schválené úvěry" value={kc(s.vyse)} tone="good" sub={`${s.uvery.filter((u) => u.stav === "schvalen").length || (s.vyse ? 1 : 0)}× schválen`} />
        <div className="min-w-0 rounded-xl border bg-card p-3.5 sm:p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Zbývá ze schválených</div>
          <div className={cn("num mt-2 truncate text-lg font-bold sm:text-xl", s.zbyva > 0 && "text-good", s.zbyva < 0 && "text-bad")}>{kc(s.zbyva)}</div>
          <div className="mt-2"><Progress value={s.vyuzito} max={s.vyse} /></div>
          <div className="mt-1 text-xs text-muted-foreground">využito {kc(s.vyuzito)} v rozjetých bytech</div>
        </div>
        <Stat icon={Hourglass} barva="#d97706" zvyraznit={s.ceka > 0} label="Čeká se" value={kc(s.ceka)} sub={s.zamitnuto ? `zamítnuto ${kc(s.zamitnuto)}` : "úvěry v řízení"} />
        <Stat icon={Banknote} barva="#db2777" label="Naše poplatky" value={kc(s.poplatky)} sub={`klient vydělal ${kc(s.ziskKlienta)}`} />
      </div>

      <Panel title={<span className="flex items-center gap-2"><Landmark className="size-4" /> Úvěry</span>} action={<Button size="sm" onClick={() => setUver({ stav: "ceka", datum: dnes() })}><Plus className="size-4" /> Úvěr</Button>}>
        {s.uvery.length === 0 ? (
          <Prazdne>{k.vyse_uveru ? `Evidovaný úvěr ${kc(k.vyse_uveru)} (starý záznam). Přidej ho jako úvěr, ať můžeš měnit stav.` : "Zatím žádný úvěr."}</Prazdne>
        ) : (
          <ul className="divide-y">
            {s.uvery.map((u) => {
              const st = UVER_STAV.find((x) => x.id === u.stav)!;
              return (
                <li key={u.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setUver(u)}>
                    <div className="num text-sm font-semibold">{kc(u.castka)}</div>
                    <div className="truncate text-xs text-muted-foreground">{[u.banka, u.datum && datum(u.datum), u.poznamka].filter(Boolean).join(" · ") || "bez banky"}</div>
                  </button>
                  <Select value={u.stav} onValueChange={(v) => void upravit("uvery", u.id, { stav: v as Uver["stav"] })}>
                    <SelectTrigger className="h-8 w-36 border-0 font-semibold" style={{ background: `color-mix(in oklab, ${st.barva} 15%, transparent)`, color: st.barva }}>
                      <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: st.barva }} />{st.nazev}</span>
                    </SelectTrigger>
                    <SelectContent>
                      {UVER_STAV.map((x) => <SelectItem key={x.id} value={x.id}><span className="inline-block size-2 rounded-full" style={{ background: x.barva }} /> {x.nazev}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <RadekAkce co="úvěr" popis={`${kc(u.castka)}${u.banka ? ` · ${u.banka}` : ""}.`} onUpravit={() => setUver(u)} onSmazat={() => void smazat("uvery", u.id)} />
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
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
          <PartnerRadek partnerId={k.partner_id} label="Přivedl partner" />
          <Radek label="Telefon">{k.telefon}</Radek>
          <Radek label="E-mail">{k.email}</Radek>
          <Radek label="Adresa">{[k.ulice, [k.psc, k.mesto].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null}</Radek>
          <Radek label="Rodné číslo">{k.rodne_cislo}</Radek>
          <Radek label="Datum narození">{k.datum_narozeni ? datum(k.datum_narozeni) : null}</Radek>
          {k.poznamky && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{k.poznamky}</p>}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <UkolyPanel className="lg:col-span-3" osoba={{ typ: "klient", id: k.id }} />
        <PristupPanel className="lg:col-span-2" typ="klient" id={k.id} jmeno={k.jmeno} prijmeni={k.prijmeni} />
      </div>

      <FormDialog open={edit} onOpenChange={setEdit} title="Upravit klienta" wide fields={klientFields(db)} initial={{ ...k }}
        onSubmit={(v) => upravit("klienti", k.id, ocistit<Klient>(v))} />
      <NovyBytDialog open={novyBytOpen} onOpenChange={setNovyByt} preset={{ kupuje: k.id, faze: "koupeno" }} onHotovo={(id) => nav(`/byty/${id}`)} />
      <FormDialog open={!!uver} onOpenChange={(o) => !o && setUver(null)} title={uver?.id ? "Upravit úvěr" : "Nový úvěr"} fields={uverFields} initial={uver ?? {}}
        onSubmit={async (v) => {
          const row = { banka: (v.banka as string) ?? null, castka: v.castka as number, stav: (v.stav as Uver["stav"]) ?? "ceka", datum: (v.datum as string) ?? null, poznamka: (v.poznamka as string) ?? null };
          if (uver?.id) return upravit("uvery", uver.id, row);
          return !!(await vlozit("uvery", { ...row, klient_id: k.id }));
        }} />
      <Potvrdit open={del} onOpenChange={setDel} title="Smazat klienta?" text="Smažou se i jeho úvěry. Jeho byty zůstanou, jen bez přiřazeného klienta."
        onConfirm={async () => { if (await smazat("klienti", k.id)) nav("/klienti"); }} />
    </div>
  );
}
