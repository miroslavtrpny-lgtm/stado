// Tlačítka u řádku v seznamu: Upravit (tužka) a Smazat (koš, s potvrzením). Ať jde všechno ručně opravit.
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Potvrdit } from "@/components/common";

export function RadekAkce({ onUpravit, onSmazat, co, popis }: { onUpravit?: () => void; onSmazat?: () => void; co: string; popis: string }) {
  const [del, setDel] = useState(false);
  return (
    <span className="flex shrink-0 items-center">
      {onUpravit && (
        <button onClick={onUpravit} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={`Upravit ${co}`} title="Upravit">
          <Pencil className="size-3.5" />
        </button>
      )}
      {onSmazat && (
        <>
          <button onClick={() => setDel(true)} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-bad" aria-label={`Smazat ${co}`} title="Smazat">
            <Trash2 className="size-3.5" />
          </button>
          <Potvrdit open={del} onOpenChange={setDel} title={`Smazat ${co}?`} text={popis} onConfirm={onSmazat} />
        </>
      )}
    </span>
  );
}
