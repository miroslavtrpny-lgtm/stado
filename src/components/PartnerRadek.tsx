// Řádek „Přivedl partner / Na firmu partnera“ v detailu investora, klienta a bytu (odkaz na partnera).
import { Link } from "react-router-dom";
import { Radek } from "@/components/common";
import { jmenoPartnera } from "@/lib/partneri";
import { useStore } from "@/lib/store";

export function PartnerRadek({ partnerId, label }: { partnerId: string | null | undefined; label: string }) {
  const { db } = useStore();
  const p = partnerId ? db.partneri.find((x) => x.id === partnerId) : null;
  if (!p) return null;
  return <Radek label={label}><Link to={`/partneri/${p.id}`} className="text-primary hover:underline">{jmenoPartnera(p)}</Link></Radek>;
}
