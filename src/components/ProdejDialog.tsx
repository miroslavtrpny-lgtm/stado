// Prodej bytu: komu, za kolik a kolik ze zisku jde prodávajícímu klientovi vs. firmě.
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { bytRozdeleni, odhadBytu, dnes, jmenoInvestora, jmenoKlienta, klientStav, nakupniZaklad, navrhProdeje, nazevBytu } from "@/lib/calc";
import type { Byt } from "@/lib/types";
import { kc, parseCastka, pct } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const MIMO = "__mimo__";
const num = (s: string) => parseCastka(s) ?? 0;
// do pole vkládáme čisté číslo bez mezer – při psaní se nic nepřeformátovává (kurzor neskáče)
const fmt = (n: number) => (n ? String(Math.round(n)) : "");

export function ProdejDialog({ byt, open, onOpenChange, kupujiciId, onHotovo }: {
  byt: Byt | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  kupujiciId?: string;
  onHotovo?: (novyBytId: string | null) => void;
}) {
  const { db, upravit, vlozit } = useStore();
  const navrh = useMemo(() => (byt ? navrhProdeje(db, byt) : null), [db, byt]);
  const [kupujici, setKupujici] = useState<string>("");
  const [cena, setCena] = useState("");
  const [datum, setDatum] = useState(dnes());
  const [odhad, setOdhad] = useState("");
  const [odhadReko, setOdhadReko] = useState("");
  const [klientovi, setKlientovi] = useState("");
  const [ukladam, setUkladam] = useState(false);

  const prodavajici = byt?.financovani === "klient" && byt.klient_id ? db.klienti.find((k) => k.id === byt.klient_id) ?? null : null;

  useEffect(() => {
    if (!open || !byt || !navrh) return;
    const k = kupujiciId ?? navrh.kandidati[0]?.klient.id ?? MIMO;
    setKupujici(k);
    setCena(fmt(navrh.cena));
    setDatum(dnes());
    setOdhad(fmt(byt.odhad ?? 0));
    setOdhadReko(fmt(byt.odhad_po_reko ?? 0));
    setKlientovi(prodavajici ? fmt(Math.round(Math.max(0, navrh.zisk) / 2 / 1_000) * 1_000) : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, byt?.id]);

  if (!byt || !navrh) return null;
  const zaklad = nakupniZaklad(byt, db);
  const c = num(cena);
  const zisk = c - zaklad;
  const kl = prodavajici ? Math.min(Math.max(0, num(klientovi)), Math.max(0, zisk)) : 0;
  const firme = zisk - kl;
  const kupec = kupujici && kupujici !== MIMO ? db.klienti.find((k) => k.id === kupujici) ?? null : null;
  const kupecStav = kupec ? klientStav(kupec, db) : null;
  const nestaci = kupecStav ? kupecStav.zbyva < c : false;
  const o = odhadBytu({ ...byt, odhad: num(odhad) || null, odhad_po_reko: num(odhadReko) || null }, db);
  const nadOdhad = o.platny != null && c > o.platny;
  const nastavPodil = (podilFirmy: number) => setKlientovi(fmt(Math.round((Math.max(0, zisk) * (1 - podilFirmy)) / 1000) * 1000));

  const prodat = async () => {
    if (c <= 0) return;
    setUkladam(true);
    // stav před prodejem – pro „Krok zpět“
    const pred: Partial<Byt> = {
      faze: byt.faze, faze_od: byt.faze_od, prodejni_cena: byt.prodejni_cena ?? null, datum_prodeje: byt.datum_prodeje ?? null,
      odhad: byt.odhad ?? null, odhad_po_reko: byt.odhad_po_reko ?? null, stitky: byt.stitky ?? [],
      vyplata_klientovi: byt.vyplata_klientovi ?? null, vyplaceno_klientovi: byt.vyplaceno_klientovi ?? false,
    };
    const kupecFazePred = kupec?.faze ?? null;
    const stitky = (byt.stitky ?? []).filter((t) => !t.toLowerCase().startsWith("kupec"));
    const ok = await upravit("byty", byt.id, {
      faze: "prodano", faze_od: datum, prodejni_cena: c, datum_prodeje: datum,
      odhad: num(odhad) || null,
      odhad_po_reko: num(odhadReko) || null,
      stitky: kupec ? [...stitky, `prodáno: ${kupec.prijmeni}`] : stitky,
      ...(prodavajici ? { vyplata_klientovi: kl, vyplaceno_klientovi: false } : {}),
    });
    let novyId: string | null = null;
    if (ok && kupec) {
      const novy = await vlozit("byty", {
        nazev: byt.nazev ? byt.nazev.replace(/–.*$/, `– byt ${kupec.jmeno.charAt(0)}. ${kupec.prijmeni}`) : null,
        adresa: byt.adresa, mesto: byt.mesto, dispozice: byt.dispozice,
        faze: "koupeno", faze_od: datum, financovani: "klient", klient_id: kupec.id, kupce_nasla_firma: false,
        kupni_cena: c, datum_koupe: datum, odhad: num(odhad) || null, odhad_po_reko: num(odhadReko) || null, predchozi_id: byt.id, stitky: [],
        poznamky: `Koupeno od ${prodavajici ? `klienta ${jmenoKlienta(prodavajici)}` : "firmy"} za ${kc(c)}.`,
      });
      novyId = novy?.id ?? null;
      if (kupec.faze !== "flipuje") await upravit("klienti", kupec.id, { faze: "flipuje" });
    }
    if (ok) {
      await vlozit("historie", {
        typ: "prodej",
        vraceno: false,
        data: {
          byt_id: byt.id, novy_byt_id: novyId, kupec_id: kupec?.id ?? null, kupec_faze_pred: kupecFazePred, pred,
          popis: `${nazevBytu(byt)}: ${prodavajici ? jmenoKlienta(prodavajici) : "firma"} → ${kupec ? jmenoKlienta(kupec) : "trh"} za ${kc(c)}`,
        },
      });
    }
    setUkladam(false);
    if (ok) {
      toast.success("Prodáno", { description: `Firmě ${kc(firme)}${prodavajici ? `, klientovi ${kc(kl)}` : ""}.` });
      onOpenChange(false);
      onHotovo?.(novyId);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Prodat: {nazevBytu(byt)}</DialogTitle>
          <DialogDescription>
            Prodává {prodavajici ? `klient ${jmenoKlienta(prodavajici)}` : "firma"} · základ (kupní + náklady) {kc(zaklad)}.
            Doporučeno +30–40 %: {kc(navrh.rozmezi[0])} – {kc(navrh.rozmezi[1])}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Kupující</Label>
            <Select value={kupujici} onValueChange={setKupujici}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Vyber…" /></SelectTrigger>
              <SelectContent>
                {db.klienti.filter((k) => k.id !== byt.klient_id).map((k) => {
                  const z = klientStav(k, db).zbyva;
                  return <SelectItem key={k.id} value={k.id}>{jmenoKlienta(k)} – volný úvěr {kc(z)} {z >= c ? "✓" : "✗"}</SelectItem>;
                })}
                <SelectItem value={MIMO}>Mimo naše klienty (prodej na trhu)</SelectItem>
              </SelectContent>
            </Select>
            {kupecStav && (
              <p className={cn("text-xs", nestaci ? "font-semibold text-bad" : "text-muted-foreground")}>
                {nestaci ? `Úvěr nestačí: volných je jen ${kc(kupecStav.zbyva)}.` : `Po nákupu zbude z úvěru ${kc(kupecStav.zbyva - c)}.`}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Cena</Label>
            <Input autoComplete="off" placeholder="např. 1500000 nebo 1,5 mil" className="num text-base font-semibold" value={cena} onChange={(e) => setCena(e.target.value)} />
            {cena.trim() && <p className={cn("num text-xs", parseCastka(cena) == null ? "font-medium text-bad" : "text-muted-foreground")}>{parseCastka(cena) == null ? "Nerozumím číslu" : `= ${kc(parseCastka(cena))}`}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Odhad teď (Valo)</Label>
              <Input className="num" placeholder="nepovinné" value={odhad} onChange={(e) => setOdhad(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Odhad po reko</Label>
              <Input className="num" placeholder="nepovinné" value={odhadReko} onChange={(e) => setOdhadReko(e.target.value)} />
            </div>
          </div>
          {o.platny != null && (
            <p className={cn("text-xs", nadOdhad ? "font-semibold text-bad" : "text-muted-foreground")}>
              {nadOdhad
                ? `Cena je nad platným odhadem ${kc(o.platny)}${o.rekoBezi ? " (po reko)" : ""} – hypotéka nemusí projít.`
                : `Platí odhad ${kc(o.platny)}${o.rekoBezi ? " (reko běží)" : " (bez reko)"}. Kupci po nákupu zbude rezerva ${kc(o.platny - c)} na další flip.`}
            </p>
          )}
          <div className="space-y-1.5">
            <Label>Datum prodeje</Label>
            <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
          </div>

          {/* rozdělení zisku */}
          <div className="rounded-xl border bg-muted/40 p-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-semibold">Zisk z prodeje</span>
              <span className={cn("num text-lg font-bold", zisk >= 0 ? "text-good" : "text-bad")}>{kc(zisk)} <span className="text-xs font-medium text-muted-foreground">({pct(zaklad ? zisk / zaklad : null, 0)})</span></span>
            </div>
            {prodavajici ? (
              <>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Klientovi ({prodavajici.prijmeni})</Label>
                    <Input className="num" value={klientovi} onChange={(e) => setKlientovi(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Firmě</Label>
                    <div className="num flex h-9 items-center rounded-md border bg-card px-3 font-bold text-primary">{kc(firme)}</div>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[["50 : 50", 0.5], ["firmě 65 %", 0.65], ["firmě 35 %", 0.35], ["firmě 25 %", 0.25], ["vše firmě", 1]].map(([l, v]) => (
                    <button key={l as string} type="button" onClick={() => nastavPodil(v as number)} className="rounded-md border bg-card px-2 py-1 text-xs hover:border-primary">{l}</button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Klientovi se vyplatí jen jeho část, zbytek zůstává firmě jako kapitál na další byty.</p>
              </>
            ) : (
              (() => {
                const r = bytRozdeleni({ ...byt, faze: "prodano", prodejni_cena: c }, db);
                const firemni = new Set(db.investori.filter((i) => i.je_firma).map((i) => i.id));
                const investori = r.radky.filter((x) => !firemni.has(x.investor_id));
                const firmaCelkem = (r.firmaZisk ?? 0) + r.radky.filter((x) => firemni.has(x.investor_id)).reduce((a, x) => a + (x.zisk ?? 0), 0);
                if (!investori.length) return <p className="mt-1 text-xs text-muted-foreground">Prodává firma → celý zisk je <b className="text-primary">marže firmy</b>.</p>;
                return (
                  <div className="mt-2 space-y-1 text-xs">
                    <div className="flex justify-between font-semibold text-primary"><span>Firma</span><span className="num">{kc(firmaCelkem)}</span></div>
                    {investori.map((x) => {
                      const inv = db.investori.find((i) => i.id === x.investor_id);
                      return <div key={x.investor_id} className="flex justify-between text-muted-foreground"><span>{inv ? jmenoInvestora(inv) : "?"} ({pct(x.podil, 0)})</span><span className="num">{kc(x.zisk)}</span></div>;
                    })}
                    <p className="pt-1 text-muted-foreground">Investorům se jejich část připíše do poolu.</p>
                  </div>
                );
              })()
            )}
          </div>

          {kupec && (
            <div className="flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm">
              <span className="font-medium">{prodavajici ? prodavajici.prijmeni : "Firma"}</span>
              <ArrowRight className="size-4" />
              <span className="font-medium">{kupec.prijmeni}</span>
              <span className="ml-auto num font-semibold">{kc(c)}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
          <Button onClick={prodat} disabled={ukladam || c <= 0 || nestaci}><Check className="size-4" /> {ukladam ? "Ukládám…" : "Prodat"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
