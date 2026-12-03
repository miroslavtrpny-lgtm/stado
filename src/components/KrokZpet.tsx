// Tlačítko „Krok zpět“: vrátí poslední prodej (nebo konkrétní prodej bytu) po potvrzení.
import { useState } from "react";
import { Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { coSeSmaze, lzeVratit, prodeje, vratitProdej, type Prodej } from "@/lib/vraceni";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function KrokZpet({ bytId, label = "Krok zpět", size = "sm" }: { bytId?: string; label?: string; size?: "sm" | "default" }) {
  const { db, upravit, smazat } = useStore();
  const [open, setOpen] = useState(false);
  const [bezi, setBezi] = useState(false);
  const vse = prodeje(db);
  const p: Prodej | undefined = bytId ? vse.find((x) => x.bytId === bytId) : vse[0];
  if (!p) return bytId ? null : <Button size={size} variant="outline" disabled title="Není co vracet"><Undo2 className="size-4" /> {label}</Button>;
  const blok = lzeVratit(db, p);
  const smaze = coSeSmaze(db, p);

  const potvrdit = async () => {
    setBezi(true);
    const ok = await vratitProdej(db, p, {
      upravit: (t, id, patch) => upravit(t, id, patch as never),
      smazat: (t, id) => smazat(t, id),
    });
    setBezi(false);
    setOpen(false);
    if (ok) toast.success("Prodej vrácen", { description: p.popis });
  };

  return (
    <>
      <Button size={size} variant="outline" onClick={() => setOpen(true)} title={`Vrátit: ${p.popis}`}>
        <Undo2 className="size-4" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Undo2 className="size-5" /> Vrátit prodej?</DialogTitle>
            <DialogDescription>{bytId ? "Vrátí tento prodej" : "Vrátí poslední prodej"} do stavu před ním.</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border bg-muted/40 p-3 text-sm font-semibold">{p.popis}</div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Prodávající má byt zase u sebe (prodejní cena i rozdělení zisku se zruší).</li>
            {p.novyBytId && <li>Kupujícímu se byt odebere a úvěr se mu uvolní.</li>}
            {smaze.map((x) => <li key={x} className="font-medium text-warn">Smaže se i: {x}.</li>)}
          </ul>
          {blok && <p className="text-sm font-semibold text-bad">{blok}</p>}
          {!bytId && vse.length > 1 && <p className="text-xs text-muted-foreground">Dalším „Krok zpět“ vrátíš i předchozí prodej ({vse.length - 1} dalších).</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Nechat</Button>
            <Button variant="destructive" onClick={potvrdit} disabled={!!blok || bezi}><Undo2 className="size-4" /> {bezi ? "Vracím…" : "Vrátit prodej"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
