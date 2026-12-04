// Admin: náhled, co přesně uvidí investor / klient / partner po přihlášení (jen ke čtení).
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Eye } from "lucide-react";
import { useStore } from "@/lib/store";
import { nacistProfily } from "@/lib/db";
import { portalZDb } from "@/lib/portal";
import { patriOsobe } from "@/lib/ukoly";
import type { Profil } from "@/lib/types";
import { Prazdne } from "@/components/common";
import { MujPrehled, jmenoClena } from "@/portal/MujPrehled";
import { MojeUkoly } from "@/portal/MojeUkoly";
import { osobyProfilu } from "@/portal/PortalApp";
import { cn } from "@/lib/utils";

export default function NahledPortalu() {
  const { typ, id } = useParams();
  const { db, nacita } = useStore();
  const [profily, setProfily] = useState<Profil[]>([]);
  const [zalozka, setZalozka] = useState<"prehled" | "ukoly">("prehled");
  useEffect(() => {
    nacistProfily().then(setProfily).catch(() => setProfily([]));
  }, []);
  if (nacita) return null;
  if ((typ !== "investor" && typ !== "klient" && typ !== "partner") || !id) return <Prazdne>Neznámý náhled.</Prazdne>;

  // má-li člověk účet, náhled ukáže všechno, co účet vidí (i druhou vazbu)
  const klic = typ === "investor" ? "investor_id" : typ === "klient" ? "klient_id" : "partner_id";
  const ucet = profily.find((p) => p[klic] === id);
  const vazby = ucet ?? { investor_id: typ === "investor" ? id : null, klient_id: typ === "klient" ? id : null, partner_id: typ === "partner" ? id : null };
  const data = portalZDb(db, vazby.investor_id, vazby.klient_id, vazby.partner_id ?? null);
  const osoby = osobyProfilu(vazby);
  const ukoly = db.ukoly.filter((u) => osoby.some((o) => patriOsobe(u, o)));
  const zpet = typ === "investor" ? `/investori/${id}` : typ === "klient" ? `/klienti/${id}` : `/partneri/${id}`;

  return (
    <div className="space-y-5">
      <Link to={zpet} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Zpět na detail</Link>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 px-4 py-2.5 text-sm">
        <Eye className="size-4 text-primary" />
        <span>Náhled – takto to vidí <b>{jmenoClena(data) || "?"}</b>{ucet ? ` (účet ${ucet.jmeno_uctu})` : " (zatím bez účtu)"}</span>
      </div>
      <div className="flex gap-1.5">
        {(["prehled", "ukoly"] as const).map((z) => (
          <button key={z} onClick={() => setZalozka(z)} className={cn("rounded-full border px-3 py-1.5 text-xs font-semibold", zalozka === z ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
            {z === "prehled" ? "Přehled" : "Úkoly"}
          </button>
        ))}
      </div>
      {zalozka === "prehled" ? <MujPrehled data={data} jenCteni /> : <MojeUkoly ukoly={ukoly} osoby={osoby} />}
    </div>
  );
}
