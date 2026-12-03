// Obecný formulář v dialogu – pole se popíšou polem `fields`, formulář se postaví sám.
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { StitkyEditor } from "@/components/common";
import { cn } from "@/lib/utils";
import { kc, parseCastka } from "@/lib/format";

export type Field =
  | { key: string; label: string; type: "text" | "date" | "email" | "tel"; placeholder?: string; full?: boolean; required?: boolean; help?: string }
  | { key: string; label: string; type: "money" | "number"; placeholder?: string; full?: boolean; required?: boolean; help?: string; suffix?: string }
  | { key: string; label: string; type: "textarea"; placeholder?: string; full?: boolean; help?: string }
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[]; full?: boolean; help?: string }
  | { key: string; label: string; type: "switch"; full?: boolean; help?: string }
  | { key: string; label: string; type: "tags"; navrhy?: string[]; full?: boolean; help?: string }
  | { key: string; type: "section"; label: string };

type Values = Record<string, unknown>;

/** Hodnota do pole: číslo bez formátování (žádné mezery → kurzor neskáče), text tak, jak ho uživatel píše. */
function doPole(v: unknown): string {
  if (v == null) return "";
  return String(v);
}

export function FormDialog({
  open, onOpenChange, title, description, fields, initial, onSubmit, submitLabel = "Uložit", extra, wide,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  fields: Field[] | ((v: Values) => Field[]);
  initial: Values;
  onSubmit: (v: Values) => Promise<boolean | void> | boolean | void;
  submitLabel?: string;
  extra?: (v: Values, set: (k: string, val: unknown) => void) => ReactNode;
  wide?: boolean;
}) {
  const [v, setV] = useState<Values>(initial);
  const [ukladam, setUkladam] = useState(false);
  const [chyba, setChyba] = useState<string | null>(null);
  useEffect(() => {
    if (open) { setV(initial); setChyba(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const set = (k: string, val: unknown) => setV((p) => ({ ...p, [k]: val }));
  const list = typeof fields === "function" ? fields(v) : fields;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const out: Values = { ...v };
    for (const f of list) {
      if (f.type === "money" || f.type === "number") {
        const raw = String(v[f.key] ?? "").trim();
        const n = parseCastka(raw);
        if (raw !== "" && n == null) {
          setChyba(`„${f.label}“: nerozumím číslu „${raw}“.`);
          return;
        }
        out[f.key] = n;
      }
      if (["text", "date", "email", "tel", "textarea"].includes(f.type)) {
        const s = String(v[f.key] ?? "").trim();
        out[f.key] = s === "" ? null : s;
      }
    }
    setUkladam(true);
    const ok = await onSubmit(out);
    setUkladam(false);
    if (ok !== false) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-h-[92dvh] overflow-y-auto", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {list.map((f) => {
            if (f.type === "section")
              return <div key={f.key} className="col-span-full mt-2 border-t pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{f.label}</div>;
            const id = `f-${f.key}`;
            const cls = cn("space-y-1.5", (f.full || f.type === "textarea" || f.type === "tags") && "col-span-full");
            return (
              <div key={f.key} className={cls}>
                {f.type === "switch" ? (
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2">
                    <span className="text-sm">{f.label}</span>
                    <Switch checked={!!v[f.key]} onCheckedChange={(c) => set(f.key, c)} />
                  </label>
                ) : (
                  <>
                    <Label htmlFor={id}>{f.label}</Label>
                    {f.type === "textarea" ? (
                      <Textarea id={id} rows={3} value={String(v[f.key] ?? "")} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
                    ) : f.type === "select" ? (
                      <Select value={String(v[f.key] ?? "")} onValueChange={(x) => set(f.key, x)}>
                        <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Vyber…" /></SelectTrigger>
                        <SelectContent>
                          {f.options.map((o) => (
                            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : f.type === "tags" ? (
                      <StitkyEditor value={(v[f.key] as string[]) ?? []} onChange={(x) => set(f.key, x)} navrhy={f.navrhy} />
                    ) : f.type === "money" || f.type === "number" ? (
                      <>
                        <div className="relative">
                          <Input
                            id={id}
                            type="text"
                            autoComplete="off"
                            required={f.required}
                            placeholder={f.placeholder ?? (f.type === "money" ? "např. 1100000 nebo 1,1 mil" : "")}
                            value={doPole(v[f.key])}
                            onChange={(e) => { set(f.key, e.target.value); setChyba(null); }}
                            className="num pr-12"
                          />
                          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{f.type === "money" ? "Kč" : f.suffix}</span>
                        </div>
                        {f.type === "money" && (() => {
                          const raw = doPole(v[f.key]).trim();
                          if (!raw) return null;
                          const n = parseCastka(raw);
                          return n == null
                            ? <p className="text-xs font-medium text-bad">Nerozumím číslu</p>
                            : <p className="num text-xs text-muted-foreground">= {kc(n)}</p>;
                        })()}
                      </>
                    ) : (
                      <Input id={id} type={f.type} required={f.required} placeholder={f.placeholder} value={String(v[f.key] ?? "")} onChange={(e) => set(f.key, e.target.value)} />
                    )}
                  </>
                )}
                {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
              </div>
            );
          })}
          {extra && <div className="col-span-full">{extra(v, set)}</div>}
          {chyba && <p className="col-span-full text-sm font-medium text-bad">{chyba}</p>}
          <DialogFooter className="col-span-full mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
            <Button type="submit" disabled={ukladam}>{ukladam ? "Ukládám…" : submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
