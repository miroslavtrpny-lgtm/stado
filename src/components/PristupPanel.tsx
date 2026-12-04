// Přístup do aplikace pro investora / klienta / partnera: založit účet, změnit heslo, zablokovat, smazat, náhled portálu.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Eye, KeyRound, Link2, Lock, RefreshCw, Trash2, Unlock, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Panel, Potvrdit } from "@/components/common";
import { nacistProfily, spravaUctu } from "@/lib/db";
import { navrhJmena, platneJmeno, vygenerovatHeslo } from "@/lib/ucet";
import type { Profil } from "@/lib/types";

type Typ = "investor" | "klient" | "partner";
const adresaAplikace = () => `${window.location.origin}${window.location.pathname}`;

async function zkopirovat(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Zkopírováno");
  } catch {
    toast.error("Kopírování nejde – označ text a zkopíruj ručně.");
  }
}

/** Jednou ukázané přihlašovací údaje (heslo se nikde neukládá). */
function Udaje({ jmeno, heslo, onZavrit }: { jmeno: string; heslo: string; onZavrit: () => void }) {
  const text = `Adresa: ${adresaAplikace()}\nJméno: ${jmeno}\nHeslo: ${heslo}`;
  return (
    <div className="space-y-2 rounded-xl border-2 border-good/40 bg-good/5 p-3 text-sm">
      <div className="font-semibold text-good">Přihlašovací údaje – heslo se ukáže jen teď</div>
      <pre className="num whitespace-pre-wrap break-all rounded-lg bg-background p-2 text-xs">{text}</pre>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => void zkopirovat(text)}><Copy className="size-4" /> Zkopírovat</Button>
        <Button size="sm" variant="outline" onClick={onZavrit}>Hotovo</Button>
      </div>
    </div>
  );
}

export function PristupPanel({ typ, id, jmeno, prijmeni, className }: { typ: Typ; id: string; jmeno: string; prijmeni: string; className?: string }) {
  const [profily, setProfily] = useState<Profil[] | null>(null);
  const [chyba, setChyba] = useState<string | null>(null);
  const [zakladam, setZakladam] = useState(false);
  const [noveHeslo, setNoveHeslo] = useState(false);
  const [del, setDel] = useState(false);
  const [udaje, setUdaje] = useState<{ jmeno: string; heslo: string } | null>(null);
  const [pracuju, setPracuju] = useState(false);

  const nacist = useCallback(async () => {
    try {
      setProfily(await nacistProfily());
      setChyba(null);
    } catch (e) {
      setChyba((e as Error)?.message ?? "Účty se nepodařilo načíst");
    }
  }, []);
  useEffect(() => void nacist(), [nacist]);

  const klic = typ === "investor" ? "investor_id" : typ === "klient" ? "klient_id" : "partner_id";
  const ucet = profily?.find((p) => p[klic] === id) ?? null;
  // účty bez téhle vazby (stejný člověk může být investor, klient i partner)
  const kPropojeni = profily?.filter((p) => p.role === "clen" && p[klic] == null) ?? [];

  const akce = async (co: Parameters<typeof spravaUctu>[0], data: Record<string, unknown>, hotovo: string) => {
    setPracuju(true);
    const r = await spravaUctu(co, data);
    setPracuju(false);
    if (!r.ok) { toast.error(r.chyba ?? "Nepovedlo se"); return false; }
    toast.success(hotovo);
    await nacist();
    return true;
  };

  return (
    <Panel className={className} title={<span className="flex items-center gap-2"><KeyRound className="size-4" /> Přístup do aplikace</span>}>
      {chyba ? (
        <p className="text-sm text-bad">{chyba} <button className="underline" onClick={() => void nacist()}>Zkusit znovu</button></p>
      ) : profily == null ? (
        <p className="text-sm text-muted-foreground">Načítám…</p>
      ) : ucet ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div>
              <div className="text-muted-foreground">Uživatelské jméno</div>
              <div className="num font-semibold">{ucet.jmeno_uctu}</div>
            </div>
            <span className={ucet.aktivni ? "rounded-full bg-good/15 px-2 py-0.5 text-xs font-bold text-good" : "rounded-full bg-bad/15 px-2 py-0.5 text-xs font-bold text-bad"}>
              {ucet.aktivni ? "Aktivní" : "Zablokovaný"}
            </span>
          </div>
          {udaje && <Udaje {...udaje} onZavrit={() => setUdaje(null)} />}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" asChild><Link to={`/nahled/${typ}/${id}`}><Eye className="size-4" /> Náhled portálu</Link></Button>
            <Button size="sm" variant="outline" onClick={() => setNoveHeslo(true)} disabled={pracuju}><RefreshCw className="size-4" /> Nové heslo</Button>
            <Button size="sm" variant="outline" disabled={pracuju}
              onClick={() => void akce("aktivni", { user_id: ucet.user_id, aktivni: !ucet.aktivni }, ucet.aktivni ? "Účet zablokován" : "Účet odblokován")}>
              {ucet.aktivni ? <><Lock className="size-4" /> Zablokovat</> : <><Unlock className="size-4" /> Odblokovat</>}
            </Button>
            <Button size="sm" variant="outline" className="text-bad" onClick={() => setDel(true)} disabled={pracuju}><Trash2 className="size-4" /> Smazat účet</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">Zatím nemá účet. Po založení se přihlásí jménem a heslem a uvidí jen {typ === "partner" ? "svoje odměny, byty na svou firmu" : "svoje peníze, byty"} a úkoly.</p>
          {udaje && <Udaje {...udaje} onZavrit={() => setUdaje(null)} />}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setZakladam(true)}><UserPlus className="size-4" /> Založit účet</Button>
            <Button size="sm" variant="outline" asChild><Link to={`/nahled/${typ}/${id}`}><Eye className="size-4" /> Náhled portálu</Link></Button>
          </div>
          {kPropojeni.length > 0 && (
            <div className="space-y-1.5 border-t pt-3">
              <div className="text-xs text-muted-foreground">Je to stejný člověk jako u existujícího účtu? Propoj ho – uvidí obojí pod jedním přihlášením.</div>
              <div className="flex flex-wrap gap-1.5">
                {kPropojeni.map((p) => (
                  <Button key={p.user_id} size="sm" variant="outline" disabled={pracuju}
                    onClick={() => void akce("propojit", { user_id: p.user_id, [klic]: id }, `Propojeno s účtem ${p.jmeno_uctu}`)}>
                    <Link2 className="size-4" /> {p.jmeno_uctu}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ZalozitDialog open={zakladam} onOpenChange={setZakladam} navrh={navrhJmena(jmeno, prijmeni)}
        onZalozit={async (j, h) => {
          const ok = await akce("vytvorit", { jmeno: j, heslo: h, [klic]: id }, "Účet založen");
          if (ok) setUdaje({ jmeno: j, heslo: h });
          return ok;
        }} />
      <HesloDialog open={noveHeslo} onOpenChange={setNoveHeslo}
        onUlozit={async (h) => {
          if (!ucet) return false;
          const ok = await akce("zmenit_heslo", { user_id: ucet.user_id, heslo: h }, "Heslo změněno");
          if (ok) setUdaje({ jmeno: ucet.jmeno_uctu, heslo: h });
          return ok;
        }} />
      <Potvrdit open={del} onOpenChange={setDel} title="Smazat účet?" text="Člověk se už nepřihlásí. Jeho data i úkoly v aplikaci zůstanou, účet můžeš kdykoli založit znovu."
        onConfirm={() => ucet && void akce("smazat", { user_id: ucet.user_id }, "Účet smazán")} />
    </Panel>
  );
}

function HesloPole({ heslo, setHeslo }: { heslo: string; setHeslo: (h: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="ucet-heslo">Heslo</Label>
      <div className="flex gap-2">
        <Input id="ucet-heslo" value={heslo} onChange={(e) => setHeslo(e.target.value)} autoComplete="new-password" className="num" />
        <Button type="button" variant="outline" onClick={() => setHeslo(vygenerovatHeslo())}><RefreshCw className="size-4" /> Vygenerovat</Button>
      </div>
      <p className="text-[11px] text-muted-foreground">Aspoň 8 znaků. Ukáže se ti jednou po uložení, pak ho pošli člověku.</p>
    </div>
  );
}

function ZalozitDialog({ open, onOpenChange, navrh, onZalozit }: { open: boolean; onOpenChange: (o: boolean) => void; navrh: string; onZalozit: (jmeno: string, heslo: string) => Promise<boolean> }) {
  const [jmeno, setJmeno] = useState(navrh);
  const [heslo, setHeslo] = useState("");
  const [chyba, setChyba] = useState<string | null>(null);
  const [ukladam, setUkladam] = useState(false);
  useEffect(() => {
    if (open) { setJmeno(navrh); setHeslo(vygenerovatHeslo()); setChyba(null); }
  }, [open, navrh]);

  const odeslat = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = jmeno.trim().toLowerCase();
    if (!platneJmeno(j)) return setChyba("Jméno: 3–30 znaků, jen malá písmena bez diakritiky, číslice, tečka nebo pomlčka (ne „admin“).");
    if (heslo.length < 8) return setChyba("Heslo musí mít aspoň 8 znaků.");
    setUkladam(true);
    const ok = await onZalozit(j, heslo);
    setUkladam(false);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Založit účet</DialogTitle>
          <DialogDescription>Přihlásí se tímhle jménem (bez e-mailu) a heslem.</DialogDescription>
        </DialogHeader>
        <form onSubmit={odeslat} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ucet-jmeno">Uživatelské jméno</Label>
            <Input id="ucet-jmeno" value={jmeno} onChange={(e) => { setJmeno(e.target.value); setChyba(null); }} autoComplete="off" className="num" />
          </div>
          <HesloPole heslo={heslo} setHeslo={(h) => { setHeslo(h); setChyba(null); }} />
          {chyba && <p className="text-sm font-medium text-bad">{chyba}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
            <Button type="submit" disabled={ukladam}><UserPlus className="size-4" /> {ukladam ? "Zakládám…" : "Založit"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function HesloDialog({ open, onOpenChange, onUlozit }: { open: boolean; onOpenChange: (o: boolean) => void; onUlozit: (heslo: string) => Promise<boolean> }) {
  const [heslo, setHeslo] = useState("");
  const [ukladam, setUkladam] = useState(false);
  useEffect(() => {
    if (open) setHeslo(vygenerovatHeslo());
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nové heslo</DialogTitle>
          <DialogDescription>Staré heslo přestane platit hned po uložení.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          if (heslo.length < 8) return toast.error("Heslo musí mít aspoň 8 znaků.");
          setUkladam(true);
          const ok = await onUlozit(heslo);
          setUkladam(false);
          if (ok) onOpenChange(false);
        }}>
          <HesloPole heslo={heslo} setHeslo={setHeslo} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
            <Button type="submit" disabled={ukladam}>{ukladam ? "Ukládám…" : "Uložit heslo"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
