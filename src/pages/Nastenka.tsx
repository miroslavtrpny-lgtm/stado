import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { aktualniByty, retezBytu, bytFinancovani, bytNaklady, bytZisk, dnes, investorStav, jmenoInvestora, jmenoKlienta, klientStav, nazevBytu } from "@/lib/calc";
import { BYT_FAZE, INVESTOR_FAZE, KLIENT_FAZE, UCEL_NAZEV, type Byt, type Investor, type Klient } from "@/lib/types";
import { kcKratce } from "@/lib/format";
import { Kanban } from "@/components/Kanban";
import { PageHeader, Stitky } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormDialog } from "@/components/FormDialog";
import { bytFields, novyByt, ocistit, vsechnyStitky } from "@/components/forms";

type Pohled = "byty" | "investori" | "klienti";

export default function Nastenka() {
  const { db, upravit, vlozit } = useStore();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const pohled = (sp.get("p") as Pohled) || "byty";
  const [hledat, setHledat] = useState("");
  const [stitek, setStitek] = useState("vse");
  const [mesto, setMesto] = useState("vse");
  const [fin, setFin] = useState("vse");
  const [novy, setNovy] = useState(false);

  const q = hledat.trim().toLowerCase();
  const sedi = (texty: (string | null | undefined)[]) => !q || texty.some((t) => t?.toLowerCase().includes(q));

  const byty = useMemo(() => aktualniByty(db).filter((b) =>
    sedi([nazevBytu(b), b.mesto, b.dispozice, b.poznamky]) &&
    (stitek === "vse" || b.stitky.includes(stitek)) &&
    (mesto === "vse" || b.mesto === mesto) &&
    (fin === "vse" || b.financovani === fin)), [db.byty, q, stitek, mesto, fin]); // eslint-disable-line react-hooks/exhaustive-deps

  const investori = db.investori.filter((i) => sedi([jmenoInvestora(i), i.mesto, i.poznamky]) && (stitek === "vse" || i.stitky.includes(stitek)));
  const klienti = db.klienti.filter((k) => sedi([jmenoKlienta(k), k.mesto, k.banka]) && (stitek === "vse" || k.stitky.includes(stitek)));
  const mesta = [...new Set(db.byty.map((b) => b.mesto).filter(Boolean) as string[])].sort();
  const stitky = vsechnyStitky(pohled === "byty" ? db.byty : pohled === "investori" ? db.investori : db.klienti);

  const posunBytu = (b: Byt, faze: string) => {
    const patch: Partial<Byt> = { faze: faze as Byt["faze"], faze_od: dnes() };
    if (faze === "koupeno" && !b.datum_koupe) patch.datum_koupe = dnes();
    if (faze === "prodano" && !b.datum_prodeje) patch.datum_prodeje = dnes();
    void upravit("byty", b.id, patch);
    void vlozit("historie", { typ: "faze", data: { byt_id: b.id, z: b.faze, na: faze }, vraceno: false });
    if (faze === "prodano" && b.prodejni_cena == null) toast("Doplň skutečnou prodejní cenu", { description: nazevBytu(b), action: { label: "Otevřít", onClick: () => nav(`/byty/${b.id}`) } });
  };

  return (
    <div>
      <PageHeader title="Nástěnka" sub="Přetáhni kartu do jiného sloupce. Na mobilu podrž prst a táhni.">
        {pohled === "byty" && <Button onClick={() => setNovy(true)}><Plus className="size-4" /> Nový byt</Button>}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tabs value={pohled} onValueChange={(v) => { setSp({ p: v }); setStitek("vse"); }}>
          <TabsList>
            <TabsTrigger value="byty">Byty</TabsTrigger>
            <TabsTrigger value="investori">Investoři</TabsTrigger>
            <TabsTrigger value="klienti">Úvěroví klienti</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative min-w-40 flex-1 sm:max-w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={hledat} onChange={(e) => setHledat(e.target.value)} placeholder="Hledat…" className="pl-8" />
        </div>
        {stitky.length > 0 && (
          <Select value={stitek} onValueChange={setStitek}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="vse">Všechny štítky</SelectItem>
              {stitky.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        {pohled === "byty" && (
          <>
            <Select value={mesto} onValueChange={setMesto}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="vse">Všechna města</SelectItem>
                {mesta.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={fin} onValueChange={setFin}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="vse">Investoři i klienti</SelectItem>
                <SelectItem value="investori">Jen investoři</SelectItem>
                <SelectItem value="klient">Jen úvěroví klienti</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}
      </div>

      {pohled === "byty" && (
        <Kanban<Byt>
          sloupce={BYT_FAZE}
          items={byty}
          onMove={posunBytu}
          onOpen={(b) => nav(`/byty/${b.id}`)}
          souhrn={(v) => `Náklady celkem ${kcKratce(v.reduce((s, b) => s + bytNaklady(b, db).celkem, 0))}`}
          karta={(b) => <BytKarta b={b} />}
        />
      )}
      {pohled === "investori" && (
        <Kanban<Investor>
          sloupce={INVESTOR_FAZE}
          items={investori}
          onMove={(i, f) => void upravit("investori", i.id, { faze: f as Investor["faze"] })}
          onOpen={(i) => nav(`/investori/${i.id}`)}
          souhrn={(v) => `Volné celkem ${kcKratce(v.reduce((s, i) => s + Math.max(0, investorStav(i, db).volne), 0))}`}
          karta={(i) => <InvestorKarta i={i} />}
        />
      )}
      {pohled === "klienti" && (
        <Kanban<Klient>
          sloupce={KLIENT_FAZE}
          items={klienti}
          onMove={(k, f) => void upravit("klienti", k.id, { faze: f as Klient["faze"] })}
          onOpen={(k) => nav(`/klienti/${k.id}`)}
          karta={(k) => <KlientKarta k={k} />}
        />
      )}

      <FormDialog open={novy} onOpenChange={setNovy} title="Nový byt" wide fields={bytFields(db)} initial={novyByt()}
        onSubmit={async (v) => { const r = await vlozit("byty", ocistit<Byt>(v)); if (r) nav(`/byty/${r.id}`); return !!r; }} />
    </div>
  );

  function BytKarta({ b }: { b: Byt }) {
    const n = bytNaklady(b, db);
    const f = bytFinancovani(b, db);
    const z = bytZisk(b, db);
    const klient = b.klient_id ? db.klienti.find((k) => k.id === b.klient_id) : null;
    const chybi = b.financovani === "investori" ? n.celkem - f.celkem : 0;
    return (
      <div className="space-y-1.5">
        <div className="font-medium leading-snug">{nazevBytu(b)}</div>
        {(() => {
          const r = retezBytu(db, b);
          if (r.length < 2) return null;
          const jm = (x: Byt) => (x.financovani === "klient" ? db.klienti.find((k) => k.id === x.klient_id)?.prijmeni ?? "?" : "firma");
          return <div className="truncate text-[11px] font-medium text-primary">↻ {r.map(jm).join(" → ")}</div>;
        })()}
        <div className="text-xs text-muted-foreground">{[b.dispozice, b.financovani === "klient" ? `klient: ${klient ? jmenoKlienta(klient) : "?"}` : `${f.poInvestorech.size} investorů`].filter(Boolean).join(" · ")}</div>
        <div className="num flex flex-wrap gap-x-3 text-xs">
          {n.celkem > 0 && <span>Náklady {kcKratce(n.celkem)}</span>}
          {z.zisk != null && <span className={z.zisk >= 0 ? "text-good" : "text-bad"}>{z.odhad ? "≈ " : ""}zisk {kcKratce(z.zisk)}</span>}
        </div>
        {chybi > 1000 && b.faze !== "hledani" && <div className="text-xs font-medium text-warn">Chybí pokrýt {kcKratce(chybi)}</div>}
        <Stitky items={b.stitky} />
      </div>
    );
  }

  function InvestorKarta({ i }: { i: Investor }) {
    const s = investorStav(i, db);
    return (
      <div className="space-y-1.5">
        <div className="font-medium">{jmenoInvestora(i)}</div>
        <div className="num flex flex-wrap gap-x-3 text-xs">
          <span>Kapitál {kcKratce(s.kapital)}</span>
          <span className={s.volne > 0 ? "text-good" : ""}>Volné {kcKratce(s.volne)}</span>
        </div>
        <div className="text-xs text-muted-foreground">{UCEL_NAZEV[i.ucel]}{s.dnyDoKonce != null && !i.je_firma ? ` · konec za ${s.dnyDoKonce} dní` : ""}</div>
        <Stitky items={i.stitky} />
      </div>
    );
  }

  function KlientKarta({ k }: { k: Klient }) {
    const s = klientStav(k, db);
    return (
      <div className="space-y-1.5">
        <div className="font-medium">{jmenoKlienta(k)}</div>
        <div className="num text-xs">Schváleno {kcKratce(s.vyse)} · zbývá <span className={s.zbyva > 0 ? "text-good" : ""}>{kcKratce(s.zbyva)}</span></div>
        {s.ceka > 0 && <div className="num text-xs font-semibold text-warn">Čeká se na {kcKratce(s.ceka)}</div>}
        <div className="text-xs text-muted-foreground">{[...new Set(s.uvery.map((u) => u.banka).filter(Boolean))].concat(k.mesto ? [k.mesto] : []).join(" · ")}</div>
        <Stitky items={k.stitky} />
      </div>
    );
  }
}
