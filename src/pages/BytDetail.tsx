import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRightLeft, History, ShoppingCart, Activity, Hammer, Home, Pencil, Plus, Receipt, Sparkles, Tag, Trash2, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { PartnerRadek } from "@/components/PartnerRadek";
import { RadekAkce } from "@/components/RadekAkce";
import { retezBytu, udalostiBytu, odhadBytu, bytFinancovani, bytNaklady, bytRozdeleni, bytZisk, delkaFlipu, dnes, jmenoInvestora, jmenoKlienta, klientskyFlip, klientStav, nazevBytu, navrhFinancovani, MIN_DNU_DO_KONCE } from "@/lib/calc";
import { BYT_FAZE, UCEL_NAZEV, type Alokace, type Byt, type Naklad } from "@/lib/types";
import { datum, kc, pct } from "@/lib/format";
import { PageHeader, Panel, Potvrdit, Prazdne, Progress, Radek, Stat, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FormDialog } from "@/components/FormDialog";
import { bytFields, nakladFields, ocistit } from "@/components/forms";
import { AlokaceDialog } from "@/components/AlokaceDialog";
import { ZeptejSeClauda } from "@/components/ZeptejSeClauda";
import { ProdejDialog } from "@/components/ProdejDialog";
import { KrokZpet } from "@/components/KrokZpet";
import { cn } from "@/lib/utils";

export default function BytDetail() {
  const { id } = useParams();
  const { db, nacita, upravit, vlozit, smazat } = useStore();
  const nav = useNavigate();
  const [edit, setEdit] = useState(false);
  const [naklad, setNaklad] = useState<Partial<Naklad> | null>(null);
  const [alok, setAlok] = useState<{ upravit?: Alokace } | null>(null);
  const [navrh, setNavrh] = useState(false);
  const [preprodej, setPreprodej] = useState(false);
  const [del, setDel] = useState(false);

  const b = db.byty.find((x) => x.id === id);
  if (nacita) return null;
  if (!b) return <Prazdne>Byt nenalezen. <Link to="/byty" className="text-primary underline">Zpět</Link></Prazdne>;

  const n = bytNaklady(b, db);
  const z = bytZisk(b, db);
  const fin = bytFinancovani(b, db);
  const rozdeleni = bytRozdeleni(b, db);
  const naklady = db.naklady.filter((x) => x.byt_id === b.id);
  const delka = delkaFlipu(b);
  const klient = b.klient_id ? db.klienti.find((k) => k.id === b.klient_id) : null;
  const kf = klientskyFlip(b, db);
  const rozpocet = b.rozpocet_reko ?? 0;

  const potrebaByt = Math.max(0, n.kupni + n.ostatni - fin.byt);
  const potrebaReko = Math.max(0, Math.max(rozpocet, n.reko) - fin.reko);
  const navrhVysledek = navrhFinancovani(db, { byt: potrebaByt, reko: potrebaReko });

  const zmenFazi = (f: string) => {
    const patch: Partial<Byt> = { faze: f as Byt["faze"], faze_od: dnes() };
    if (f === "koupeno" && !b.datum_koupe) patch.datum_koupe = dnes();
    if (f === "prodano" && !b.datum_prodeje) patch.datum_prodeje = dnes();
    void upravit("byty", b.id, patch);
    void vlozit("historie", { typ: "faze", data: { byt_id: b.id, z: b.faze, na: f }, vraceno: false });
  };

  const pouzitNavrh = async () => {
    for (const r of navrhVysledek.radky) await vlozit("alokace", { byt_id: b.id, investor_id: r.investor.id, castka: r.castka, ucel: r.ucel, datum: dnes() });
    toast.success(`Přiřazeno ${navrhVysledek.radky.length} investorů`);
    setNavrh(false);
  };

  return (
    <div className="space-y-6">
      <Link to="/byty" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Byty</Link>
      <PageHeader title={nazevBytu(b)} sub={<span className="flex flex-wrap items-center gap-2">{[b.dispozice, b.mesto, b.financovani === "klient" ? "úvěrový klient" : "kapitál investorů"].filter(Boolean).join(" · ")} <Stitky items={b.stitky} /></span>}>
        <Select value={b.faze} onValueChange={zmenFazi}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{BYT_FAZE.map((f) => <SelectItem key={f.id} value={f.id}><span className="inline-block size-2 rounded-full" style={{ background: f.barva }} /> {f.nazev}</SelectItem>)}</SelectContent>
        </Select>
        {b.faze === "prodano" && <KrokZpet bytId={b.id} label="Vrátit prodej" size="default" />}
        <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="size-4" /> Upravit</Button>
        <Button variant="ghost" size="icon" onClick={() => setDel(true)} aria-label="Smazat"><Trash2 className="size-4" /></Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        <Stat icon={Home} barva="#2563eb" label="Kupní cena" value={kc(b.kupni_cena)} sub={b.ostatni_naklady ? `+ poplatky ${kc(b.ostatni_naklady)}` : undefined} />
        <Stat icon={Hammer} barva="#ea580c" label="Rekonstrukce" value={kc(n.reko)} sub={rozpocet ? `rozpočet ${kc(rozpocet)}` : undefined} tone={rozpocet && n.reko > rozpocet ? "bad" : undefined} />
        <Stat icon={Receipt} barva="#64748b" label="Náklady celkem" value={kc(n.celkem)} />
        <Stat icon={Tag} barva="#0891b2" label={b.faze === "prodano" ? "Prodáno za" : "Předpokládaná cena"} value={kc(b.faze === "prodano" ? b.prodejni_cena : (b.prodejni_cena ?? b.predpokladana_cena))} sub={delka != null ? `flip trval ${delka} dní` : b.datum_koupe ? `koupeno ${datum(b.datum_koupe)}` : undefined} />
        <Stat icon={TrendingUp} zvyraznit label={z.odhad ? "Zisk (odhad)" : "Zisk"} value={kc(z.zisk)} sub={z.roi != null ? `ROI ${pct(z.roi)}` : undefined} tone={z.zisk == null ? undefined : z.zisk >= 0 ? "good" : "bad"} />
      </div>

      {(() => {
        const r = retezBytu(db, b);
        const aktualni = r[r.length - 1];
        if (aktualni.id === b.id) return null;
        const majitel = aktualni.financovani === "klient" ? db.klienti.find((k) => k.id === aktualni.klient_id) : null;
        return (
          <Link to={`/byty/${aktualni.id}`} className="flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 p-3 text-sm font-medium text-primary hover:bg-primary/15">
            <History className="size-4" /> Starší záznam tohoto bytu. Teď ho vlastní {majitel ? jmenoKlienta(majitel) : "firma"} – otevřít aktuální stav →
          </Link>
        );
      })()}

      {(() => {
        const o = odhadBytu(b, db);
        if (o.ted == null && o.poReko == null) return (
          <button onClick={() => setEdit(true)} className="w-full rounded-xl border border-dashed p-3 text-left text-sm text-muted-foreground hover:bg-muted">
            Doplň odhad z Vala (teď a po rekonstrukci) – podle něj se počítá rezerva a cena pro dalšího klienta.
          </button>
        );
        const tone = o.rezerva == null ? "var(--muted-foreground)" : o.rezerva > 0 ? "var(--good)" : "var(--bad)";
        return (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl border p-3 text-sm" style={{ background: `color-mix(in oklab, ${tone} 8%, var(--card))`, borderColor: `color-mix(in oklab, ${tone} 35%, var(--border))` }}>
            <span className="font-semibold">Odhad (Valo)</span>
            <span>teď <b className="num">{kc(o.ted)}</b></span>
            <span>po reko <b className="num">{kc(o.poReko)}</b></span>
            <span className="text-muted-foreground">byt stál <b className="num text-foreground">{kc(o.zaklad)}</b></span>
            <span className="ml-auto font-bold" style={{ color: tone }}>
              {o.rezerva == null ? "" : o.rezerva > 0 ? `Rezerva ${kc(o.rezerva)}` : "Rezerva vyčerpaná"}
              {o.rezervaPoReko != null && !o.rekoBezi && o.rezervaPoReko > (o.rezerva ?? 0) ? ` · po reko ${kc(o.rezervaPoReko)}` : ""}
            </span>
          </div>
        );
      })()}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        {b.financovani === "investori" ? (
          <Panel className="lg:col-span-3" title="Financování a rozdělení zisku" action={
            <div className="flex flex-wrap gap-2">
              {b.faze !== "prodano" && <Button size="sm" variant="outline" onClick={() => setPreprodej(true)}><ArrowRightLeft className="size-4" /> Prodat klientovi</Button>}
              <Button size="sm" variant="outline" onClick={() => setNavrh(true)}><Sparkles className="size-4" /> Navrhnout</Button>
              <Button size="sm" onClick={() => setAlok({})}><Plus className="size-4" /> Přiřadit</Button>
            </div>}>
            <div className="mb-4 space-y-1.5">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Pokryto</span><span className="num font-medium">{kc(fin.celkem)} z {kc(n.celkem)}</span></div>
              <Progress value={fin.celkem} max={Math.max(n.celkem, 1)} tone={fin.celkem >= n.celkem ? "good" : "warn"} />
              {n.celkem - fin.celkem > 1000 && <p className="text-xs text-warn">Investoři nepokrývají {kc(n.celkem - fin.celkem)} – tuto část platí firma ze svého a bere z ní zisk.</p>}
              {fin.celkem - n.celkem > 1000 && <p className="text-xs text-muted-foreground">Vloženo o {kc(fin.celkem - n.celkem)} víc než náklady – rezerva projektu.</p>}
            </div>
            {fin.alokace.length === 0 && rozdeleni.firmaVlozila <= 0 ? <Prazdne>Zatím žádní investoři. Klikni na „Navrhnout“ – poskládám to z volných peněz.</Prazdne> : (
              <ul className="-mx-4 divide-y border-y">
                {fin.alokace.map((a) => {
                  const inv = db.investori.find((i) => i.id === a.investor_id);
                  const podil = fin.celkem + rozdeleni.firmaVlozila ? a.castka / (fin.celkem + rozdeleni.firmaVlozila) : 0;
                  return (
                    <li key={a.id} className="flex cursor-pointer items-center gap-2 px-4 py-2.5 hover:bg-muted/50" onClick={() => setAlok({ upravit: a })}>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="truncate font-medium">{inv ? <Link to={`/investori/${inv.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">{jmenoInvestora(inv)}</Link> : "?"}</span>
                          <span className="num shrink-0 whitespace-nowrap font-medium">{kc(a.castka)}</span>
                        </div>
                        <div className="mt-0.5 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                          <span className="whitespace-nowrap">{a.ucel === "reko" ? "rekonstrukce" : "koupě"} · <span className="num">{pct(podil)}</span></span>
                          <span className={cn("num shrink-0 whitespace-nowrap", z.zisk != null && (z.zisk >= 0 ? "text-good" : "text-bad"))}>
                            {z.zisk == null ? "zisk –" : `${z.odhad ? "zisk odhad " : "zisk "}${kc(Math.round(z.zisk * podil))}`}
                          </span>
                        </div>
                      </div>
                      <span onClick={(e) => e.stopPropagation()}>
                        <RadekAkce co="přiřazení" popis={`${inv ? jmenoInvestora(inv) : "?"} · ${kc(a.castka)} z tohoto bytu. Peníze se mu vrátí mezi volné.`}
                          onUpravit={() => setAlok({ upravit: a })} onSmazat={() => void smazat("alokace", a.id)} />
                      </span>
                    </li>
                  );
                })}
                {rozdeleni.firmaVlozila > 0 && (
                  <li className="flex items-center gap-2 bg-primary/5 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-primary">Firma (vlastní peníze)</span>
                      <span className="num shrink-0 whitespace-nowrap font-medium">{kc(rozdeleni.firmaVlozila)}</span>
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
                      <span className="whitespace-nowrap">nepokryto investory · <span className="num">{pct(rozdeleni.firmaPodil)}</span></span>
                      <span className={cn("num shrink-0 whitespace-nowrap font-semibold", z.zisk != null && (z.zisk >= 0 ? "text-good" : "text-bad"))}>zisk {kc(rozdeleni.firmaZisk)}</span>
                    </div>
                    </div>
                    {/* místo tlačítek, ať částky lícují s řádky nad */}
                    <span className="w-[52px] shrink-0" />
                  </li>
                )}
              </ul>
            )}
            {z.zisk != null && <p className="mt-3 text-xs text-muted-foreground">Zisk {kc(z.zisk)} se dělí podle podílu na penězích v bytě. Investorům se po prodeji připíše do poolu (reinvestice), část firmy je zisk firmy.</p>}
          </Panel>
        ) : (
          <Panel className="lg:col-span-3" title="Úvěrový klient" action={b.faze !== "prodano" && <Button size="sm" variant="outline" onClick={() => setPreprodej(true)}><ArrowRightLeft className="size-4" /> Prodat jinému klientovi</Button>}>
            {klient ? (
              <>
                <Link to={`/klienti/${klient.id}`} className="text-base font-medium hover:underline">{jmenoKlienta(klient)}</Link>
                <div className="mt-1 text-xs text-muted-foreground">{[klient.banka, klient.telefon].filter(Boolean).join(" · ")}</div>
                <div className="mt-3">
                  <Radek label="Zisk z flipu">{kc(kf.zisk)}{kf.odhad && kf.zisk != null ? " (odhad)" : ""}</Radek>
                  <Radek label={kf.rucne ? "Zisk firmy (dohodnuté rozdělení)" : `Zisk firmy – poplatek ${pct(kf.sazba, 0)}${b.kupce_nasla_firma ? " (kupce najdeme my)" : " (kupce si najde sám)"}`}><span className="text-good">{kc(kf.poplatek)}</span></Radek>
                  <Radek label={kf.rucne ? "Vyplatit klientovi" : "Klientovi zůstane"}>{kc(kf.klientovi)}</Radek>
                  {kf.rucne && b.faze === "prodano" && (
                    <label className="mt-1 flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                      <span>{b.vyplaceno_klientovi ? "✓ Klientovi vyplaceno" : "Klientovi zatím nevyplaceno"}</span>
                      <Switch checked={!!b.vyplaceno_klientovi} onCheckedChange={(v) => void upravit("byty", b.id, { vyplaceno_klientovi: v })} />
                    </label>
                  )}
                  <Radek label="Zbývající úvěr klienta">{kc(klientStav(klient, db).zbyva)}</Radek>
                </div>
              </>
            ) : <Prazdne>Klient není vybraný – uprav byt.</Prazdne>}
          </Panel>
        )}

        <Panel className="lg:col-span-2" title="Rekonstrukce" action={<Button size="sm" variant="outline" onClick={() => setNaklad({ datum: dnes() })}><Plus className="size-4" /> Náklad</Button>}>
          {rozpocet > 0 && (
            <div className="mb-3 space-y-1.5">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Utraceno</span><span className="num font-medium">{kc(n.reko)} / {kc(rozpocet)}</span></div>
              <Progress value={n.reko} max={rozpocet} tone={n.reko > rozpocet ? "bad" : n.reko > rozpocet * 0.9 ? "warn" : undefined} />
            </div>
          )}
          {naklady.length === 0 ? <Prazdne>Žádné náklady.</Prazdne> : (
            <ul className="divide-y">
              {naklady.map((x) => (
                <li key={x.id} className="flex items-center gap-2 py-2 text-sm">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setNaklad(x)}>
                    <div className="font-medium">{x.popis}</div>
                    <div className="truncate text-xs text-muted-foreground">{[x.dodavatel, x.datum && datum(x.datum)].filter(Boolean).join(" · ")}</div>
                  </button>
                  <span className="num">{kc(x.castka)}</span>
                  <RadekAkce co="náklad" popis={`${x.popis} · ${kc(x.castka)}.`} onUpravit={() => setNaklad(x)} onSmazat={() => void smazat("naklady", x.id)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title={<span className="flex items-center gap-2"><History className="size-4" /> Historie bytu</span>}>
        {(() => {
          const u = udalostiBytu(db, b);
          if (!u.length) return <Prazdne>Zatím žádné záznamy.</Prazdne>;
          const ikona = { koupe: ShoppingCart, prodej: ArrowRightLeft, reko: Hammer, faze: Activity } as const;
          const barva = { koupe: "#2563eb", prodej: "#16a34a", reko: "#ea580c", faze: "#64748b" } as const;
          return (
            <ol className="relative ml-3 border-l pl-5">
              {u.map((x, i) => {
                const I = ikona[x.typ];
                return (
                  <li key={i} className="relative pb-4 last:pb-0">
                    <span className="absolute -left-[31px] top-0 flex size-6 items-center justify-center rounded-full border-2 border-card" style={{ background: barva[x.typ], color: "#fff" }}><I className="size-3" /></span>
                    <div className="text-xs text-muted-foreground">{datum(x.datum)}</div>
                    <div className={cn("text-sm font-medium", x.bytId !== b.id && x.typ !== "faze" && "")}>{x.text}</div>
                    {x.detail && <div className="text-xs text-muted-foreground">{x.detail}</div>}
                  </li>
                );
              })}
            </ol>
          );
        })()}
      </Panel>

      <Panel title="Údaje">
        <div className="grid gap-x-8 sm:grid-cols-2">
          <Radek label="Adresa">{b.adresa}</Radek>
          <Radek label="Město">{b.mesto}</Radek>
          <Radek label="Datum koupě">{b.datum_koupe ? datum(b.datum_koupe) : null}</Radek>
          <Radek label="Datum prodeje">{b.datum_prodeje ? datum(b.datum_prodeje) : null}</Radek>
          <Radek label="V aktuální fázi od">{b.faze_od ? datum(b.faze_od) : null}</Radek>
          <Radek label="Předpokládaná cena">{kc(b.predpokladana_cena)}</Radek>
          <Radek label="Odhad teď (Valo)">{b.odhad ? kc(b.odhad) : null}</Radek>
          <Radek label="Odhad po rekonstrukci">{b.odhad_po_reko ? kc(b.odhad_po_reko) : null}</Radek>
          <PartnerRadek partnerId={b.partner_id} label="Na firmu partnera" />
          {b.predchozi_id && (() => { const p = db.byty.find((x) => x.id === b.predchozi_id); return p ? <Radek label="Koupeno z bytu"><Link to={`/byty/${p.id}`} className="text-primary hover:underline">{nazevBytu(p)}</Link></Radek> : null; })()}
        </div>
        {b.poznamky && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{b.poznamky}</p>}
      </Panel>

      <FormDialog open={edit} onOpenChange={setEdit} title="Upravit byt" wide fields={bytFields(db)} initial={{ ...b }}
        onSubmit={(v) => {
          const patch = ocistit<Byt>(v);
          if (patch.faze !== b.faze) {
            patch.faze_od = dnes();
            void vlozit("historie", { typ: "faze", data: { byt_id: b.id, z: b.faze, na: patch.faze as string }, vraceno: false });
          }
          if (patch.financovani === "investori") patch.klient_id = null;
          return upravit("byty", b.id, patch);
        }} />
      <FormDialog open={!!naklad} onOpenChange={(o) => !o && setNaklad(null)} title={naklad?.id ? "Upravit náklad" : "Nový náklad na rekonstrukci"} fields={nakladFields} initial={naklad ?? {}}
        onSubmit={async (v) => {
          const row = { popis: v.popis as string, castka: v.castka as number, datum: (v.datum as string) ?? null, dodavatel: (v.dodavatel as string) ?? null };
          if (naklad?.id) return upravit("naklady", naklad.id, row);
          return !!(await vlozit("naklady", { ...row, byt_id: b.id }));
        }} />
      <AlokaceDialog open={!!alok} onOpenChange={(o) => !o && setAlok(null)} bytId={b.id} upravit={alok?.upravit} />

      <Dialog open={navrh} onOpenChange={setNavrh}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Návrh financování</DialogTitle>
            <DialogDescription>Potřeba: koupě {kc(potrebaByt)}{potrebaReko ? `, rekonstrukce ${kc(potrebaReko)}` : ""}. Beru volné peníze – přednost mají ti, komu leží nejdéle, a respektuji, na co investor posílá peníze. Firma až nakonec. Kdo má konec období za méně než {MIN_DNU_DO_KONCE} dní, do nového bytu nejde.</DialogDescription>
          </DialogHeader>
          {potrebaByt + potrebaReko === 0 ? <Prazdne>Byt je plně pokrytý (nebo chybí kupní cena / rozpočet reko).</Prazdne> : navrhVysledek.radky.length === 0 ? <Prazdne>Nikdo nemá volné peníze.</Prazdne> : (
            <ul className="divide-y text-sm">
              {navrhVysledek.radky.map((r, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span><span className="font-medium">{jmenoInvestora(r.investor)}</span> <span className="text-xs text-muted-foreground">· {r.ucel === "reko" ? "rekonstrukce" : "koupě"} · {UCEL_NAZEV[r.investor.ucel].toLowerCase()}</span></span>
                  <span className="num font-medium">{kc(r.castka)}</span>
                </li>
              ))}
            </ul>
          )}
          {(navrhVysledek.chybiByt > 0 || navrhVysledek.chybiReko > 0) && potrebaByt + potrebaReko > 0 && (
            <p className="text-sm text-warn">Ani tak nestačí: chybí {kc(navrhVysledek.chybiByt + navrhVysledek.chybiReko)}. Zvaž nového investora nebo úvěrového klienta.</p>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            <ZeptejSeClauda bytId={b.id} label="Zeptat se Clauda" vychoziOtazka={`Kdo by měl financovat byt ${nazevBytu(b)}? Potřebuji ${kc(potrebaByt)} na koupi${potrebaReko ? ` a ${kc(potrebaReko)} na rekonstrukci` : ""}. Porovnej s návrhem aplikace a doporuč konkrétní rozdělení.`} />
            <Button variant="outline" onClick={() => setNavrh(false)}>Zavřít</Button>
            <Button disabled={!navrhVysledek.radky.length} onClick={pouzitNavrh}>Přiřadit podle návrhu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProdejDialog byt={b} open={preprodej} onOpenChange={setPreprodej} onHotovo={(id) => id && nav(`/byty/${id}`)} />

      <Potvrdit open={del} onOpenChange={setDel} title="Smazat byt?" text="Smažou se i náklady a přiřazení investorů k tomuto bytu. Nejde vrátit."
        onConfirm={async () => { if (await smazat("byty", b.id)) nav("/byty"); }} />
    </div>
  );
}
