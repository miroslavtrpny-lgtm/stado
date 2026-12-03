import { useStore } from "@/lib/store";
import { dnes, investorStav, jeAktivni, jmenoInvestora, muzeNaUcel, nazevBytu } from "@/lib/calc";
import { kc } from "@/lib/format";
import { UCEL_NAZEV, type Alokace } from "@/lib/types";
import { FormDialog } from "./FormDialog";

/** Přiřazení peněz investora do bytu (na koupi nebo na rekonstrukci). */
export function AlokaceDialog({ open, onOpenChange, bytId, investorId, upravit }: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  bytId?: string;
  investorId?: string;
  upravit?: Alokace;
}) {
  const { db, vlozit, upravit: upr } = useStore();
  const investori = db.investori.filter((i) => i.faze !== "ukonceno" || i.id === investorId || i.id === upravit?.investor_id);
  const byty = db.byty.filter((b) => b.financovani === "investori" && (jeAktivni(b) || b.id === bytId || b.id === upravit?.byt_id));

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={upravit ? "Upravit přiřazení" : "Přiřadit peníze do bytu"}
      description="Podíl na zisku = jeho částka ÷ všechny peníze vložené do bytu."
      initial={upravit ? { ...upravit } : { byt_id: bytId ?? "", investor_id: investorId ?? "", ucel: "byt", datum: dnes(), castka: "" }}
      fields={(v) => {
        const inv = db.investori.find((i) => i.id === v.investor_id);
        const s = inv ? investorStav(inv, db) : null;
        const volne = s ? s.volne + (upravit && upravit.investor_id === inv?.id ? upravit.castka : 0) : null;
        return [
          ...(bytId ? [] : [{ key: "byt_id", label: "Byt", type: "select" as const, full: true, dropdown: true, options: byty.map((b) => ({ value: b.id, label: nazevBytu(b) })) }]),
          ...(investorId ? [] : [{ key: "investor_id", label: "Investor", type: "select" as const, full: true, dropdown: true, options: investori.map((i) => {
            const st = investorStav(i, db);
            return { value: i.id, label: `${jmenoInvestora(i)} – volné ${kc(st.volne)} (${UCEL_NAZEV[i.ucel].toLowerCase()})` };
          }) }]),
          { key: "ucel", label: "Na co", type: "select", karty: true, options: [{ value: "byt", label: "Koupě bytu", popis: "kupní cena + poplatky" }, { value: "reko", label: "Rekonstrukce", popis: "náklady na reko" }] },
          { key: "datum", label: "Datum", type: "date" },
          { key: "castka", label: "Částka", type: "money", required: true, full: true, velke: true,
            help: inv ? `${jmenoInvestora(inv)} má volné ${kc(volne)}.${!muzeNaUcel(inv, v.ucel as Alokace["ucel"]) ? ` ⚠ Jeho peníze jsou „${UCEL_NAZEV[inv.ucel].toLowerCase()}“.` : ""}` : undefined },
        ];
      }}
      onSubmit={async (v) => {
        if (!v.byt_id || !v.investor_id || !v.castka) return false;
        const row = { byt_id: v.byt_id as string, investor_id: v.investor_id as string, ucel: v.ucel as Alokace["ucel"], castka: v.castka as number, datum: (v.datum as string) ?? null };
        if (upravit) return upr("alokace", upravit.id, row);
        return !!(await vlozit("alokace", row));
      }}
    />
  );
}
