// Rozpis horních čísel na tabuli Obchody: zisk firmy, k vyplacení klientům, volné úvěry, byty firmy.
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { bytNaklady, bytRozdeleni, bytZisk, domluvenyKupec, jeAktivni, jmenoKlienta, klientskyFlip, klientStav, navrhProdeje, nazevBytu, odhadBytu, vlastnikBytu, ziskFirmy } from "@/lib/calc";
import { BYT_FAZE, UVER_STAV } from "@/lib/types";
import { datum, kc } from "@/lib/format";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Prazdne } from "@/components/common";
import { cn } from "@/lib/utils";

export type DetailTyp = "zisk" | "vyplaty" | "uvery" | "byty";

const TITULKY: Record<DetailTyp, [string, string]> = {
  zisk: ["Zisk firmy", "Z čeho je zisk firmy – marže z bytů a podíly z prodejů klientů."],
  vyplaty: ["K vyplacení klientům", "Komu kolik ze zisku patří. Po vyplacení přepni „Vyplaceno“."],
  uvery: ["Volné úvěry klientů", "Kolik má kdo schváleného úvěru, kolik je v bytech a kolik zbývá."],
  byty: ["Byty firmy v běhu", "Byty, které teď drží firma, a komu je prodat."],
};

function Souhrn({ polozky }: { polozky: [string, string, string?][] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {polozky.map(([l, v, barva]) => (
        <div key={l} className="rounded-lg bg-muted px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{l}</div>
          <div className="num text-base font-bold" style={barva ? { color: barva } : undefined}>{v}</div>
        </div>
      ))}
    </div>
  );
}

export function ObchodyDetail({ typ, onClose }: { typ: DetailTyp | null; onClose: () => void }) {
  const { db, upravit } = useStore();
  if (!typ) return null;
  const [titulek, popis] = TITULKY[typ];

  let obsah: React.ReactNode = null;

  if (typ === "zisk") {
    const zf = ziskFirmy(db);
    const radky = [...zf.radky].sort((a, b) => Number(a.odhad) - Number(b.odhad) || (b.byt.datum_prodeje ?? "").localeCompare(a.byt.datum_prodeje ?? ""));
    obsah = (
      <>
        <Souhrn polozky={[["Hotovo", kc(zf.realizovano), "var(--good)"], ["Čeká z rozjetých", kc(zf.ocekavano)], ["Celkem", kc(zf.celkem)]]} />
        {radky.length === 0 ? <Prazdne>Zatím žádný zisk.</Prazdne> : (
          <ul className="divide-y rounded-xl border">
            {radky.map((r, i) => {
              const k = r.byt.klient_id ? db.klienti.find((x) => x.id === r.byt.klient_id) : null;
              return (
                <li key={i} className="flex items-center gap-3 px-3 py-2.5">
                  <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase", r.druh === "marze" ? "bg-primary/15 text-primary" : "bg-[#db2777]/15 text-[#db2777]")}>{r.druh === "marze" ? "Marže" : "Podíl"}</span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/byty/${r.byt.id}`} onClick={onClose} className="block truncate text-sm font-semibold hover:underline">{nazevBytu(r.byt)}</Link>
                    <div className="truncate text-xs text-muted-foreground">
                      {r.druh === "marze" ? `firma koupila za ${kc(r.byt.kupni_cena)} → prodáno za ${kc(r.byt.prodejni_cena ?? r.byt.predpokladana_cena)}` : `${k ? jmenoKlienta(k) : "klient"} · ${r.popis}`}
                    </div>
                  </div>
                  <div className="num shrink-0 text-right">
                    <div className={cn("text-sm font-bold", r.castka >= 0 ? "text-good" : "text-bad")}>{r.odhad ? "≈ " : ""}{kc(r.castka)}</div>
                    <div className="text-[11px] text-muted-foreground">{r.odhad ? "čeká" : datum(r.byt.datum_prodeje)}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  }

  if (typ === "vyplaty") {
    const radky = db.byty
      .filter((b) => b.financovani === "klient" && !jeAktivni(b) && (b.vyplata_klientovi ?? 0) > 0)
      .sort((a, b) => Number(!!a.vyplaceno_klientovi) - Number(!!b.vyplaceno_klientovi) || (b.datum_prodeje ?? "").localeCompare(a.datum_prodeje ?? ""));
    const kVyplaceni = radky.filter((b) => !b.vyplaceno_klientovi).reduce((a, b) => a + (b.vyplata_klientovi ?? 0), 0);
    const vyplaceno = radky.filter((b) => b.vyplaceno_klientovi).reduce((a, b) => a + (b.vyplata_klientovi ?? 0), 0);
    obsah = (
      <>
        <Souhrn polozky={[["K vyplacení", kc(kVyplaceni), "#d97706"], ["Už vyplaceno", kc(vyplaceno)], ["Celkem", kc(kVyplaceni + vyplaceno)]]} />
        {radky.length === 0 ? <Prazdne>Nikomu nic nedlužíme.</Prazdne> : (
          <ul className="divide-y rounded-xl border">
            {radky.map((b) => {
              const k = db.klienti.find((x) => x.id === b.klient_id);
              const f = klientskyFlip(b, db);
              return (
                <li key={b.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5", b.vyplaceno_klientovi && "opacity-60")}>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{k ? jmenoKlienta(k) : "?"}</div>
                    <Link to={`/byty/${b.id}`} onClick={onClose} className="block truncate text-xs text-muted-foreground hover:underline">
                      {nazevBytu(b)} · prodáno za {kc(b.prodejni_cena)} {b.datum_prodeje ? `(${datum(b.datum_prodeje)})` : ""} · zisk {kc(f.zisk)}, firmě {kc(f.poplatek)}
                    </Link>
                  </div>
                  <div className="num text-base font-bold text-warn">{kc(b.vyplata_klientovi)}</div>
                  <label className="flex items-center gap-1.5 text-xs font-medium">
                    <Switch checked={!!b.vyplaceno_klientovi} onCheckedChange={(v) => void upravit("byty", b.id, { vyplaceno_klientovi: v })} />
                    {b.vyplaceno_klientovi ? "Vyplaceno" : "Nevyplaceno"}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  }

  if (typ === "uvery") {
    const klienti = db.klienti.map((k) => ({ k, s: klientStav(k, db) })).sort((a, b) => b.s.zbyva - a.s.zbyva);
    const sum = (f: (x: (typeof klienti)[number]) => number) => klienti.reduce((a, x) => a + f(x), 0);
    obsah = (
      <>
        <Souhrn polozky={[["Schváleno", kc(sum((x) => x.s.vyse))], ["V bytech", kc(sum((x) => x.s.vyuzito))], ["Volné", kc(sum((x) => Math.max(0, x.s.zbyva))), "var(--good)"]]} />
        {klienti.length === 0 ? <Prazdne>Zatím žádní klienti.</Prazdne> : (
          <ul className="divide-y rounded-xl border">
            {klienti.map(({ k, s }) => (
              <li key={k.id} className="px-3 py-2.5">
                <div className="flex items-center gap-3">
                  <Link to={`/klienti/${k.id}`} onClick={onClose} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">{jmenoKlienta(k)}</Link>
                  <div className="num text-right">
                    <div className={cn("text-base font-bold", s.zbyva > 0 ? "text-good" : "text-muted-foreground")}>{kc(s.zbyva)}</div>
                    <div className="text-[11px] text-muted-foreground">volné z {kc(s.vyse)}</div>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-good" style={{ width: `${s.vyse ? Math.min(100, (s.vyuzito / s.vyse) * 100) : 0}%` }} /></div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {s.uvery.map((u) => {
                    const st = UVER_STAV.find((x) => x.id === u.stav)!;
                    return <span key={u.id} className="num rounded-md px-1.5 py-0.5 text-[11px] font-semibold" style={{ background: `color-mix(in oklab, ${st.barva} 15%, transparent)`, color: st.barva }}>{kc(u.castka)}{u.banka ? ` ${u.banka}` : ""} · {st.nazev}</span>;
                  })}
                  {s.aktivni.map((b) => <Link key={b.id} to={`/byty/${b.id}`} onClick={onClose} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] hover:underline">🏠 {nazevBytu(b)} {kc(b.kupni_cena)}</Link>)}
                </div>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  if (typ === "byty") {
    const byty = db.byty.filter((b) => jeAktivni(b) && vlastnikBytu(b) === "firma");
    obsah = (
      <>
        <Souhrn polozky={[["Bytů", String(byty.length)], ["Peníze firmy v nich", kc(byty.reduce((a, b) => a + bytRozdeleni(b, db).firmaVlozila, 0))], ["Náklady celkem", kc(byty.reduce((a, b) => a + bytNaklady(b, db).celkem, 0))]]} />
        {byty.length === 0 ? <Prazdne>Firma teď nedrží žádný byt.</Prazdne> : (
          <ul className="divide-y rounded-xl border">
            {byty.map((b) => {
              const f = BYT_FAZE.find((x) => x.id === b.faze)!;
              const o = odhadBytu(b, db);
              const n = navrhProdeje(db, b);
              const kupec = domluvenyKupec(b);
              const z = bytZisk(b, db);
              return (
                <li key={b.id} className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Link to={`/byty/${b.id}`} onClick={onClose} className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline">{nazevBytu(b)}</Link>
                    <span className="rounded px-1.5 py-0.5 text-[11px] font-medium" style={{ background: f.barva + "22", color: f.barva }}>{f.nazev}</span>
                  </div>
                  <div className="num mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                    <span>koupeno za <b className="text-foreground">{kc(bytNaklady(b, db).celkem)}</b></span>
                    {o.platny != null && <span>odhad {kc(o.platny)}</span>}
                    {kupec && <span>kupec: <b className="text-foreground">{kupec}</b></span>}
                    {z.zisk != null && <span className="text-good">≈ marže {kc(z.zisk)}</span>}
                  </div>
                  {n.kandidati[0] && n.zaklad > 0 && <div className="mt-1 text-xs font-medium text-good">→ návrh: {jmenoKlienta(n.kandidati[0].klient)} za {kc(n.cena)}</div>}
                </li>
              );
            })}
          </ul>
        )}
      </>
    );
  }

  return (
    <Dialog open={!!typ} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto overflow-x-hidden sm:max-w-2xl [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{titulek}</DialogTitle>
          <DialogDescription>{popis}</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-3">{obsah}</div>
      </DialogContent>
    </Dialog>
  );
}
