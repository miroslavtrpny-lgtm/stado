// Nový byt – přehledně: co to je, KDO ho kupuje (firma / úvěrový klient), za kolik, odhad a KOMU ho pak prodáme.
import { useEffect, useMemo, useState } from "react";
import { Building2, Check, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { CIL_MARZE, dnes, jmenoKlienta, klientStav, planNovehoBytu } from "@/lib/calc";
import { kc, parseCastka, pct } from "@/lib/format";
import type { Byt, BytFaze } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const NEVIM = "__nevim__";
const FAZE: { id: BytFaze; nazev: string }[] = [
  { id: "hledani", nazev: "Hledáme" },
  { id: "rezervace", nazev: "Rezervováno" },
  { id: "koupeno", nazev: "Koupeno" },
  { id: "rekonstrukce", nazev: "Rekonstrukce" },
];

export interface NovyBytPreset {
  kupni?: number;
  prodatZa?: number;
  kupuje?: "firma" | string; // id klienta
  kupec?: string; // id klienta, komu ho firma prodá
  faze?: BytFaze;
  marze?: number;
}

function Castka({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  const n = parseCastka(value);
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input autoComplete="off" className="num" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      {value.trim() && <p className={cn("num text-[11px]", n == null ? "font-medium text-bad" : "text-muted-foreground")}>{n == null ? "Nerozumím číslu" : `= ${kc(n)}`}</p>}
    </div>
  );
}

export function NovyBytDialog({ open, onOpenChange, preset = {}, onHotovo }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  preset?: NovyBytPreset;
  onHotovo?: (id: string) => void;
}) {
  const { db, vlozit } = useStore();
  const [nazev, setNazev] = useState("");
  const [mesto, setMesto] = useState("");
  const [dispozice, setDispozice] = useState("");
  const [kupuje, setKupuje] = useState<string>("firma");
  const [kupni, setKupni] = useState("");
  const [poplatky, setPoplatky] = useState("");
  const [odhad, setOdhad] = useState("");
  const [odhadReko, setOdhadReko] = useState("");
  const [faze, setFaze] = useState<BytFaze>("rezervace");
  const [kupec, setKupec] = useState<string>(NEVIM);
  const [prodatZa, setProdatZa] = useState("");
  const [ukladam, setUkladam] = useState(false);

  const kupniN = parseCastka(kupni) ?? 0;
  const plan = useMemo(() => (kupniN > 0 ? planNovehoBytu(db, kupniN, preset.marze ?? CIL_MARZE.stred) : null), [db, kupniN, preset.marze]);

  useEffect(() => {
    if (!open) return;
    setNazev(""); setMesto(""); setDispozice(""); setPoplatky(""); setOdhad(""); setOdhadReko("");
    setKupuje(preset.kupuje ?? "firma");
    setKupni(preset.kupni ? String(preset.kupni) : "");
    setFaze(preset.faze ?? "rezervace");
    setKupec(preset.kupec ?? NEVIM);
    setProdatZa(preset.prodatZa ? String(preset.prodatZa) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // návrh ceny pro dalšího klienta, když ji uživatel nevyplnil
  useEffect(() => {
    if (open && plan && !preset.prodatZa && kupuje === "firma") setProdatZa(String(plan.cena));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan?.cena]);

  const klienti = db.klienti.filter((k) => k.faze !== "hotovo").map((k) => ({ k, s: klientStav(k, db) }));
  const kupujiciKlient = kupuje !== "firma" ? klienti.find((x) => x.k.id === kupuje) : null;
  const prodatN = parseCastka(prodatZa) ?? 0;
  const marze = kupniN > 0 && prodatN > 0 ? prodatN - kupniN - (parseCastka(poplatky) ?? 0) : null;
  const poradi = plan ? new Map(plan.kandidati.map((x, i) => [x.klient.id, i])) : new Map<string, number>();
  const kandidatiSerazeni = [...klienti].filter((x) => x.k.id !== kupuje).sort((a, b) => (poradi.get(a.k.id) ?? 99) - (poradi.get(b.k.id) ?? 99));

  const ulozit = async () => {
    setUkladam(true);
    const kupecK = kupec !== NEVIM ? db.klienti.find((k) => k.id === kupec) : null;
    const row: Partial<Byt> = {
      nazev: nazev.trim() || null, mesto: mesto.trim() || null, dispozice: dispozice.trim() || null,
      faze, faze_od: dnes(), datum_koupe: ["koupeno", "rekonstrukce"].includes(faze) ? dnes() : null,
      financovani: kupuje === "firma" ? "investori" : "klient",
      klient_id: kupuje === "firma" ? null : kupuje,
      kupce_nasla_firma: false,
      kupni_cena: kupniN || null, ostatni_naklady: parseCastka(poplatky),
      odhad: parseCastka(odhad), odhad_po_reko: parseCastka(odhadReko),
      predpokladana_cena: kupuje === "firma" ? prodatN || null : null,
      stitky: kupuje === "firma" && kupecK ? [`kupec: ${kupecK.prijmeni}`] : [],
    };
    const r = await vlozit("byty", row);
    if (r) {
      await vlozit("historie", { typ: "novy", vraceno: false, data: { byt_id: r.id, popis: `${row.nazev ?? row.mesto ?? "Nový byt"} za ${kc(kupniN)} (${kupujiciKlient ? jmenoKlienta(kupujiciKlient.k) : "firma"})` } });
      toast.success("Byt založen");
      onOpenChange(false);
      onHotovo?.(r.id);
    }
    setUkladam(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nový byt</DialogTitle>
          <DialogDescription>Kdo ho kupuje, za kolik a komu ho pak prodáme.</DialogDescription>
        </DialogHeader>

        {/* 1. byt */}
        <section className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">1 · Byt</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="col-span-2 space-y-1 sm:col-span-1"><Label>Název / adresa</Label><Input value={nazev} onChange={(e) => setNazev(e.target.value)} placeholder="Krupka 3" /></div>
            <div className="space-y-1"><Label>Město</Label><Input value={mesto} onChange={(e) => setMesto(e.target.value)} placeholder="Krupka" /></div>
            <div className="space-y-1"><Label>Dispozice</Label><Input value={dispozice} onChange={(e) => setDispozice(e.target.value)} placeholder="2+1" /></div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FAZE.map((f) => (
              <button key={f.id} type="button" onClick={() => setFaze(f.id)} className={cn("rounded-full border px-3 py-1 text-xs font-medium", faze === f.id ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>{f.nazev}</button>
            ))}
          </div>
        </section>

        {/* 2. kdo kupuje */}
        <section className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">2 · Kdo byt kupuje</div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setKupuje("firma")} className={cn("flex items-center gap-2 rounded-xl border-2 p-3 text-left", kupuje === "firma" ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}>
              <Building2 className="size-5 shrink-0 text-primary" />
              <span><span className="block text-sm font-bold">Firma</span><span className="block text-[11px] text-muted-foreground">z peněz firmy / investorů</span></span>
            </button>
            <button type="button" onClick={() => setKupuje(kupuje === "firma" ? (klienti[0]?.k.id ?? "firma") : kupuje)} className={cn("flex items-center gap-2 rounded-xl border-2 p-3 text-left", kupuje !== "firma" ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}>
              <UserRound className="size-5 shrink-0 text-primary" />
              <span><span className="block text-sm font-bold">Úvěrový klient</span><span className="block text-[11px] text-muted-foreground">kupuje na svou hypotéku</span></span>
            </button>
          </div>
          {kupuje !== "firma" && (
            <Select value={kupuje} onValueChange={setKupuje}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {klienti.map(({ k, s }) => <SelectItem key={k.id} value={k.id}>{jmenoKlienta(k)} – volný úvěr {kc(s.zbyva)}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Castka label="Kupní cena" value={kupni} onChange={setKupni} placeholder="800000 nebo 800 tis" />
            <Castka label="Poplatky (nepovinné)" value={poplatky} onChange={setPoplatky} placeholder="daň, provize…" />
          </div>
          {kupujiciKlient && kupniN > kupujiciKlient.s.zbyva && <p className="text-xs font-semibold text-bad">{jmenoKlienta(kupujiciKlient.k)} má volný úvěr jen {kc(kupujiciKlient.s.zbyva)}.</p>}
          <div className="grid grid-cols-2 gap-2">
            <Castka label="Odhad teď (Valo)" value={odhad} onChange={setOdhad} placeholder="nepovinné" />
            <Castka label="Odhad po reko" value={odhadReko} onChange={setOdhadReko} placeholder="nepovinné" />
          </div>
        </section>

        {/* 3. komu dál */}
        {kupuje === "firma" && (
          <section className="space-y-2 rounded-xl border bg-muted/30 p-3">
            <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">3 · Komu ho firma prodá</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Klient</Label>
                <Select value={kupec} onValueChange={setKupec}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NEVIM}>Zatím nevím</SelectItem>
                    {kandidatiSerazeni.map(({ k, s }) => (
                      <SelectItem key={k.id} value={k.id}>{poradi.get(k.id) === 0 ? "★ " : ""}{jmenoKlienta(k)} – {kc(s.zbyva)}{prodatN && s.zbyva < prodatN ? " ✗" : ""}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Castka label="Za kolik" value={prodatZa} onChange={setProdatZa} placeholder="např. 1,1 mil" />
            </div>
            {marze != null && (
              <div className="flex items-baseline justify-between rounded-lg bg-good/10 px-3 py-2 text-sm">
                <span className="font-medium">Marže firmy</span>
                <span className="num font-bold text-good">{kc(marze)} <span className="text-xs font-medium">({pct(kupniN ? marze / kupniN : null, 0)})</span></span>
              </div>
            )}
            {plan?.kandidati[0] && <p className="text-[11px] text-muted-foreground">★ = doporučený: má dost schváleného úvěru, ještě nemá byt a úvěr mu stačí nejtěsněji.</p>}
          </section>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
          <Button onClick={ulozit} disabled={ukladam || (!nazev.trim() && !mesto.trim())}><Check className="size-4" /> {ukladam ? "Ukládám…" : "Založit byt"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
