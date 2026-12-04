import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Building2, KanbanSquare, LayoutDashboard, LogOut, RotateCcw, Users, Landmark, Trophy, ArrowLeftRight, ListChecks, Handshake, Menu } from "lucide-react";
import { TipNaPlochu } from "@/components/TipNaPlochu";
import { cn } from "@/lib/utils";
import { DEMO, odhlasit, resetDemo } from "@/lib/db";
import { useStore } from "@/lib/store";

// vice = na mobilu schované pod „Více“ (dole je místo jen na 6 položek)
const NAV = [
  { to: "/", label: "Přehled", icon: LayoutDashboard, end: true },
  { to: "/obchody", label: "Obchody", icon: ArrowLeftRight },
  { to: "/nastenka", label: "Nástěnka", icon: KanbanSquare, vice: true },
  { to: "/investori", label: "Investoři", icon: Users },
  { to: "/byty", label: "Byty", icon: Building2, vice: true },
  { to: "/klienti", label: "Úvěroví klienti", short: "Klienti", icon: Landmark },
  { to: "/partneri", label: "Partneři", icon: Handshake, vice: true },
  { to: "/ukoly", label: "Úkoly", icon: ListChecks },
  { to: "/dostihy", label: "Dostihy", icon: Trophy },
];
const DOLE = NAV.filter((n) => !n.vice);
const VICE = NAV.filter((n) => n.vice);

export function Logo() {
  return (
    <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
      <svg viewBox="0 0 64 64" className="size-6" fill="none" stroke="currentColor" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 40 L32 18 L50 40 M20 34 V48 H44 V34" />
      </svg>
    </div>
  );
}

export default function Layout({ onLogout }: { onLogout: () => void }) {
  const nav = useNavigate();
  const { obnovit, chybaNacteni } = useStore();
  const { pathname } = useLocation();
  const [vice, setVice] = useState(false);
  useEffect(() => setVice(false), [pathname]);
  const viceAktivni = VICE.some((n) => pathname.startsWith(n.to));
  const logout = async () => {
    await odhlasit();
    onLogout();
    nav("/");
  };

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-card px-3 py-4 md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <Logo />
          <div>
            <div className="font-semibold leading-tight">Stádo</div>
            <div className="text-[11px] text-muted-foreground">Kapitál investorů</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground", isActive && "bg-accent text-accent-foreground")}>
              <n.icon className="size-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        {chybaNacteni && (
          <div className="flex items-center justify-center gap-3 border-b bg-bad/10 px-4 py-2 text-sm font-medium text-bad">
            <span>Data se nepodařilo načíst: {chybaNacteni}</span>
            <button onClick={() => void obnovit()} className="rounded-md border border-bad/40 px-2 py-0.5 text-xs font-semibold hover:bg-bad/10">Zkusit znovu</button>
          </div>
        )}
        {DEMO && (
          <button onClick={async () => { resetDemo(); await obnovit(); }} className="mb-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted">
            <RotateCcw className="size-3.5" /> Obnovit ukázková data
          </button>
        )}
        <button onClick={logout} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
          <LogOut className="size-4" /> Odhlásit
        </button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b bg-card/90 px-4 py-2.5 backdrop-blur md:hidden">
          <div className="flex items-center gap-2">
            <Logo />
            <span className="font-semibold">Stádo</span>
          </div>
          <button onClick={logout} className="rounded-lg p-2 text-muted-foreground" aria-label="Odhlásit"><LogOut className="size-4" /></button>
        </header>
        {DEMO && (
          <div className="border-b bg-warn/10 px-4 py-1.5 text-center text-xs text-warn">
            Demo režim – ukázková data uložená jen v tomto prohlížeči. Po napojení Supabase poběží ostrá databáze.
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
          <TipNaPlochu />
          <Outlet />
        </main>
      </div>

      {vice && <button className="fixed inset-0 z-30 bg-black/20 md:hidden" aria-label="Zavřít menu" onClick={() => setVice(false)} />}
      {vice && (
        <div className="fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] z-40 grid grid-cols-3 gap-1 rounded-2xl border bg-card p-2 shadow-lg md:hidden">
          {VICE.map((n) => (
            <NavLink key={n.to} to={n.to} onClick={() => setVice(false)} className={({ isActive }) => cn("flex flex-col items-center gap-1 rounded-xl py-3 text-xs font-medium text-muted-foreground hover:bg-muted", isActive && "bg-accent text-accent-foreground")}>
              <n.icon className="size-5" />
              {n.label}
            </NavLink>
          ))}
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-7 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {DOLE.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex min-w-0 flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-muted-foreground", isActive && "text-primary")}>
            <n.icon className="size-5" />
            <span className="max-w-full truncate px-0.5">{n.short ?? n.label}</span>
          </NavLink>
        ))}
        <button onClick={() => setVice((x) => !x)} aria-expanded={vice} className={cn("flex min-w-0 flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-muted-foreground", (vice || viceAktivni) && "text-primary")}>
          <Menu className="size-5" />
          Více
        </button>
      </nav>
    </div>
  );
}
