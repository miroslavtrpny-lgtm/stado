// „Krok zpět“: vrátí poslední akci (založení bytu, prodej, změnu fáze) – vždy po potvrzení a s jasným popisem.
// S bytId vrací jen prodej konkrétního bytu (tlačítko „Vrátit prodej“ v detailu).
import { useState } from "react";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { akce, coSeSmazeAkce, lzeVratitAkci, vratitAkci, type Akce } from "@/lib/vraceni";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const CO_SE_STANE: Record<Akce["typ"], string[]> = {
  prodej: ["Prodávající má byt zase u sebe (prodejní cena i rozdělení zisku se zruší).", "Kupujícímu se byt odebere a úvěr se mu uvolní."],
  novy: ["Byt se smaže, jako by nikdy nebyl založen."],
  faze: ["Byt se vrátí do předchozí fáze."],
};

export function KrokZpet({ bytId, label = "Krok zpět", size = "sm" }: { bytId?: string; label?: string; size?: "sm" | "default" }) {
  const { db, upravit, smazat } = useStore();
  const [open, setOpen] = useState(false);
  const [bezi, setBezi] = useState(false);
  const vse = akce(db);
  const a: Akce | undefined = bytId ? vse.find((x) => x.typ === "prodej" && x.bytId === bytId) : vse[0];
  if (!a) return bytId ? null : <Button size={size} variant="outline" disabled title="Není co vracet"><Undo2 className="size-4" /> {label}</Button>;
  const blok = lzeVratitAkci(db, a);
  const smaze = coSeSmazeAkce(db, a);

  const potvrdit = async () => {
    setBezi(true);
    const ok = await vratitAkci(db, a, {
      upravit: (t, id, patch) => upravit(t, id, patch as never),
      smazat: (t, id) => smazat(t, id),
    });
    setBezi(false);
    setOpen(false);
    if (ok) toast.success("Vráceno", { description: a.popis });
  };

  return (
    <>
      <Button size={size} variant="outline" onClick={() => setOpen(true)} title={`Vrátit: ${a.popis}`}>
        <Undo2 className="size-4" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Undo2 className="size-5" /> Vrátit tento krok?</DialogTitle>
            <DialogDescription>{bytId ? "Vrátí prodej tohoto bytu." : "Vrátí poslední krok:"}</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border-2 border-primary/40 bg-primary/5 p-3 text-sm font-semibold">{a.popis}</div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {CO_SE_STANE[a.typ].map((x) => <li key={x}>{x}</li>)}
            {smaze.map((x) => <li key={x} className="font-medium text-warn">Smaže se i: {x}.</li>)}
          </ul>
          {blok && <p className="text-sm font-semibold text-bad">{blok}</p>}
          {!bytId && vse.length > 1 && (
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Další kroky v pořadí ({vse.length - 1})</summary>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5">{vse.slice(1, 6).map((x, i) => <li key={i}>{x.popis}</li>)}</ol>
            </details>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Nechat</Button>
            <Button variant="destructive" onClick={potvrdit} disabled={!!blok || bezi}><Undo2 className="size-4" /> {bezi ? "Vracím…" : "Vrátit"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
