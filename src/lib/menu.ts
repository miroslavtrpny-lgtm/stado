// Menu admina: jen 5 sekcí. Sekce s víc kartami má nahoře přepínač (Klienti: investoři / úvěry / partneři).
import { Building2, LayoutDashboard, ListChecks, Trophy, Users, type LucideIcon } from "lucide-react";

export interface Karta { to: string; label: string }
export interface Skupina { label: string; icon: LucideIcon; karty: Karta[] }

export const MENU: Skupina[] = [
  { label: "Přehled", icon: LayoutDashboard, karty: [{ to: "/", label: "Přehled" }] },
  { label: "Klienti", icon: Users, karty: [{ to: "/investori", label: "Investoři" }, { to: "/klienti", label: "Úvěry" }, { to: "/partneri", label: "Partneři" }] },
  { label: "Byty", icon: Building2, karty: [{ to: "/byty", label: "Seznam" }, { to: "/obchody", label: "Obchody" }, { to: "/nastenka", label: "Nástěnka" }] },
  { label: "Úkoly", icon: ListChecks, karty: [{ to: "/ukoly", label: "Úkoly" }] },
  { label: "Dostihy", icon: Trophy, karty: [{ to: "/dostihy", label: "Dostihy" }] },
];

const patri = (k: Karta, path: string) => (k.to === "/" ? path === "/" : path === k.to || path.startsWith(k.to + "/"));

export function aktivniSkupina(path: string): Skupina | null {
  return MENU.find((s) => s.karty.some((k) => patri(k, path))) ?? null;
}

export function prepinacPro(path: string): Skupina | null {
  return MENU.find((s) => s.karty.length > 1 && s.karty.some((k) => k.to === path)) ?? null;
}
