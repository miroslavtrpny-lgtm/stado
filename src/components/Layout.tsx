import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Building2, KanbanSquare, LayoutDashboard, LogOut, RotateCcw, Users, Landmark, Trophy, ArrowLeftRight, ListChecks } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO, odhlasit, resetDemo } from "@/lib/db";
import { useStore } from "@/lib/store";

const NAV = [
  { to: "/", label: "Přehled", icon: LayoutDashboard, end: true },
  { to: "/obchody", label: "Obchody", icon: ArrowLeftRight },
  { to: "/nastenka", label: "Nástěnka", icon: KanbanSquare },
  { to: "/investori", label: "Investoři", icon: Users },
  { to: "/byty", label: "Byty", icon: Building2, jenPc: true },
  { to: "/klienti", label: "Úvěroví klienti", short: "Klienti", icon: Landmark },
  { to: "/ukoly", label: "Úkoly", icon: ListChecks },
  { to: "/dostihy", label: "Dostihy", icon: Trophy, jenPc: true },
];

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
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {NAV.filter((n) => !("jenPc" in n)).map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn("flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium text-muted-foreground", isActive && "text-primary")}>
            <n.icon className="size-5" />
            {n.short ?? n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
