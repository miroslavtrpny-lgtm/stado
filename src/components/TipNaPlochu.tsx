// Tip na mobilu: přidat Stádo na plochu (pak se otevírá jako aplikace). Na Androidu rovnou tlačítko, na iPhonu návod.
import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const KLIC = "stado-tip-plocha";
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const naPlose = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const jeMobil = () => /iphone|ipad|ipod|android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent));
const jeIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent));

export function TipNaPlochu() {
  const [zavreno, setZavreno] = useState(() => {
    try { return localStorage.getItem(KLIC) === "1"; } catch { return false; }
  });
  const [instalace, setInstalace] = useState<InstallEvent | null>(null);

  useEffect(() => {
    const f = (e: Event) => { e.preventDefault(); setInstalace(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", f);
    return () => window.removeEventListener("beforeinstallprompt", f);
  }, []);

  if (zavreno || naPlose() || !jeMobil()) return null;
  const zavrit = () => {
    setZavreno(true);
    try { localStorage.setItem(KLIC, "1"); } catch { /* bez úložiště */ }
  };

  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
      <Download className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">Přidej si Stádo na plochu</div>
        {instalace ? (
          <Button size="sm" className="mt-2" onClick={async () => { await instalace.prompt(); await instalace.userChoice; setInstalace(null); zavrit(); }}>Přidat na plochu</Button>
        ) : jeIos() ? (
          <p className="text-muted-foreground">V Safari klepni dole na <Share className="inline size-3.5" /> <b>Sdílet</b> a pak <b>Přidat na plochu</b>. Pak se otevírá jako aplikace.</p>
        ) : (
          <p className="text-muted-foreground">V Chrome klepni na <b>⋮</b> vpravo nahoře a pak <b>Přidat na plochu</b> / <b>Nainstalovat aplikaci</b>.</p>
        )}
      </div>
      <button onClick={zavrit} className="rounded-md p-1 text-muted-foreground hover:bg-muted" aria-label="Zavřít tip"><X className="size-4" /></button>
    </div>
  );
}
