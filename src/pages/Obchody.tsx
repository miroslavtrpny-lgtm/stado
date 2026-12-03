// Tabule obchodů: byty se přesouvají mezi firmou a úvěrovými klienty. Přetažení = prodej (s rozdělením zisku).
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ArrowRight, Banknote, Building2, Calculator, GripVertical, Hourglass, Landmark, Lightbulb, Plus, Store, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { CIL_MARZE, dnes, doporuceneTahy, jeAktivni, jmenoKlienta, kapitalFirmy, klientStav, nakupniZaklad, navrhProdeje, nazevBytu, planNovehoBytu, vlastnikBytu } from "@/lib/calc";
import { BYT_FAZE, type Byt } from "@/lib/types";
import { kc, kcKratce, parseCastka } from "@/lib/format";
import { PageHeader, Stat } from "@/components/common";
import { ProdejDialog } from "@/components/ProdejDialog";
import { ZeptejSeClauda } from "@/components/ZeptejSeClauda";
import { KrokZpet } from "@/components/KrokZpet";
import { ObchodyDetail, type DetailTyp } from "@/components/ObchodyDetail";
import { NovyBytDialog, type NovyBytPreset } from "@/components/NovyBytDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TRH = "__mimo__";

function Sloupec({ id, hlavicka, children, zvyraznit }: { id: string; hlavicka: ReactNode; children: ReactNode; zvyraznit?: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("flex w-[80vw] shrink-0 snap-start flex-col rounded-2xl border bg-muted/40 transition sm:w-72", isOver && "ring-2 ring-primary", zvyraznit && "border-primary/40")}>
      {hlavicka}
      <div className="flex min-h-28 flex-1 flex-col gap-2 p-2">{children}</div>
    </div>
  );
}

function Karta({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cn("cursor-grab touch-manipulation rounded-xl border bg-card p-3 shadow-xs active:cursor-grabbing", isDragging && "opacity-30")}>
      {children}
    </div>
  );
}

export default function Obchody() {
  const { db, nacita, vlozit } = useStore();
  const nav = useNavigate();
  const [prodej, setProdej] = useState<{ byt: Byt; kupujici?: string } | null>(null);
  const [tazeny, setTazeny] = useState<Byt | null>(null);
  const [detail, setDetail] = useState<DetailTyp | null>(null);
  const [nakup, setNakup] = useState("800 000");
  const [marze, setMarze] = useState(CIL_MARZE.stred);
  const [novy, setNovy] = useState<NovyBytPreset | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }));

  const kf = kapitalFirmy(db);
  const tahy = useMemo(() => doporuceneTahy(db), [db]);
  const nakupCislo = parseCastka(nakup) ?? 0;
  const plan = useMemo(() => (nakupCislo > 0 ? planNovehoBytu(db, nakupCislo, marze) : null), [db, nakupCislo, marze]);

  if (nacita) return null;

  const aktivni = db.byty.filter(jeAktivni);
  const firemni = aktivni.filter((b) => vlastnikBytu(b) === "firma");
  const klienti = db.klienti.filter((k) => k.faze !== "hotovo").map((k) => ({ k, s: klientStav(k, db) }));
  const volneUvery = klienti.reduce((a, x) => a + Math.max(0, x.s.zbyva), 0);

  const konec = (e: DragEndEvent) => {
    setTazeny(null);
    const b = db.byty.find((x) => x.id === e.active.id);
    const cil = e.over?.id as string | undefined;
    if (!b || !cil || cil === vlastnikBytu(b)) return;
    if (cil === "firma") return toast("Zpět firmě zatím nejde", { description: "Byt může firma prodat klientovi, ne koupit zpět." });
    setProdej({ byt: b, kupujici: cil });
  };

  const KartaBytu = ({ b }: { b: Byt }) => {
    const n = navrhProdeje(db, b);
    const f = BYT_FAZE.find((x) => x.id === b.faze)!;
    const k1 = n.kandidati[0];
    return (
      <div className="space-y-1.5 text-sm">
        <div className="flex items-start gap-1.5">
          <GripVertical className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <Link to={`/byty/${b.id}`} onPointerDown={(e) => e.stopPropagation()} className="min-w-0 flex-1 font-semibold leading-snug hover:underline">{nazevBytu(b)}</Link>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="rounded px-1.5 py-0.5 font-medium" style={{ background: f.barva + "22", color: f.barva }}>{f.nazev}</span>
          <span className="num text-muted-foreground">za {kcKratce(nakupniZaklad(b, db))}</span>
        </div>
        {n.odhad.platny != null && (
          <div className="flex flex-wrap items-center gap-x-2 text-xs">
            <span className="num text-muted-foreground">odhad {kcKratce(n.odhad.platny)}{n.odhad.rekoBezi ? " (po reko)" : ""}</span>
            <span className={cn("num rounded px-1.5 py-0.5 font-bold", (n.odhad.rezerva ?? 0) > 0 ? "bg-good/15 text-good" : "bg-bad/10 text-bad")}>
              rezerva {kcKratce(n.odhad.rezerva)}
            </span>
            {n.poReko && <span className="num text-muted-foreground">po reko až {kcKratce(n.poReko)}</span>}
          </div>
        )}
        {n.zaklad <= 0 ? (
          <div className="rounded-lg bg-muted px-2 py-1 text-xs text-muted-foreground">Doplň kupní cenu – pak navrhnu kupce</div>
        ) : n.bezRezervy ? (
          <div className="rounded-lg bg-bad/10 px-2 py-1 text-xs text-bad">Rezerva vyčerpaná – reko, nový odhad, nebo prodej na trhu</div>
        ) : k1 ? (
          <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setProdej({ byt: b, kupujici: k1.klient.id })}
            className="flex w-full items-center gap-1 rounded-lg bg-good/10 px-2 py-1 text-left text-xs font-semibold text-good hover:bg-good/20">
            <ArrowRight className="size-3.5 shrink-0" /> {k1.klient.prijmeni} za {kcKratce(n.cena)} <span className="ml-auto font-normal">+{Math.round((n.marze ?? 0) * 100)} %</span>
          </button>
        ) : (
          <div className="rounded-lg bg-warn/10 px-2 py-1 text-xs text-warn">Na {kcKratce(n.cena)} teď nikdo nemá úvěr</div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Obchody" sub="Přetáhni byt na klienta = prodej. Firma bere marži, prodávající klient svůj dohodnutý podíl. Cíl: 30–40 % z každého bytu.">
        <KrokZpet />
        <ZeptejSeClauda label="Zeptat se Clauda" vychoziOtazka="Podívej se na volné úvěry klientů a byty. Navrhni další tahy: komu prodat který byt a za kolik, a za kolik koupit nový byt, aby firma brala 30–40 % a využil se co nejvíc kapitál klientů. Hlídej odhad banky." />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat onClick={() => setDetail("zisk")} icon={Banknote} barva="#db2777" zvyraznit label="Zisk firmy" value={kcKratce(kf.zisk)} sub={`+ čeká ${kcKratce(kf.ocekavano)}`} />
        <Stat onClick={() => setDetail("vyplaty")} icon={Wallet} barva="#d97706" label="K vyplacení klientům" value={kcKratce(kf.kVyplaceni)} sub={kf.vyplaceno ? `vyplaceno ${kcKratce(kf.vyplaceno)}` : "jejich podíly ze zisku"} />
        <Stat onClick={() => setDetail("uvery")} icon={Landmark} barva="var(--good)" zvyraznit label="Volné úvěry klientů" value={kcKratce(volneUvery)} sub="jen schválené" />
        <Stat onClick={() => setDetail("byty")} icon={Building2} barva="#2563eb" label="Byty firmy v běhu" value={kcKratce(kf.vBytech)} sub={`${firemni.length} rozjetých`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        {/* plánovač nového bytu */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Calculator className="size-5 text-primary" /> Plánovač nového bytu</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">Koupit za</div>
              <Input autoComplete="off" className="num w-40 font-semibold" value={nakup} placeholder="např. 800000" onChange={(e) => setNakup(e.target.value)} />
            </div>
            <div className="min-w-40 flex-1 space-y-1">
              <div className="flex justify-between text-xs font-medium text-muted-foreground"><span>Marže firmy</span><span className="num font-bold text-foreground">{Math.round(marze * 100)} %</span></div>
              <input type="range" min={0.1} max={1.2} step={0.01} value={marze} onChange={(e) => setMarze(Number(e.target.value))} className="w-full accent-[var(--primary)]" />
              <div className="flex justify-between text-[10px] text-muted-foreground"><span>10 %</span><span>cíl 30–40 %</span><span>120 %</span></div>
            </div>
          </div>
          {plan && nakupCislo > 0 && (
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-lg bg-muted p-2.5"><div className="text-xs text-muted-foreground">Prodat klientovi za</div><div className="num text-lg font-bold">{kc(plan.cena)}</div></div>
                <div className="rounded-lg bg-good/10 p-2.5"><div className="text-xs text-muted-foreground">Marže firmy</div><div className="num text-lg font-bold text-good">{kc(plan.zisk)}</div></div>
              </div>
              {plan.kandidati.length ? (
                <>
                  <div className="text-xs font-medium text-muted-foreground">Kdo ho může koupit (doporučený první):</div>
                  <p className="text-[11px] leading-snug text-muted-foreground">
                    Pořadí: <b>1.</b> jen kdo má dost <b>schváleného</b> volného úvěru · <b>2.</b> přednost má, kdo ještě <b>nemá byt</b> (ať se úvěry nefláká) ·
                    <b> 3.</b> pak ten, komu úvěr stačí <b>nejtěsněji</b> – velké úvěry šetříme na dražší byty. Domluvený kupec (štítek „kupec: …“) má přednost před všemi.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {plan.kandidati.map((x, i) => (
                      <span key={x.klient.id} className={cn("rounded-lg border px-2 py-1 text-xs", i === 0 && "border-primary bg-accent font-semibold")}>
                        {i === 0 && "★ "}{jmenoKlienta(x.klient)} · zbude {kcKratce(x.poNakupu)}{x.volny ? "" : " · už má byt"}
                      </span>
                    ))}
                  </div>
                </>
              ) : <p className="text-sm text-warn">Na {kc(plan.cena)} teď nemá nikdo volný schválený úvěr.</p>}
              <Button size="sm" onClick={() => setNovy({ faze: "rezervace", kupuje: "firma", kupni: nakupCislo, prodatZa: plan.cena, kupec: plan.kandidati[0]?.klient.id, marze })}>
                <Plus className="size-4" /> Založit tento byt
              </Button>
            </div>
          )}
        </section>

        {/* doporučené tahy */}
        <section className="rounded-2xl border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Lightbulb className="size-5 text-warn" /> Doporučené tahy</h2>
          {tahy.length === 0 ? <p className="text-sm text-muted-foreground">Zatím nic – přidej byty a úvěry klientů.</p> : (
            <ul className="space-y-2">
              {tahy.slice(0, 6).map((t, i) => {
                const b = t.bytId ? db.byty.find((x) => x.id === t.bytId) : null;
                return (
                  <li key={i} className={cn("flex items-start gap-2 rounded-xl border p-2.5 text-sm", t.uroven === "akce" ? "border-good/30 bg-good/5" : "bg-muted/40")}>
                    {t.uroven === "akce" ? <TrendingUp className="mt-0.5 size-4 shrink-0 text-good" /> : <Hourglass className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                    <span className="min-w-0 flex-1 leading-snug">{t.text}</span>
                    {t.uroven === "akce" && b && t.klientId && (
                      <Button size="sm" className="shrink-0" onClick={() => setProdej({ byt: b, kupujici: t.klientId })}>Provést</Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* tabule */}
      <DndContext sensors={sensors} onDragStart={(e) => setTazeny(db.byty.find((x) => x.id === e.active.id) ?? null)} onDragEnd={konec} onDragCancel={() => setTazeny(null)}>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-4 md:-mx-8 md:px-8">
          <Sloupec id="firma" zvyraznit hlavicka={
            <div className="rounded-t-2xl bg-primary/10 px-3 py-3">
              <div className="flex items-center gap-2 font-bold text-primary"><Building2 className="size-4" /> Firma</div>
              <div className="num mt-1 text-xs text-muted-foreground">zisk {kc(kf.zisk)} · v bytech {kcKratce(kf.vBytech)}</div>
            </div>
          }>
            {firemni.map((b) => <Karta key={b.id} id={b.id}><KartaBytu b={b} /></Karta>)}
            <button onClick={() => setNovy({ faze: "hledani", kupuje: "firma" })} className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground hover:bg-card">
              <Plus className="mr-1 inline size-4" /> Byt, který kupuje firma
            </button>
          </Sloupec>

          {klienti.map(({ k, s }) => (
            <Sloupec key={k.id} id={k.id} hlavicka={
              <div className="px-3 py-3">
                <Link to={`/klienti/${k.id}`} className="font-bold hover:underline">{jmenoKlienta(k)}</Link>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-xs text-muted-foreground">volný úvěr</span>
                  <span className={cn("num font-bold", s.zbyva > 0 ? "text-good" : "text-muted-foreground")}>{kc(s.zbyva)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-good" style={{ width: `${s.vyse ? Math.min(100, (s.vyuzito / s.vyse) * 100) : 0}%` }} /></div>
                {s.ceka > 0 && <div className="num mt-1 text-xs font-semibold text-warn">čeká se na {kcKratce(s.ceka)}</div>}
                {tazeny && vlastnikBytu(tazeny) !== k.id && (() => {
                  const c = navrhProdeje(db, tazeny).cena;
                  return <div className={cn("mt-1.5 rounded px-1.5 py-0.5 text-center text-[11px] font-bold", s.zbyva >= c ? "bg-good/15 text-good" : "bg-bad/10 text-bad")}>{s.zbyva >= c ? `✓ stačí na ${kcKratce(c)}` : `✗ nestačí na ${kcKratce(c)}`}</div>;
                })()}
              </div>
            }>
              {s.aktivni.map((b) => <Karta key={b.id} id={b.id}><KartaBytu b={b} /></Karta>)}
              {s.aktivni.length === 0 && <div className="rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">Nemá byt – sem přetáhni byt na prodej</div>}
            </Sloupec>
          ))}

          <Sloupec id={TRH} hlavicka={
            <div className="px-3 py-3">
              <div className="flex items-center gap-2 font-bold"><Store className="size-4" /> Prodej mimo klienty</div>
              <div className="mt-1 text-xs text-muted-foreground">přetáhni sem byt prodaný na trhu</div>
            </div>
          }>
            <div className="rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">Konečný prodej – zisk se rozdělí stejně</div>
          </Sloupec>
        </div>
        <DragOverlay>{tazeny ? <div className="w-72 rotate-2 rounded-xl border bg-card p-3 shadow-xl"><KartaBytu b={tazeny} /></div> : null}</DragOverlay>
      </DndContext>

      <p className="text-xs text-muted-foreground">Tip: na mobilu podrž prst na bytu a táhni na klienta. Nebo klikni na zelený návrh „→ jméno za cenu“ přímo na kartě.</p>

      <ObchodyDetail typ={detail} onClose={() => setDetail(null)} />
      <ProdejDialog byt={prodej?.byt ?? null} open={!!prodej} onOpenChange={(o) => !o && setProdej(null)} kupujiciId={prodej?.kupujici} />
      <NovyBytDialog open={!!novy} onOpenChange={(o) => !o && setNovy(null)} preset={novy ?? {}} onHotovo={(id) => toast("Byt je na tabuli", { action: { label: "Otevřít", onClick: () => nav(`/byty/${id}`) } })} />
    </div>
  );
}
