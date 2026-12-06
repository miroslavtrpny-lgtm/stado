import type { KlientFaze, Uver, UverStav } from "./types";

// Fáze klienta a stav jeho úvěru jsou jedna informace – změna jedné přepíše druhou.
// Týká se jen začátku (nový → vyřizuje se → schválen); pozdější fáze se nemění.

/** Nová fáze klienta po změně jeho úvěrů, nebo null, když fáze sedí. */
export function fazePoZmeneUveru(faze: KlientFaze, uvery: Uver[]): KlientFaze | null {
  const schvalen = uvery.some((u) => u.stav === "schvalen");
  const ceka = uvery.some((u) => u.stav === "ceka");
  if (schvalen && (faze === "novy" || faze === "vyrizuje_uver")) return "uver_schvalen";
  if (!schvalen && faze === "uver_schvalen") return "vyrizuje_uver";
  if (ceka && !schvalen && faze === "novy") return "vyrizuje_uver";
  return null;
}

/** Úvěry, kterým se má změnit stav po změně fáze klienta. */
export function uveryPoZmeneFaze(faze: KlientFaze, uvery: Uver[]): { id: string; stav: UverStav }[] {
  if (faze === "uver_schvalen" && !uvery.some((u) => u.stav === "schvalen"))
    return uvery.filter((u) => u.stav === "ceka").map((u) => ({ id: u.id, stav: "schvalen" }));
  if (faze === "vyrizuje_uver")
    return uvery.filter((u) => u.stav === "schvalen").map((u) => ({ id: u.id, stav: "ceka" }));
  return [];
}
