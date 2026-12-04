// Nový / upravit úkol. Nový úkol jde zadat víc lidem naráz – každý dostane vlastní řádek.
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { FormDialog, type Field } from "@/components/FormDialog";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { jmenoInvestora, jmenoKlienta } from "@/lib/calc";
import { jmenoPartnera } from "@/lib/partneri";
import type { DB, Ukol } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Komu = { investor_id?: string; klient_id?: string; partner_id?: string };

/** Všichni lidé, kterým jde zadat úkol (investoři bez firmy, úvěroví klienti, partneři). */
export function lide(db: DB) {
  return [
    ...db.investori.filter((i) => !i.je_firma).map((i) => ({ klic: `investor:${i.id}`, jmeno: jmenoInvestora(i), typ: "Investor" })),
    ...db.klienti.map((k) => ({ klic: `klient:${k.id}`, jmeno: jmenoKlienta(k), typ: "Klient" })),
    ...db.partneri.map((p) => ({ klic: `partner:${p.id}`, jmeno: jmenoPartnera(p), typ: "Partner" })),
  ].sort((a, b) => a.jmeno.localeCompare(b.jmeno, "cs"));
}

export function jmenoOsoby(db: DB, u: Pick<Ukol, "investor_id" | "klient_id" | "partner_id">): { jmeno: string; odkaz: string } {
  if (u.investor_id) {
    const i = db.investori.find((x) => x.id === u.investor_id);
    return { jmeno: i ? jmenoInvestora(i) : "?", odkaz: `/investori/${u.investor_id}` };
  }
  if (u.partner_id) {
    const p = db.partneri.find((x) => x.id === u.partner_id);
    return { jmeno: p ? jmenoPartnera(p) : "?", odkaz: `/partneri/${u.partner_id}` };
  }
  const k = db.klienti.find((x) => x.id === u.klient_id);
  return { jmeno: k ? jmenoKlienta(k) : "?", odkaz: `/klienti/${u.klient_id}` };
}

const POLE: Field[] = [
  { key: "nazev", label: "Co má udělat", type: "text", required: true, full: true, placeholder: "např. Poslat podepsanou smlouvu" },
  { key: "popis", label: "Podrobnosti", type: "textarea", placeholder: "nepovinné" },
  { key: "termin", label: "Termín", type: "date", help: "Nepovinný. Za odevzdání dřív jsou body navíc, po termínu ubývají." },
  { key: "body", label: "Body", type: "number", suffix: "b.", help: "Za splnění v termínu." },
];

function VyberLidi({ db, value, onChange }: { db: DB; value: string[]; onChange: (v: string[]) => void }) {
  const [hledat, setHledat] = useState("");
  const vsichni = useMemo(() => lide(db), [db]);
  const q = hledat.trim().toLowerCase();
  const seznam = q ? vsichni.filter((l) => l.jmeno.toLowerCase().includes(q)) : vsichni;
  const prepni = (k: string) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[13px] font-medium">
        <span>Komu <span className="text-bad">*</span></span>
        <span className="text-xs text-muted-foreground">vybráno {value.length}</span>
      </div>
      {vsichni.length > 8 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input value={hledat} onChange={(e) => setHledat(e.target.value)} placeholder="Hledat jméno…" className="pl-8" />
        </div>
      )}
      {vsichni.length === 0 ? (
        <p className="text-sm text-muted-foreground">Zatím tu nejsou žádní investoři, klienti ani partneři.</p>
      ) : (
        <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
          {seznam.map((l) => {
            const ano = value.includes(l.klic);
            return (
              <button key={l.klic} type="button" onClick={() => prepni(l.klic)} aria-pressed={ano}
                className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold transition", ano ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                {l.jmeno} <span className={cn("font-normal", ano ? "opacity-80" : "text-muted-foreground")}>· {l.typ}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function UkolDialog({ open, onOpenChange, preset, upravit: puvodni }: { open: boolean; onOpenChange: (o: boolean) => void; preset?: Komu; upravit?: Ukol }) {
  const { db, vlozit, upravit } = useStore();
  const pocatecni = puvodni
    ? { ...puvodni }
    : { nazev: "", popis: "", termin: "", body: "10", osoby: preset?.investor_id ? [`investor:${preset.investor_id}`] : preset?.klient_id ? [`klient:${preset.klient_id}`] : preset?.partner_id ? [`partner:${preset.partner_id}`] : [] };

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={puvodni ? "Upravit úkol" : "Nový úkol"}
      description={puvodni ? `Pro: ${jmenoOsoby(db, puvodni).jmeno}` : "Úkol uvidí každý vybraný člověk ve svém účtu."}
      fields={POLE}
      initial={pocatecni}
      submitLabel={puvodni ? "Uložit" : "Zadat úkol"}
      extra={puvodni ? undefined : (v, set) => <VyberLidi db={db} value={(v.osoby as string[]) ?? []} onChange={(x) => set("osoby", x)} />}
      onSubmit={async (v) => {
        const body = (v.body as number | null) ?? 10;
        if (body < 0) { toast.error("Body nemůžou být záporné."); return false; }
        const zaklad = { nazev: v.nazev as string, popis: (v.popis as string) ?? null, termin: (v.termin as string) ?? null, body: Math.round(body) };
        if (puvodni) return upravit("ukoly", puvodni.id, zaklad);
        const osoby = (v.osoby as string[]) ?? [];
        if (!osoby.length) { toast.error("Vyber aspoň jednoho člověka."); return false; }
        let ok = 0;
        for (const o of osoby) {
          const [typ, id] = o.split(":");
          if (await vlozit("ukoly", { ...zaklad, investor_id: typ === "investor" ? id : null, klient_id: typ === "klient" ? id : null, partner_id: typ === "partner" ? id : null, stav: "otevreno" })) ok++;
        }
        if (ok) toast.success(ok === 1 ? "Úkol zadán" : `Úkol zadán ${ok} lidem`);
        return ok === osoby.length;
      }}
    />
  );
}
