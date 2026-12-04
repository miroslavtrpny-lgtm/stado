// Přehled člena (investor / klient / partner): jen fakta – žádné odhady, poznámky ani cizí peníze.
import { Banknote, Building2, CalendarClock, Coins, HandCoins, Landmark, Percent, Users, Wallet } from "lucide-react";
import { FazeBadge, Panel, Prazdne, Radek, Stat } from "@/components/common";
import { investorStav, klientStav, jmenoInvestora, jmenoKlienta, nazevBytu } from "@/lib/calc";
import { datum, kc, pct } from "@/lib/format";
import { portalNaDb, type PortalData } from "@/lib/portal";
import { BYT_FAZE, UVER_STAV, type Pohyb } from "@/lib/types";
import { jmenoPartnera } from "@/lib/partneri";
import { cn } from "@/lib/utils";

const POHYB_NAZEV: Record<Pohyb["typ"], string> = { vklad: "Vklad", vyber: "Výběr kapitálu", vyplata: "Výplata zisku" };
const faze = (id: string) => BYT_FAZE.find((f) => f.id === id) ?? BYT_FAZE[0];

export function jmenoClena(data: PortalData): string {
  if (data.investor) return jmenoInvestora(data.investor);
  if (data.klient) return jmenoKlienta(data.klient);
  if (data.partner) return jmenoPartnera(data.partner);
  return "";
}

function InvestorCast({ data }: { data: PortalData }) {
  const db = portalNaDb(data);
  const inv = data.investor!;
  const s = investorStav(inv, db);
  const pohyby = [...data.pohyby].sort((a, b) => b.datum.localeCompare(a.datum));
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Moje investice</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="col-span-2 grid lg:col-span-1"><Stat label="Můj kapitál" value={kc(s.kapital)} icon={Wallet} zvyraznit /></div>
        <Stat label="Volné (čeká na byt)" value={kc(s.volne)} icon={Coins} />
        <Stat label="Vydělaný zisk" value={kc(s.realizovanyZisk)} sub="z prodaných bytů" icon={Banknote} tone={s.realizovanyZisk > 0 ? "good" : undefined} />
        <div className="col-span-2 grid lg:col-span-1"><Stat label="Výnos ročně" value={pct(s.vynosPa)} sub={s.vynosPa == null ? "ukáže se po prvních prodejích" : undefined} icon={Percent} /></div>
      </div>
      {s.konec && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarClock className="size-4" /> Období končí {datum(s.konec)}{s.dnyDoKonce != null && s.dnyDoKonce > 0 ? ` (za ${s.dnyDoKonce} dní)` : ""}
        </p>
      )}
      <Panel title="Byty s mými penězi">
        {s.byty.length === 0 ? <Prazdne>Tvoje peníze zatím nejsou v žádném bytě.</Prazdne> : (
          <ul className="divide-y">
            {s.byty.map((r) => (
              <li key={r.byt.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{nazevBytu(r.byt)}</div>
                  <div className="mt-0.5"><FazeBadge {...faze(r.byt.faze)} /></div>
                </div>
                <div className="num text-right text-xs">
                  <div className="font-semibold">{kc(r.castka)}</div>
                  <div className="text-muted-foreground">podíl {pct(r.podil, 0)}</div>
                  {!r.aktivni && r.zisk != null && <div className="font-semibold text-good">zisk {kc(r.zisk, { znamenko: true })}</div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Pohyby peněz">
        {pohyby.length === 0 ? <Prazdne>Zatím žádný vklad.</Prazdne> : (
          <ul className="divide-y">
            {pohyby.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div><div className="font-medium">{POHYB_NAZEV[p.typ]}</div><div className="text-xs text-muted-foreground">{datum(p.datum)}</div></div>
                <span className={cn("num font-medium", p.typ === "vklad" && "text-good")}>{p.typ === "vklad" ? "+" : "−"}{kc(p.castka)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </section>
  );
}

function KlientCast({ data }: { data: PortalData }) {
  const db = portalNaDb(data);
  const s = klientStav(data.klient!, db);
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Můj úvěr a byty</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Schválený úvěr" value={kc(s.vyse)} icon={Landmark} zvyraznit />
        <Stat label="Volný úvěr" value={kc(s.zbyva)} sub={`využito ${kc(s.vyuzito)}`} icon={Wallet} />
        <Stat label="Byty" value={String(s.byty.length)} sub={`${s.aktivni.length} rozpracované`} icon={Coins} />
      </div>
      <Panel title="Úvěry">
        {s.uvery.length === 0 ? <Prazdne>Zatím žádný úvěr.</Prazdne> : (
          <ul className="divide-y">
            {s.uvery.map((u) => {
              const st = UVER_STAV.find((x) => x.id === u.stav)!;
              return (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <div><div className="font-medium">{u.banka ?? "Úvěr"}</div><div className="text-xs text-muted-foreground">{u.datum ? datum(u.datum) : ""}</div></div>
                  <div className="text-right"><div className="num font-semibold">{kc(u.castka)}</div><FazeBadge {...st} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <Panel title="Moje byty">
        {data.byty.filter((b) => b.financovani === "klient").length === 0 ? <Prazdne>Zatím žádný byt.</Prazdne> : (
          <ul className="divide-y">
            {data.byty.filter((b) => b.financovani === "klient").map((b) => (
              <li key={b.id} className="space-y-1 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{nazevBytu(b)}</div>
                    <div className="mt-0.5"><FazeBadge {...faze(b.faze)} /></div>
                  </div>
                  <div className="num text-right text-xs">
                    <div>kupní {kc(b.kupni_cena)}</div>
                    {b.prodejni_cena != null && <div>prodejní {kc(b.prodejni_cena)}</div>}
                  </div>
                </div>
                {b.vyplata_klientovi != null && (
                  <Radek label={b.vyplaceno_klientovi ? "Vyplaceno" : "K vyplacení"}>
                    <span className={b.vyplaceno_klientovi ? "text-good" : "text-warn"}>{kc(b.vyplata_klientovi)}</span>
                  </Radek>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </section>
  );
}

function PartnerCast({ data }: { data: PortalData }) {
  const celkem = data.odmeny.reduce((a, o) => a + o.castka, 0);
  const vyplaceno = data.odmeny.filter((o) => o.vyplaceno).reduce((a, o) => a + o.castka, 0);
  const odmeny = [...data.odmeny].sort((a, b) => Number(a.vyplaceno) - Number(b.vyplaceno) || (b.datum ?? "").localeCompare(a.datum ?? ""));
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Moje odměny</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Odměny celkem" value={kc(celkem)} icon={HandCoins} zvyraznit />
        <Stat label="Vyplaceno" value={kc(vyplaceno)} icon={Banknote} tone={vyplaceno > 0 ? "good" : undefined} />
        <Stat label="K vyplacení" value={kc(celkem - vyplaceno)} icon={Wallet} tone={celkem - vyplaceno > 0 ? "warn" : undefined} />
      </div>
      <Panel title="Odměny za obchody">
        {odmeny.length === 0 ? <Prazdne>Zatím žádná odměna.</Prazdne> : (
          <ul className="divide-y">
            {odmeny.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <div className="font-medium">{o.popis}</div>
                  <div className="text-xs text-muted-foreground">{[o.datum && datum(o.datum), o.procento != null && o.zaklad != null ? `${o.procento.toLocaleString("cs-CZ")} % z ${kc(o.zaklad)}` : null].filter(Boolean).join(" · ")}</div>
                </div>
                <div className="num text-right">
                  <div className="font-semibold">{kc(o.castka)}</div>
                  <div className={cn("text-[11px] font-semibold", o.vyplaceno ? "text-good" : "text-warn")}>{o.vyplaceno ? `vyplaceno${o.datum_vyplaty ? ` ${datum(o.datum_vyplaty)}` : ""}` : "k vyplacení"}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <Panel title={<span className="flex items-center gap-2"><Building2 className="size-4" /> Byty na mou firmu</span>}>
          {data.partner_byty.length === 0 ? <Prazdne>Žádný byt.</Prazdne> : (
            <ul className="divide-y">
              {data.partner_byty.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0 truncate text-sm font-medium">{nazevBytu(b)}</span>
                  <FazeBadge {...faze(b.faze)} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title={<span className="flex items-center gap-2"><Users className="size-4" /> Lidé, které jsem přivedl</span>}>
          {data.privedeni.length === 0 ? <Prazdne>Zatím nikdo.</Prazdne> : (
            <ul className="divide-y">
              {data.privedeni.map((l, i) => (
                <li key={i} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="font-medium">{l.jmeno}</span>
                  <span className="text-xs text-muted-foreground">{l.typ === "investor" ? "Investor" : "Klient"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </section>
  );
}

export function MujPrehled({ data }: { data: PortalData; jenCteni?: boolean }) {
  if (!data.investor && !data.klient && !data.partner) return <Prazdne>K účtu zatím není nic připojené.</Prazdne>;
  return (
    <div className="space-y-8">
      {data.partner && <PartnerCast data={data} />}
      {data.investor && <InvestorCast data={data} />}
      {data.klient && <KlientCast data={data} />}
    </div>
  );
}
