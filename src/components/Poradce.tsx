// Poradce: chat s Claude přímo v aplikaci (jen admin). Odpovídá podle aktuálních dat Stáda.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { Loader2, RotateCcw, Send, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import { OTAZKY, kontextProClaude } from "@/lib/claude";
import { castiTextu, PORADCE_UDALOST, zeptatSe, type Zprava } from "@/lib/poradce";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

/** **tučně** a *kurzíva* uvnitř řádku */
function tucne(t: string): ReactNode[] {
  return castiTextu(t).map((c, i) => (c.b ? <strong key={i}>{c.t}</strong> : c.i ? <em key={i}>{c.t}</em> : <Fragment key={i}>{c.t}</Fragment>));
}

/** Jednoduché zobrazení odpovědi: odstavce, odrážky, nadpisy, tučné. */
function Odpoved({ text }: { text: string }) {
  return (
    <div className="space-y-1.5">
      {text.split("\n").map((r, i) => {
        const l = r.trim();
        if (!l) return <div key={i} className="h-1" />;
        const odr = /^[-*•]\s+/.exec(l);
        if (odr) return <div key={i} className="flex gap-2 pl-1"><span className="text-primary">•</span><span>{tucne(l.slice(odr[0].length))}</span></div>;
        const cis = /^(\d+)[.)]\s+/.exec(l);
        if (cis) return <div key={i} className="flex gap-2 pl-1"><span className="font-semibold text-primary">{cis[1]}.</span><span>{tucne(l.slice(cis[0].length))}</span></div>;
        if (/^#{1,4}\s+/.test(l)) return <div key={i} className="pt-1 font-semibold">{tucne(l.replace(/^#{1,4}\s+/, ""))}</div>;
        return <p key={i}>{tucne(l)}</p>;
      })}
    </div>
  );
}

export function Poradce() {
  const { db } = useStore();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [historie, setHistorie] = useState<Zprava[]>([]);
  const [text, setText] = useState("");
  const [ceka, setCeka] = useState(false);
  const [chyba, setChyba] = useState<string | null>(null);
  const konec = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const otevri = (e: Event) => {
      setOpen(true);
      const q = (e as CustomEvent<string | undefined>).detail;
      setText(q ?? ""); // tlačítko bez otázky = čisté pole (ne zbytek z jiné stránky)
    };
    window.addEventListener(PORADCE_UDALOST, otevri);
    return () => window.removeEventListener(PORADCE_UDALOST, otevri);
  }, []);
  useEffect(() => { konec.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [historie, ceka, open]);

  const poslat = async (otazka: string) => {
    const q = otazka.trim();
    if (!q || ceka) return;
    const nova: Zprava[] = [...historie, { role: "user", text: q }];
    setHistorie(nova);
    setText("");
    setChyba(null);
    setCeka(true);
    const bytId = /^\/byty\/([^/]+)/.exec(pathname)?.[1]; // na stránce bytu ví, o kterém je řeč
    const r = await zeptatSe(kontextProClaude(db, bytId), nova);
    setCeka(false);
    if (r.ok) setHistorie([...nova, { role: "assistant", text: r.text }]);
    else { setChyba(r.chyba); setHistorie(historie); setText(q); }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Otevřít poradce"
        className="fixed right-4 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-30 flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition hover:scale-105 md:bottom-6">
        <Sparkles className="size-5" /> <span>Poradce</span>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="flex h-dvh w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-4 py-3 pr-12 text-left">
            <SheetTitle className="flex items-center gap-2"><Sparkles className="size-5 text-primary" /> Poradce</SheetTitle>
            <SheetDescription className="text-xs">Claude zná aktuální data Stáda (bez rodných čísel, účtů a kontaktů). Data sám nemění – poradí, co a kde udělat.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm">
            {historie.length === 0 && (
              <div className="space-y-2">
                <p className="text-muted-foreground">Na co se chceš zeptat?</p>
                {OTAZKY.map((o) => (
                  <button key={o.id} onClick={() => void poslat(o.text)} className="w-full rounded-lg border px-3 py-2 text-left transition hover:border-primary/50 hover:bg-accent">
                    {o.text}
                  </button>
                ))}
              </div>
            )}
            {historie.map((z, i) => (
              <div key={i} className={cn("rounded-2xl px-3.5 py-2.5 leading-relaxed", z.role === "user" ? "ml-8 bg-primary text-primary-foreground" : "mr-4 border bg-card")}>
                {z.role === "user" ? <p className="whitespace-pre-wrap">{z.text}</p> : <Odpoved text={z.text} />}
              </div>
            ))}
            {ceka && <div className="mr-4 flex items-center gap-2 rounded-2xl border bg-card px-3.5 py-2.5 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Přemýšlím nad daty…</div>}
            {chyba && <p className="rounded-lg bg-bad/10 p-2.5 text-bad">{chyba}</p>}
            <div ref={konec} />
          </div>

          <div className="border-t p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            {historie.length > 0 && (
              <button onClick={() => { setHistorie([]); setChyba(null); }} disabled={ceka} className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                <RotateCcw className="size-3" /> Nová konverzace
              </button>
            )}
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void poslat(text); }}>
              <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Např. Kam dát nový vklad 500 tis.?" className="min-h-0 resize-none"
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void poslat(text); } }} />
              <Button type="submit" size="icon" disabled={ceka || !text.trim()} aria-label="Odeslat"><Send className="size-4" /></Button>
            </form>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
