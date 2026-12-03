// Tabule obchodů: byty se přesouvají mezi firmou a úvěrovými klienty. Přetažení = prodej (s rozdělením zisku).
import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { ArrowRight, Banknote, Building2, Calculator, GripVertical, Hourglass, Landmark, Lightbulb, Plus, Search, Store, TrendingUp, Wallet } from "lucide-react";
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

function Zona({ id, hlavicka, children, className, stav }: { id: string; hlavicka: ReactNode; children: ReactNode; className?: string; stav?: "ano" | "ne" | null }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn(
      "relative flex min-w-0 flex-col rounded-2xl border bg-muted/40 transition",
      isOver && "ring-2 ring-primary",
      stav === "ano" && "border-good/60 bg-good/5",
      stav === "ne" && "opacity-45",
      className,
    )}>
      {hlavicka}
      <div className="flex min-h-16 flex-1 flex-col gap-2 p-2">{children}</div>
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
  const [hledat, setHledat] = useState("");
  const [filtr, setFiltr] = useState<"vse" | "bez" | "s" | "volny">("vse");
  const [razeni, setRazeni] = useState<"volne" | "abc" | "byty">("volne");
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
          <Link to={`/byty/${b.id}`} draggable={false} className="min-w-0 flex-1 font-semibold leading-snug hover:underline">{nazevBytu(b)}</Link>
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
        <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setProdej({ byt: b })} className="w-full rounded-lg border px-2 py-1 text-left text-xs font-medium text-muted-foreground hover:bg-muted">
          Prodat komu… (vybrat ze seznamu)
        </button>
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
        {/* Firma + prodej mimo klienty */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 [&>*]:min-w-0">
          <Zona id="firma" className="border-primary/40 md:col-span-2" hlavicka={
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-t-2xl bg-primary/10 px-3 py-2.5">
              <div className="flex items-center gap-2 font-bold text-primary"><Building2 className="size-4" /> Firma</div>
              <div className="num text-xs text-muted-foreground">zisk {kc(kf.zisk)} · v bytech {kcKratce(kf.vBytech)}</div>
            </div>
          }>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {firemni.map((b) => <Karta key={b.id} id={b.id}><KartaBytu b={b} /></Karta>)}
              <button onClick={() => setNovy({ faze: "hledani", kupuje: "firma" })} className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground hover:bg-card">
                <Plus className="mr-1 inline size-4" /> Byt, který kupuje firma
              </button>
            </div>
          </Zona>
          <Zona id={TRH} hlavicka={
            <div className="px-3 py-2.5">
              <div className="flex items-center gap-2 font-bold"><Store className="size-4" /> Prodej mimo klienty</div>
              <div className="text-xs text-muted-foreground">přetáhni sem byt prodaný na trhu</div>
            </div>
          }>
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed p-3 text-center text-xs text-muted-foreground">Konečný prodej – zisk se rozdělí stejně</div>
          </Zona>
        </div>

        {/* klienti pod sebou s filtrem */}
        {(() => {
          const q = hledat.trim().toLowerCase();
          const cenaTazeneho = tazeny ? navrhProdeje(db, tazeny).cena : null;
          const seznam = klienti
            .filter(({ k }) => !q || jmenoKlienta(k).toLowerCase().includes(q))
            .filter(({ s }) => filtr === "vse" || (filtr === "bez" ? s.aktivni.length === 0 : filtr === "s" ? s.aktivni.length > 0 : s.zbyva >= 300_000))
            .sort((a, b) => razeni === "abc" ? jmenoKlienta(a.k).localeCompare(jmenoKlienta(b.k), "cs") : razeni === "byty" ? b.s.aktivni.length - a.s.aktivni.length || b.s.zbyva - a.s.zbyva : b.s.zbyva - a.s.zbyva);
          const pocty = { vse: klienti.length, bez: klienti.filter((x) => x.s.aktivni.length === 0).length, s: klienti.filter((x) => x.s.aktivni.length > 0).length, volny: klienti.filter((x) => x.s.zbyva >= 300_000).length };
          return (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="mr-1 flex items-center gap-2 text-base font-bold"><Landmark className="size-5 text-good" /> Úvěroví klienti</h2>
                <div className="relative min-w-40 flex-1 sm:max-w-60">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                  <Input value={hledat} onChange={(e) => setHledat(e.target.value)} placeholder="Hledat klienta…" className="pl-8" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([["vse", "Všichni"], ["volny", "S volným úvěrem"], ["bez", "Bez bytu"], ["s", "S bytem"]] as const).map(([id, l]) => (
                    <button key={id} onClick={() => setFiltr(id)} className={cn("rounded-full border px-3 py-1 text-xs font-semibold", filtr === id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                      {l} <span className="opacity-70">{pocty[id]}</span>
                    </button>
                  ))}
                </div>
                <select value={razeni} onChange={(e) => setRazeni(e.target.value as typeof razeni)} className="h-8 rounded-md border bg-transparent px-2 text-xs">
                  <option value="volne">Nejvíc volného úvěru</option>
                  <option value="byty">Kdo má byt</option>
                  <option value="abc">Podle jména</option>
                </select>
              </div>
              {tazeny && cenaTazeneho != null && (
                // pevně dole na obrazovce – nic se při tažení neposune
                <div className="pointer-events-none fixed inset-x-4 bottom-24 z-40 mx-auto max-w-md rounded-xl bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground shadow-lg md:bottom-6">
                  Pusť byt na klienta · zeleně = úvěr stačí na {kc(cenaTazeneho)}
                </div>
              )}
              {seznam.length === 0 ? (
                <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Žádný klient neodpovídá filtru.</div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
                  {seznam.map(({ k, s }) => {
                    const stav = tazeny && vlastnikBytu(tazeny) !== k.id && cenaTazeneho != null ? (s.zbyva >= cenaTazeneho ? "ano" : "ne") : null;
                    return (
                      <Zona key={k.id} id={k.id} stav={stav} hlavicka={
                        <div className="px-3 pt-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <Link to={`/klienti/${k.id}`} className="truncate font-bold hover:underline">{jmenoKlienta(k)}</Link>
                            <span className={cn("num shrink-0 font-bold", s.zbyva > 0 ? "text-good" : "text-muted-foreground")}>{kcKratce(s.zbyva)}</span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-good" style={{ width: `${s.vyse ? Math.min(100, (s.vyuzito / s.vyse) * 100) : 0}%` }} /></div>
                          <div className="num mt-1 flex justify-between text-[11px] text-muted-foreground">
                            <span>volný úvěr z {kcKratce(s.vyse)}</span>
                            {s.ceka > 0 && <span className="font-semibold text-warn">čeká {kcKratce(s.ceka)}</span>}
                          </div>
                          {stav && <div className={cn("absolute -top-2.5 right-3 rounded-full px-2 py-0.5 text-[11px] font-bold shadow", stav === "ano" ? "bg-good text-white" : "bg-bad text-white")}>{stav === "ano" ? "✓ stačí" : "✗ nestačí"}</div>}
                        </div>
                      }>
                        {s.aktivni.map((b) => <Karta key={b.id} id={b.id}><KartaBytu b={b} /></Karta>)}
                        {s.aktivni.length === 0 && <div className="rounded-xl border border-dashed p-2.5 text-center text-xs text-muted-foreground">Nemá byt – přetáhni sem byt na prodej</div>}
                      </Zona>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()}
        <DragOverlay>{tazeny ? <div className="w-72 rotate-2 rounded-xl border bg-card p-3 shadow-xl"><KartaBytu b={tazeny} /></div> : null}</DragOverlay>
      </DndContext>

      <p className="text-xs text-muted-foreground">Tip: na mobilu podrž prst na bytu a táhni na klienta (stránka se při tažení sama posouvá). Nebo klikni na zelený návrh „→ jméno za cenu“ nebo „Prodat komu…“ přímo na kartě.</p>

      <ObchodyDetail typ={detail} onClose={() => setDetail(null)} />
      <ProdejDialog byt={prodej?.byt ?? null} open={!!prodej} onOpenChange={(o) => !o && setProdej(null)} kupujiciId={prodej?.kupujici} />
      <NovyBytDialog open={!!novy} onOpenChange={(o) => !o && setNovy(null)} preset={novy ?? {}} onHotovo={(id) => toast("Byt je na tabuli", { action: { label: "Otevřít", onClick: () => nav(`/byty/${id}`) } })} />
    </div>
  );
}
