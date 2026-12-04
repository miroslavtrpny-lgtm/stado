import { useState, type ReactNode } from "react";
import { ChevronRight, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { barvaStitku } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function PageHeader({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <div className="mt-1 text-sm text-muted-foreground">{sub}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, tone, icon: Icon, barva, zvyraznit, onClick }: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "good" | "warn" | "bad";
  icon?: LucideIcon;
  barva?: string; // barva ikonky / akcentu
  zvyraznit?: boolean; // podbarvená karta pro nejdůležitější čísla
  onClick?: () => void; // klikací karta → detail
}) {
  const akcent = barva ?? (tone === "good" ? "var(--good)" : tone === "warn" ? "var(--warn)" : tone === "bad" ? "var(--bad)" : undefined);
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} className={cn("group relative min-w-0 overflow-hidden rounded-xl border bg-card p-3.5 text-left sm:p-4", onClick && "cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md")}
      style={zvyraznit && akcent ? { background: `color-mix(in oklab, ${akcent} 10%, var(--card))`, borderColor: `color-mix(in oklab, ${akcent} 35%, var(--border))` } : undefined}>
      <div className="flex items-center gap-2">
        {Icon && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklab, ${akcent ?? "var(--primary)"} 16%, transparent)`, color: akcent ?? "var(--primary)" }}>
            <Icon className="size-4" />
          </span>
        )}
        <div className="min-w-0 flex-1 text-[11px] font-semibold uppercase leading-tight tracking-wide text-muted-foreground">{label}</div>
        {onClick && <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" />}
      </div>
      <div className={cn("num mt-2 truncate text-lg font-bold sm:text-xl", tone === "good" && "text-good", tone === "warn" && "text-warn", tone === "bad" && "text-bad")}>{value}</div>
      {sub && <div className="mt-0.5 text-xs leading-snug text-muted-foreground">{sub}</div>}
    </Tag>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card", className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function FazeBadge({ nazev, barva }: { nazev: string; barva: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: barva + "1f", color: barva }}>
      <span className="size-1.5 rounded-full" style={{ background: barva }} />
      {nazev}
    </span>
  );
}

export function Stitek({ text, onRemove }: { text: string; onRemove?: () => void }) {
  const b = barvaStitku(text);
  return (
    <span className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium" style={{ background: b + "1f", color: b }}>
      {text}
      {onRemove && (
        <button type="button" onClick={onRemove} className="opacity-70 hover:opacity-100" aria-label={`Odebrat ${text}`}>
          <X className="size-3" />
        </button>
      )}
    </span>
  );
}

export function Stitky({ items }: { items: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((s) => (
        <Stitek key={s} text={s} />
      ))}
    </div>
  );
}

export function StitkyEditor({ value, onChange, navrhy = [] }: { value: string[]; onChange: (v: string[]) => void; navrhy?: string[] }) {
  const [t, setT] = useState("");
  const pridat = (s: string) => {
    const x = s.trim();
    if (x && !value.includes(x)) onChange([...value, x]);
    setT("");
  };
  const zbyvajici = navrhy.filter((n) => !value.includes(n)).slice(0, 8);
  return (
    <div className="space-y-2">
      <div className="flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-input bg-transparent px-2 py-1.5">
        {value.map((s) => (
          <Stitek key={s} text={s} onRemove={() => onChange(value.filter((x) => x !== s))} />
        ))}
        <input
          value={t}
          onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              pridat(t);
            }
          }}
          onBlur={() => t && pridat(t)}
          placeholder={value.length ? "" : "Napiš štítek a Enter"}
          className="min-w-24 flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      {zbyvajici.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {zbyvajici.map((n) => (
            <button key={n} type="button" onClick={() => pridat(n)} className="rounded-md border border-dashed px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted">
              + {n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Prazdne({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</div>;
}

export function Radek({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="num text-right font-medium">{children ?? "–"}</span>
    </div>
  );
}

export function Progress({ value, max, tone }: { value: number; max: number; tone?: "good" | "warn" | "bad" }) {
  const p = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className={cn("h-full rounded-full bg-primary", tone === "warn" && "bg-warn", tone === "bad" && "bg-bad", tone === "good" && "bg-good")} style={{ width: `${p}%` }} />
    </div>
  );
}

export function Potvrdit({ open, onOpenChange, title, text, onConfirm, label = "Smazat" }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; text: string; onConfirm: () => void; label?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
          <Button variant="destructive" onClick={() => { onConfirm(); onOpenChange(false); }}>{label}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
