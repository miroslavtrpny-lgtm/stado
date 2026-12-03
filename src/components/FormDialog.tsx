// Obecný formulář v dialogu – pole se popíšou polem `fields`, formulář se postaví sám.
// Styl: očíslované sekce, krátké volby jako tlačítka (ne rozbalovací seznam), částky s náhledem, tlačítko Uložit vždy vidět.
import { useEffect, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { StitkyEditor } from "@/components/common";
import { cn } from "@/lib/utils";
import { kc, parseCastka } from "@/lib/format";

export interface Volba { value: string; label: string; barva?: string; popis?: string }
type Sirka = { full?: boolean; tretina?: boolean };

export type Field =
  | ({ key: string; label: string; type: "text" | "date" | "email" | "tel"; placeholder?: string; required?: boolean; help?: string } & Sirka)
  | ({ key: string; label: string; type: "money" | "number"; placeholder?: string; required?: boolean; help?: string; suffix?: string; velke?: boolean } & Sirka)
  | ({ key: string; label: string; type: "textarea"; placeholder?: string; help?: string } & Sirka)
  | ({ key: string; label: string; type: "select"; options: Volba[]; help?: string; dropdown?: boolean; karty?: boolean } & Sirka)
  | ({ key: string; label: string; type: "switch"; help?: string } & Sirka)
  | ({ key: string; label: string; type: "tags"; navrhy?: string[]; help?: string } & Sirka)
  | { key: string; type: "section"; label: string };

type Values = Record<string, unknown>;

/** Hodnota do pole: číslo bez formátování (žádné mezery → kurzor neskáče), text tak, jak ho uživatel píše. */
function doPole(v: unknown): string {
  if (v == null) return "";
  return String(v);
}

function Volby({ f, value, onChange }: { f: Extract<Field, { type: "select" }>; value: string; onChange: (v: string) => void }) {
  if (f.karty)
    return (
      <div className={cn("grid gap-2", f.options.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3")}>
        {f.options.map((o) => {
          const vybrano = value === o.value;
          return (
            <button key={o.value} type="button" onClick={() => onChange(o.value)}
              className={cn("rounded-xl border-2 p-2.5 text-left transition", vybrano ? "border-primary bg-primary/10" : "border-border hover:bg-muted")}
              style={vybrano && o.barva ? { borderColor: o.barva, background: `color-mix(in oklab, ${o.barva} 12%, transparent)` } : undefined}>
              <span className="block text-sm font-bold" style={o.barva ? { color: o.barva } : undefined}>{o.label}</span>
              {o.popis && <span className="block text-[11px] leading-snug text-muted-foreground">{o.popis}</span>}
            </button>
          );
        })}
      </div>
    );
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={f.label}>
      {f.options.map((o) => {
        const vybrano = value === o.value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={vybrano} onClick={() => onChange(o.value)}
            className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition", vybrano ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
            style={vybrano && o.barva ? { background: o.barva, borderColor: o.barva, color: "#fff" } : undefined}>
            {o.barva && !vybrano && <span className="size-2 rounded-full" style={{ background: o.barva }} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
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
        if (f.required && n == null) {
          setChyba(`Vyplň „${f.label}“.`);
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

  let cisloSekce = 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn("max-h-[92dvh] overflow-y-auto overflow-x-hidden pb-0 [&>*]:min-w-0", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-6 gap-x-3 gap-y-3">
          {list.map((f) => {
            if (f.type === "section") {
              cisloSekce++;
              return (
                <div key={f.key} className={cn("col-span-full text-xs font-bold uppercase tracking-wide text-muted-foreground", cisloSekce > 1 && "mt-2 border-t pt-4")}>
                  {cisloSekce} · {f.label}
                </div>
              );
            }
            const id = `f-${f.key}`;
            const plna = f.full || f.type === "textarea" || f.type === "tags" || (f.type === "select" && !f.dropdown && (f.karty || f.options.length > 3));
            const cls = cn("min-w-0 space-y-1.5", plna ? "col-span-6" : f.tretina ? "col-span-3 sm:col-span-2" : "col-span-6 sm:col-span-3");
            const povinne = "required" in f && f.required;
            return (
              <div key={f.key} className={cls}>
                {f.type === "switch" ? (
                  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3 py-2.5">
                    <span className="text-sm font-medium">{f.label}</span>
                    <Switch checked={!!v[f.key]} onCheckedChange={(c) => set(f.key, c)} />
                  </label>
                ) : (
                  <>
                    <Label htmlFor={id} className="text-[13px]">{f.label}{povinne && <span className="ml-0.5 text-bad">*</span>}</Label>
                    {f.type === "textarea" ? (
                      <Textarea id={id} rows={3} value={String(v[f.key] ?? "")} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value)} />
                    ) : f.type === "select" ? (
                      f.dropdown || f.options.length > 8 ? (
                        <Select value={String(v[f.key] ?? "")} onValueChange={(x) => set(f.key, x)}>
                          <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Vyber…" /></SelectTrigger>
                          <SelectContent>
                            {f.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Volby f={f} value={String(v[f.key] ?? "")} onChange={(x) => set(f.key, x)} />
                      )
                    ) : f.type === "tags" ? (
                      <StitkyEditor value={(v[f.key] as string[]) ?? []} onChange={(x) => set(f.key, x)} navrhy={f.navrhy} />
                    ) : f.type === "money" || f.type === "number" ? (
                      <>
                        <div className="relative">
                          <Input
                            id={id}
                            type="text"
                            autoComplete="off"
                            placeholder={f.placeholder ?? (f.type === "money" ? "např. 1100000 nebo 1,1 mil" : "")}
                            value={doPole(v[f.key])}
                            onChange={(e) => { set(f.key, e.target.value); setChyba(null); }}
                            className={cn("num pr-12", f.velke && "h-11 text-lg font-bold")}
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
                {f.help && <p className="text-[11px] leading-snug text-muted-foreground">{f.help}</p>}
              </div>
            );
          })}
          {extra && <div className="col-span-full">{extra(v, set)}</div>}
          {chyba && <p className="col-span-full text-sm font-medium text-bad">{chyba}</p>}
          <div className="sticky bottom-0 z-10 col-span-full -mx-6 mt-1 flex justify-end gap-2 border-t bg-background/95 px-6 py-3 backdrop-blur">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Zrušit</Button>
            <Button type="submit" disabled={ukladam}><Check className="size-4" /> {ukladam ? "Ukládám…" : submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
