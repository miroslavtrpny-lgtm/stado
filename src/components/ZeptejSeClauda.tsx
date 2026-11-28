// Tlačítko + okno „Zeptat se Clauda“: zkopíruje přehled dat a otázku, otevře Claude. Zdarma v rámci předplatného.
import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { OTAZKY, textProClaude } from "@/lib/claude";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const CLAUDE_URL = "https://claude.ai/new";

function kopirujSync(text: string): boolean {
  const kam = document.querySelector('[role="dialog"]') ?? document.body; // uvnitř dialogu kvůli zachycení fokusu
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  Object.assign(ta.style, { position: "fixed", top: "0", left: "0", width: "1px", height: "1px", opacity: "0", fontSize: "16px" });
  kam.appendChild(ta);
  const fokus = document.activeElement as HTMLElement | null;
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  ta.remove();
  fokus?.focus?.();
  return ok;
}

export function ZeptejSeClauda({ bytId, vychoziOtazka, label = "Zeptat se Clauda", size = "sm", variant = "outline" }: {
  bytId?: string;
  vychoziOtazka?: string;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default";
}) {
  const { db } = useStore();
  const [open, setOpen] = useState(false);
  const [volba, setVolba] = useState<string>(vychoziOtazka ? "vlastni" : OTAZKY[0].id);
  const [vlastni, setVlastni] = useState(vychoziOtazka ?? "");
  const [zkopirovano, setZkopirovano] = useState(false);
  const [nahled, setNahled] = useState(false);

  const otazka = volba === "vlastni" ? vlastni.trim() : OTAZKY.find((o) => o.id === volba)?.text ?? "";
  const text = useMemo(() => (open ? textProClaude(db, otazka || "Co mám teď udělat?", bytId) : ""), [open, db, otazka, bytId]);

  const kopirovat = async (otevrit: boolean) => {
    // 1) synchronně přes skryté pole (funguje i na starších iPhonech a ve vestavěných prohlížečích)
    let ok = kopirujSync(text);
    // 2) jinak moderní schránka
    const zapis = ok ? Promise.resolve() : navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("bez schránky"));
    if (otevrit) window.open(CLAUDE_URL, "_blank", "noopener");
    try {
      await zapis;
      ok = true;
      setZkopirovano(true);
      toast.success("Zkopírováno", { description: otevrit ? "V Claude vlož text (Cmd+V, na mobilu podrž prst → Vložit) a odešli." : "Teď to vlož do Claude." });
    } catch {
      setNahled(true);
      toast.error("Nepodařilo se zkopírovat", { description: "Označ text v náhledu a zkopíruj ho ručně." });
    }
  };

  return (
    <>
      <Button size={size} variant={variant} onClick={() => { setOpen(true); setZkopirovano(false); }}>
        <Sparkles className="size-4" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Sparkles className="size-5 text-primary" /> Zeptat se Clauda</DialogTitle>
            <DialogDescription>
              Zkopíruju přehled investorů, bytů a klientů i s otázkou a otevřu Claude. Ty to jen vložíš a odešleš – v rámci tvého předplatného, nic navíc neplatíš. Rodná čísla, adresy ani účty se nekopírují.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <div className="text-sm font-medium">Na co se zeptat</div>
            {OTAZKY.map((o) => (
              <button key={o.id} onClick={() => setVolba(o.id)}
                className={cn("w-full rounded-lg border px-3 py-2 text-left text-sm transition hover:border-primary/50", volba === o.id && "border-primary bg-accent font-medium")}>
                {o.text}
              </button>
            ))}
            <button onClick={() => setVolba("vlastni")} className={cn("w-full rounded-lg border px-3 py-2 text-left text-sm", volba === "vlastni" && "border-primary bg-accent font-medium")}>
              Vlastní otázka…
            </button>
            {volba === "vlastni" && (
              <Textarea autoFocus rows={3} value={vlastni} onChange={(e) => setVlastni(e.target.value)} placeholder="Např. Mám koupit byt v Mostě za 950 tis., kdo ho může financovat?" />
            )}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="flex-1" onClick={() => kopirovat(true)} disabled={volba === "vlastni" && !vlastni.trim()}>
              {zkopirovano ? <Check className="size-4" /> : <ExternalLink className="size-4" />} Zkopírovat a otevřít Claude
            </Button>
            <Button variant="outline" onClick={() => kopirovat(false)} disabled={volba === "vlastni" && !vlastni.trim()}>
              <Copy className="size-4" /> Jen zkopírovat
            </Button>
          </div>
          {zkopirovano && (
            <p className="rounded-lg bg-good/10 p-2.5 text-sm text-good">
              ✓ Zkopírováno. V Claude vlož text do pole zprávy (Cmd+V, na mobilu podrž prst → Vložit) a odešli.
            </p>
          )}

          <button onClick={() => setNahled((x) => !x)} className="text-left text-xs text-muted-foreground underline-offset-2 hover:underline">
            {nahled ? "Skrýt" : "Zobrazit"}, co se zkopíruje ({text.length.toLocaleString("cs-CZ")} znaků)
          </button>
          {nahled && <Textarea readOnly rows={10} value={text} className="font-mono text-[11px]" onFocus={(e) => e.currentTarget.select()} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
