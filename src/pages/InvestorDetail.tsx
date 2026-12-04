import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Banknote, Building2, Coins, FileText, Pencil, Percent, Plus, Trash2, TrendingUp, Wallet } from "lucide-react";
import { useStore } from "@/lib/store";
import { dnes, investorStav, jmenoInvestora, nazevBytu } from "@/lib/calc";
import { BYT_FAZE, INVESTOR_FAZE, UCEL_NAZEV, type Investor, type Pohyb } from "@/lib/types";
import { datum, kc, pct } from "@/lib/format";
import { FazeBadge, PageHeader, Panel, Potvrdit, Prazdne, Progress, Radek, Stat, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/FormDialog";
import { investorFields, ocistit, pohybFields } from "@/components/forms";
import { AlokaceDialog } from "@/components/AlokaceDialog";
import { cn } from "@/lib/utils";
import { UkolyPanel } from "@/components/UkolyPanel";
import { PristupPanel } from "@/components/PristupPanel";
import { PartnerRadek } from "@/components/PartnerRadek";
import { RadekAkce } from "@/components/RadekAkce";

const POHYB_NAZEV: Record<Pohyb["typ"], string> = { vklad: "Vklad", vyber: "Výběr kapitálu", vyplata: "Výplata zisku" };

export default function InvestorDetail() {
  const { id } = useParams();
  const { db, nacita, upravit, vlozit, smazat } = useStore();
  const nav = useNavigate();
  const [edit, setEdit] = useState(false);
  const [pohyb, setPohyb] = useState<Partial<Pohyb> | null>(null);
  const [alok, setAlok] = useState(false);
  const [del, setDel] = useState(false);

  const inv = db.investori.find((i) => i.id === id);
  if (nacita) return null;
  if (!inv) return <Prazdne>Investor nenalezen. <Link to="/investori" className="text-primary underline">Zpět</Link></Prazdne>;
  const s = investorStav(inv, db);
  const faze = INVESTOR_FAZE.find((f) => f.id === inv.faze) ?? INVESTOR_FAZE[0];
  const pohyby = db.pohyby.filter((p) => p.investor_id === inv.id).sort((a, b) => b.datum.localeCompare(a.datum));
  const ubehlo = s.zacatek && s.konec ? (Date.parse(dnes()) - Date.parse(s.zacatek)) / (Date.parse(s.konec) - Date.parse(s.zacatek)) : 0;

  return (
    <div className="space-y-6">
      <Link to="/investori" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Investoři</Link>
      <PageHeader
        title={jmenoInvestora(inv)}
        sub={<span className="flex flex-wrap items-center gap-2"><FazeBadge {...faze} /> {UCEL_NAZEV[inv.ucel]} {inv.cislo_smlouvy && <span>· smlouva {inv.cislo_smlouvy}</span>} <Stitky items={inv.stitky} /></span>}
      >
        <Button variant="outline" asChild><Link to={`/investori/${inv.id}/vypis`}><FileText className="size-4" /> Výpis PDF</Link></Button>
        <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="size-4" /> Upravit</Button>
        <Button variant="ghost" size="icon" onClick={() => setDel(true)} aria-label="Smazat"><Trash2 className="size-4" /></Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Coins} barva="#0f766e" label="Kapitál v poolu" value={kc(s.kapital)} sub={`vklady ${kc(s.vklady)}${s.vybery ? ` − výběry ${kc(s.vybery)}` : ""}${s.vyplaty ? ` − výplaty ${kc(s.vyplaty)}` : ""}`} />
        <Stat icon={Wallet} zvyraznit label="Volné k použití" value={kc(s.volne)} tone={s.volne > 0 ? "good" : s.volne < 0 ? "bad" : undefined} />
        <Stat icon={Building2} barva="#2563eb" label="V bytech / v reko" value={kc(s.alokovano)} sub={`byty ${kc(s.alokovanoByt)} · reko ${kc(s.alokovanoReko)}`} />
        <Stat icon={TrendingUp} zvyraznit label="Zisk (reinvestovaný)" value={kc(s.realizovanyZisk)} tone="good" sub={`+ očekávaný ${kc(s.ocekavanyZisk)} z rozjetých bytů`} />
        <Stat icon={Percent} label="Výnos p.a." value={pct(s.vynosPa)} sub={inv.ocekavany_vynos != null ? `dle smlouvy ${inv.ocekavany_vynos} % p.a.` : undefined}
          tone={s.vynosPa != null && inv.ocekavany_vynos != null ? (s.vynosPa * 100 >= inv.ocekavany_vynos ? "good" : "warn") : undefined} />
        <Stat icon={TrendingUp} barva="#0891b2" label="ROI celkem" value={pct(s.roi)} sub="zisk ÷ vklady" />
        <Stat icon={Banknote} barva="#db2777" label="K výplatě na konci" value={kc(s.nevyplacenyZisk)} sub={s.vyplaty ? `už vyplaceno ${kc(s.vyplaty)}` : "zatím nic nevyplaceno"} />
        <div className="rounded-xl border bg-card p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Investiční období</div>
          <div className="num mt-1 text-sm font-semibold">{datum(s.zacatek)} – {datum(s.konec)}</div>
          <div className="my-2"><Progress value={ubehlo} max={1} tone={s.dnyDoKonce != null && s.dnyDoKonce <= 60 ? "warn" : undefined} /></div>
          <div className={cn("text-xs", s.dnyDoKonce != null && s.dnyDoKonce <= 60 ? "font-medium text-warn" : "text-muted-foreground")}>
            {s.dnyDoKonce == null ? "Doplň datum smlouvy" : s.dnyDoKonce >= 0 ? `zbývá ${s.dnyDoKonce} dní` : `skončilo před ${-s.dnyDoKonce} dny`}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
        <Panel className="lg:col-span-3" title="Byty, kde má peníze" action={<Button size="sm" variant="outline" onClick={() => setAlok(true)}><Plus className="size-4" /> Přiřadit do bytu</Button>}>
          {s.byty.length === 0 ? <Prazdne>Zatím v žádném bytě.</Prazdne> : (
            <ul className="divide-y">
              {[...s.byty].sort((a, b) => Number(b.aktivni) - Number(a.aktivni)).map((x) => {
                const f = BYT_FAZE.find((f) => f.id === x.byt.faze)!;
                return (
                  <li key={x.byt.id} className="py-2.5">
                    <Link to={`/byty/${x.byt.id}`} className="flex flex-wrap items-center justify-between gap-2 hover:opacity-80">
                      <div>
                        <div className="text-sm font-medium">{nazevBytu(x.byt)}</div>
                        <div className="mt-0.5"><FazeBadge {...f} /></div>
                      </div>
                      <div className="num text-right text-sm">
                        <div>{kc(x.castka)} <span className="text-muted-foreground">· podíl {pct(x.podil)}</span></div>
                        <div className={cn("text-xs", x.zisk != null && x.zisk >= 0 ? "text-good" : "text-bad")}>{x.zisk == null ? "zisk zatím neznámý" : `${x.aktivni ? "očekávaný" : "zisk"} ${kc(x.zisk, { znamenko: true })}`}</div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel className="lg:col-span-2" title="Údaje">
          <PartnerRadek partnerId={inv.partner_id} label="Přivedl partner" />
          <Radek label="Telefon">{inv.telefon}</Radek>
          <Radek label="E-mail">{inv.email}</Radek>
          <Radek label="Adresa">{[inv.ulice, [inv.psc, inv.mesto].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null}</Radek>
          {inv.typ === "po" ? (
            <>
              <Radek label="IČO">{inv.ico}</Radek>
              <Radek label="DIČ">{inv.dic}</Radek>
              <Radek label="Jednatel">{`${inv.jmeno} ${inv.prijmeni}`.trim() || null}</Radek>
            </>
          ) : (
            <>
              <Radek label="Rodné číslo">{inv.rodne_cislo}</Radek>
              <Radek label="Datum narození">{inv.datum_narozeni ? datum(inv.datum_narozeni) : null}</Radek>
              <Radek label="Číslo OP">{inv.cislo_op}</Radek>
            </>
          )}
          <Radek label="Číslo účtu">{inv.cislo_uctu}</Radek>
          <Radek label="Smlouva">{inv.cislo_smlouvy ? `${inv.cislo_smlouvy} (${datum(inv.datum_smlouvy)})` : null}</Radek>
          <Radek label="Délka období">{`${inv.delka_mesice} měsíců`}</Radek>
          {inv.poznamky && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{inv.poznamky}</p>}
        </Panel>
      </div>

      <Panel title="Pohyby peněz" action={<Button size="sm" onClick={() => setPohyb({ typ: "vklad", datum: dnes() })}><Plus className="size-4" /> Přidat pohyb</Button>}>
        {pohyby.length === 0 ? <Prazdne>Zatím žádný vklad.</Prazdne> : (
          <ul className="divide-y">
            {pohyby.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <button className="min-w-0 flex-1 text-left" onClick={() => setPohyb(p)}>
                  <div className="font-medium">{POHYB_NAZEV[p.typ]}</div>
                  <div className="truncate text-xs text-muted-foreground">{datum(p.datum)}{p.poznamka ? ` · ${p.poznamka}` : ""}</div>
                </button>
                <span className={cn("num font-medium", p.typ === "vklad" ? "text-good" : "")}>{p.typ === "vklad" ? "+" : "−"}{kc(p.castka)}</span>
                <RadekAkce co="pohyb" popis={`${POHYB_NAZEV[p.typ]} ${kc(p.castka)} z ${datum(p.datum)}. Kapitál investora se přepočítá.`}
                  onUpravit={() => setPohyb(p)} onSmazat={() => void smazat("pohyby", p.id)} />
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {!inv.je_firma && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 [&>*]:min-w-0">
          <UkolyPanel className="lg:col-span-3" osoba={{ typ: "investor", id: inv.id }} />
          <PristupPanel className="lg:col-span-2" typ="investor" id={inv.id} jmeno={inv.typ === "po" ? (inv.nazev_firmy ?? "") : inv.jmeno} prijmeni={inv.typ === "po" ? "" : inv.prijmeni} />
        </div>
      )}

      <FormDialog open={edit} onOpenChange={setEdit} title="Upravit investora" wide fields={investorFields(db)} initial={{ ...inv }}
        onSubmit={(v) => upravit("investori", inv.id, ocistit<Investor>(v))} />
      <FormDialog open={!!pohyb} onOpenChange={(o) => !o && setPohyb(null)} title={pohyb?.id ? "Upravit pohyb" : "Nový pohyb"} fields={pohybFields} initial={pohyb ?? {}}
        onSubmit={async (v) => {
          const row = { typ: v.typ as Pohyb["typ"], datum: (v.datum as string) ?? dnes(), castka: v.castka as number, poznamka: (v.poznamka as string) ?? null };
          if (pohyb?.id) return upravit("pohyby", pohyb.id, row);
          return !!(await vlozit("pohyby", { ...row, investor_id: inv.id }));
        }} />
      <AlokaceDialog open={alok} onOpenChange={setAlok} investorId={inv.id} />
      <Potvrdit open={del} onOpenChange={setDel} title="Smazat investora?" text="Smažou se i všechny jeho pohyby a přiřazení v bytech. Nejde vrátit."
        onConfirm={async () => { if (await smazat("investori", inv.id)) nav("/investori"); }} />
    </div>
  );
}
