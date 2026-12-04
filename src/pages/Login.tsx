import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEMO, prihlasit } from "@/lib/db";
import { Logo } from "@/components/Layout";

export default function Login({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState("");
  const [heslo, setHeslo] = useState("");
  const [chyba, setChyba] = useState<string | null>(null);
  const [nacita, setNacita] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNacita(true);
    const err = await prihlasit(email.trim(), heslo);
    setNacita(false);
    if (err) setChyba(err);
    else onLogin();
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <div className="text-lg font-semibold">Stádo</div>
            <div className="text-xs text-muted-foreground">Správa kapitálu investorů</div>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail nebo uživatelské jméno</Label>
          <Input id="email" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="heslo">Heslo</Label>
          <Input id="heslo" type="password" autoComplete="current-password" value={heslo} onChange={(e) => setHeslo(e.target.value)} required />
        </div>
        {chyba && <p className="text-sm text-bad">{chyba}</p>}
        <Button type="submit" className="w-full" disabled={nacita}>{nacita ? "Přihlašuji…" : "Přihlásit se"}</Button>
        {DEMO && <p className="text-center text-xs text-muted-foreground">Demo režim: zadej cokoli. Data jsou jen v tomto prohlížeči.</p>}
      </form>
    </div>
  );
}
