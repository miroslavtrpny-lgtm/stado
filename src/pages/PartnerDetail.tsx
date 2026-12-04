// Detail partnera: odměny (dlužíme / vyplaceno), byty koupené na jeho firmu, lidé, které přivedl, úkoly a účet.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Banknote, Building2, Check, HandCoins, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { aktualniByty, dnes, jmenoInvestora, jmenoKlienta, nazevBytu } from "@/lib/calc";
import { castkaOdmeny, jmenoPartnera, partnerStav } from "@/lib/partneri";
import { BYT_FAZE, type Odmena, type Partner } from "@/lib/types";
import { datum, kc } from "@/lib/format";
import { FazeBadge, PageHeader, Panel, Potvrdit, Prazdne, Radek, Stat, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { ocistit, odmenaFields, partnerFields } from "@/components/forms";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { UkolyPanel } from "@/components/UkolyPanel";
import { PristupPanel } from "@/components/PristupPanel";

/** Rozbalovací „+ přidat“ se seznamem k výběru. */
function Pridat({ label, volby, onVyber }: { label: string; volby: { value: string; label: string }[]; onVyber: (v: string) => void }) {
  if (volby.length === 0) return null;
  return (
    <Select value="" onValueChange={onVyber}>
      <SelectTrigger className="h-8 w-auto gap-1.5 text-xs font-semibold"><Plus className="size-3.5" /> {label}</SelectTrigger>
      <SelectContent>{volby.map((v) => <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

export default function PartnerDetail() {
  const { id } = useParams();
  const { db, nacita, upravit, vlozit, smazat } = useStore();
  const nav = useNavigate();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  const [odmena, setOdmena] = useState<Partial<Odmena> | null>(null);
  const [delOdmena, setDelOdmena] = useState<Odmena | null>(null);

  const p = db.partneri.find((x) => x.id === id);
  if (nacita) return null;
  if (!p) return <Prazdne>Partner nenalezen. <Link to="/partneri" className="text-primary underline">Zpět</Link></Prazdne>;
  const s = partnerStav(p, db);

  const zaCo = (o: Odmena): { text: string; odkaz: string } | null => {
    if (o.byt_id) { const b = db.byty.find((x) => x.id === o.byt_id); return b ? { text: nazevBytu(b), odkaz: `/byty/${b.id}` } : null; }
    if (o.investor_id) { const i = db.investori.find((x) => x.id === o.investor_id); return i ? { text: jmenoInvestora(i), odkaz: `/investori/${i.id}` } : null; }
    if (o.klient_id) { const k = db.klienti.find((x) => x.id === o.klient_id); return k ? { text: jmenoKlienta(k), odkaz: `/klienti/${k.id}` } : null; }
    return null;
  };
  const odmenaNaForm = (o: Partial<Odmena>) => ({
    ...o,
    za: o.byt_id ? `byt:${o.byt_id}` : o.investor_id ? `investor:${o.investor_id}` : o.klient_id ? `klient:${o.klient_id}` : "",
    zpusob: o.procento != null ? "procento" : "castka",
  });

  const volneByty = aktualniByty(db).filter((b) => !b.partner_id).map((b) => ({ value: b.id, label: nazevBytu(b) }));
  const volniLide = [
    ...db.investori.filter((i) => !i.je_firma && !i.partner_id).map((i) => ({ value: `investor:${i.id}`, label: `Investor: ${jmenoInvestora(i)}` })),
    ...db.klienti.filter((k) => !k.partner_id).map((k) => ({ value: `klient:${k.id}`, label: `Klient: ${jmenoKlienta(k)}` })),
  ];
  const lide = [
    ...s.investori.map((i) => ({ tabulka: "investori" as const, id: i.id, jmeno: jmenoInvestora(i), typ: "Investor", odkaz: `/investori/${i.id}` })),
    ...s.klienti.map((k) => ({ tabulka: "klienti" as const, id: k.id, jmeno: jmenoKlienta(k), typ: "Klient", odkaz: `/klienti/${k.id}` })),
  ];
  const odmenySerazene = [...s.odmeny].sort((a, b) => Number(a.vyplaceno) - Number(b.vyplaceno) || (b.datum ?? "").localeCompare(a.datum ?? ""));

  return (
    <div className="space-y-6">
      <Link to="/partneri" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Partneři</Link>
      <PageHeader title={jmenoPartnera(p)} sub={<span className="flex flex-wrap items-center gap-2">{p.nazev_firmy && <span>{p.nazev_firmy}{p.ico ? ` · IČO ${p.ico}` : ""}</span>} <Stitky items={p.stitky} /></span>}>
        <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="size-4" /> Upravit</Button>
        <Button variant="ghost" size="icon" onClick={() => setDel(true)} aria-label="Smazat"><Trash2 className="size-4" /></Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={HandCoins} label="Odměny celkem" value={kc(s.celkem)} sub={`${s.odmeny.length}× obchod`} />
        <Stat icon={Banknote} barva="var(--warn)" zvyraznit={s.dluzime > 0} label="Dlužíme" value={kc(s.dluzime)} tone={s.dluzime > 0 ? "warn" : undefined} sub={s.dluzime > 0 ? "zatím nevyplaceno" : "vše vyplaceno"} />
        <Stat icon={Building2} label="Byty na jeho firmu" value={String(s.byty.length)} />
        <Stat icon={Users} label="Přivedl lidí" value={String(lide.length)} />
      </div>

      <Panel title={<span className="flex items-center gap-2"><HandCoins className="size-4" /> Odměny</span>}
        action={<Button size="sm" onClick={() => setOdmena({ datum: dnes(), vyplaceno: false })}><Plus className="size-4" /> Odměna</Button>}>
        {s.odmeny.length === 0 ? <Prazdne>Zatím žádná odměna. Přidej ji ke každému obchodu zvlášť – pevnou částkou nebo procentem.</Prazdne> : (
          <ul className="divide-y">
            {odmenySerazene.map((o) => {
              const za = zaCo(o);
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                  <button className="min-w-0 flex-1 text-left" onClick={() => setOdmena(o)}>
                    <div className="text-sm font-medium">{o.popis}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {[za?.text, o.datum && datum(o.datum), o.procento != null && o.zaklad != null ? `${o.procento.toLocaleString("cs-CZ")} % z ${kc(o.zaklad)}` : null, o.poznamka].filter(Boolean).join(" · ")}
                    </div>
                  </button>
                  <div className="num text-right">
                    <div className="text-sm font-semibold">{kc(o.castka)}</div>
                    <div className={o.vyplaceno ? "text-[11px] font-semibold text-good" : "text-[11px] font-semibold text-warn"}>
                      {o.vyplaceno ? `vyplaceno${o.datum_vyplaty ? ` ${datum(o.datum_vyplaty)}` : ""}` : "dlužíme"}
                    </div>
                  </div>
                  {!o.vyplaceno && (
                    <Button size="sm" variant="outline" onClick={() => void upravit("odmeny", o.id, { vyplaceno: true, datum_vyplaty: dnes() })}><Check className="size-4" /> Vyplaceno</Button>
                  )}
                  <button onClick={() => setDelOdmena(o)} className="p-1 text-muted-foreground hover:text-bad" aria-label="Smazat odměnu"><Trash2 className="size-3.5" /></button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <Panel title={<span className="flex items-center gap-2"><Building2 className="size-4" /> Byty na jeho firmu</span>}
          action={<Pridat label="Přiřadit byt" volby={volneByty} onVyber={(bytId) => void upravit("byty", bytId, { partner_id: p.id })} />}>
          {s.byty.length === 0 ? <Prazdne>Žádný byt není koupený na jeho firmu.</Prazdne> : (
            <ul className="divide-y">
              {s.byty.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 py-2">
                  <Link to={`/byty/${b.id}`} className="min-w-0 hover:opacity-80">
                    <div className="truncate text-sm font-medium">{nazevBytu(b)}</div>
                    <div className="mt-0.5"><FazeBadge {...(BYT_FAZE.find((f) => f.id === b.faze) ?? BYT_FAZE[0])} /></div>
                  </Link>
                  <button onClick={() => void upravit("byty", b.id, { partner_id: null })} className="p-1 text-muted-foreground hover:text-bad" aria-label="Odebrat byt"><X className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={<span className="flex items-center gap-2"><Users className="size-4" /> Lidé, které přivedl</span>}
          action={<Pridat label="Přiřadit člověka" volby={volniLide} onVyber={(v) => { const [typ, x] = v.split(":"); void upravit(typ === "investor" ? "investori" : "klienti", x, { partner_id: p.id }); }} />}>
          {lide.length === 0 ? <Prazdne>Zatím nikoho nepřivedl.</Prazdne> : (
            <ul className="divide-y">
              {lide.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-2 py-2">
                  <Link to={l.odkaz} className="min-w-0 text-sm hover:opacity-80"><span className="font-medium">{l.jmeno}</span> <span className="text-xs text-muted-foreground">· {l.typ}</span></Link>
                  <button onClick={() => void upravit(l.tabulka, l.id, { partner_id: null })} className="p-1 text-muted-foreground hover:text-bad" aria-label="Odebrat"><X className="size-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <UkolyPanel className="lg:col-span-3" osoba={{ typ: "partner", id: p.id }} />
        <div className="space-y-6 lg:col-span-2">
          <PristupPanel typ="partner" id={p.id} jmeno={p.jmeno} prijmeni={p.prijmeni} />
          <Panel title="Údaje">
            <Radek label="Telefon">{p.telefon}</Radek>
            <Radek label="E-mail">{p.email}</Radek>
            <Radek label="Firma">{p.nazev_firmy}</Radek>
            <Radek label="IČO">{p.ico}</Radek>
            {p.poznamky && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{p.poznamky}</p>}
          </Panel>
        </div>
      </div>

      <FormDialog open={edit} onOpenChange={setEdit} title="Upravit partnera" wide fields={partnerFields(db)} initial={{ ...p }}
        onSubmit={(v) => upravit("partneri", p.id, { ...ocistit<Partner>(v), jmeno: (v.jmeno as string) ?? "", prijmeni: (v.prijmeni as string) ?? "" })} />
      <FormDialog open={!!odmena} onOpenChange={(o) => !o && setOdmena(null)} title={odmena?.id ? "Upravit odměnu" : "Nová odměna"}
        fields={odmenaFields(db, p.id)} initial={odmena ? odmenaNaForm(odmena) : {}}
        onSubmit={async (v) => {
          const procento = v.zpusob === "procento";
          const zaklad = procento ? ((v.zaklad as number | null) ?? null) : null;
          const pct = procento ? ((v.procento as number | null) ?? null) : null;
          const [typ, x] = String(v.za ?? "").split(":");
          const row = {
            popis: v.popis as string,
            byt_id: typ === "byt" ? x : null, investor_id: typ === "investor" ? x : null, klient_id: typ === "klient" ? x : null,
            zaklad, procento: pct, castka: castkaOdmeny({ castka: (v.castka as number | null) ?? 0, zaklad, procento: pct }),
            datum: (v.datum as string) || null,
            vyplaceno: !!v.vyplaceno, datum_vyplaty: v.vyplaceno ? ((v.datum_vyplaty as string) || dnes()) : null,
            poznamka: (v.poznamka as string) || null,
          };
          if (odmena?.id) return upravit("odmeny", odmena.id, row);
          return !!(await vlozit("odmeny", { ...row, partner_id: p.id }));
        }} />
      <Potvrdit open={!!delOdmena} onOpenChange={(o) => !o && setDelOdmena(null)} title="Smazat odměnu?" text={delOdmena ? `„${delOdmena.popis}“ – ${kc(delOdmena.castka)}.` : ""}
        onConfirm={() => delOdmena && void smazat("odmeny", delOdmena.id)} />
      <Potvrdit open={del} onOpenChange={setDel} title="Smazat partnera?" text="Smažou se i jeho odměny, úkoly a účet. Byty a přivedení lidé zůstanou, jen bez partnera."
        onConfirm={async () => { if (await smazat("partneri", p.id)) nav("/partneri"); }} />
    </div>
  );
}
