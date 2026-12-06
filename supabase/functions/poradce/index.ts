// Edge Function „poradce“: chat s Claude Sonnet nad daty Stáda – jen pro přihlášeného admina.
// API klíč Anthropic je jen tady na serveru (Supabase → Edge Functions → Secrets: ANTHROPIC_API_KEY), nikdy v prohlížeči.
// Data (přehled bez rodných čísel, účtů a kontaktů) posílá aplikace; tady se jen ověří admin a zavolá Claude.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

export const MODEL = "claude-sonnet-5-5";
const POVOLENE = ["https://miroslavtrpny-lgtm.github.io", "http://localhost:5180"];
const MAX_KONTEXT = 300_000; // znaků
const MAX_ZPRAV = 20;
const MAX_ZPRAVA = 8_000;

const SYSTEM = `Jsi Poradce ve Stádu – interní aplikaci správce kapitálu investorů, který flipuje byty v severních Čechách.
Mluvíš jen se správcem (adminem). Níže máš aktuální přehled jeho dat: investoři, byty, úvěroví klienti, partneři, zisky a upozornění aplikace.

Jak odpovídat:
- Odpovídej jazykem, kterým se správce ptá (slovensky nebo česky).
- Stručně a konkrétně: jména, částky v Kč, pořadí kroků. Krátké odstavce, odrážky „- “, důležité **tučně**. Žádné tabulky.
- Vycházej jen z dat níže a z pravidel v nich. Čísla si nevymýšlej; když něco v datech chybí nebo nesedí, řekni to a napiš, co doplnit.
- Data v aplikaci sám neměníš. Když je potřeba něco upravit, napiš, kde to v aplikaci udělá (Klienti → Investoři / Úvěry / Partneři, Byty → Seznam / Obchody / Nástěnka, Úkoly).
- Když tě požádá o zprávu pro investora nebo klienta, napiš ji česky, lidsky a krátce.`;

export interface Zavislosti {
  jeAdmin(jwt: string): Promise<boolean>;
  /** null = chybí API klíč */
  claude: { create(p: Anthropic.Beta.MessageCreateParamsNonStreaming): Promise<unknown> } | null;
}

type ApiZprava = { role: "user" | "assistant"; content: string };

function overPozadavek(b: unknown): { kontext: string; zpravy: ApiZprava[] } | { chyba: string } {
  const o = (b ?? {}) as { kontext?: unknown; zpravy?: unknown };
  if (typeof o.kontext !== "string" || !o.kontext.trim() || o.kontext.length > MAX_KONTEXT) return { chyba: "Chybí data aplikace." };
  if (!Array.isArray(o.zpravy) || !o.zpravy.length || o.zpravy.length > MAX_ZPRAV) return { chyba: "Chybí otázka." };
  const zpravy: ApiZprava[] = [];
  for (const z of o.zpravy as { role?: unknown; content?: unknown }[]) {
    if ((z?.role !== "user" && z?.role !== "assistant") || typeof z.content !== "string" || !z.content.trim()) return { chyba: "Špatný formát zprávy." };
    if (z.content.length > MAX_ZPRAVA) return { chyba: "Zpráva je moc dlouhá." };
    zpravy.push({ role: z.role, content: z.content });
  }
  if (zpravy[0].role !== "user" || zpravy.at(-1)!.role !== "user") return { chyba: "Konverzace musí začínat i končit otázkou." };
  return { kontext: o.kontext, zpravy };
}

function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": POVOLENE.includes(o) ? o : POVOLENE[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

function chybaClaude(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "API klíč Anthropic je neplatný – zkontroluj ho v Supabase (Secrets).";
  if (e instanceof Anthropic.PermissionDeniedError) return "API klíč nemá přístup k modelu.";
  if (e instanceof Anthropic.RateLimitError) return "Moc dotazů najednou – zkus to za chvíli.";
  if (e instanceof Anthropic.BadRequestError) return `Claude požadavek odmítl: ${e.message}`; // např. došel kredit
  if (e instanceof Anthropic.APIError) return `Claude teď neodpovídá (${e.status ?? "?"}) – zkus to za chvíli.`;
  return "Claude teď neodpovídá – zkus to za chvíli.";
}

export async function obsluha(req: Request, deps: Zavislosti): Promise<Response> {
  const h = cors(req);
  const odpoved = (stav: number, telo: Record<string, unknown>) =>
    new Response(JSON.stringify(telo), { status: stav, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return odpoved(405, { ok: false, chyba: "Jen POST" });

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt || !(await deps.jeAdmin(jwt))) return odpoved(403, { ok: false, chyba: "Poradce je jen pro admina." });
  if (!deps.claude) return odpoved(503, { ok: false, chyba: "Poradce ještě není zapnutý – chybí API klíč Anthropic v Supabase (Secrets → ANTHROPIC_API_KEY)." });

  const p = overPozadavek(await req.json().catch(() => null));
  if ("chyba" in p) return odpoved(400, { ok: false, chyba: p.chyba });

  try {
    const msg = (await deps.claude.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // když Sonnet odmítne, zkusí to sám jiný model (vybírá Anthropic podle důvodu)
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: [
        { type: "text", text: SYSTEM },
        // data jsou při stejném stavu aplikace pořád stejná → v cache (další otázky jsou levnější)
        { type: "text", text: `DATA ZE STÁDA:\n${p.kontext}`, cache_control: { type: "ephemeral" } },
      ],
      messages: p.zpravy,
    })) as { stop_reason?: string; content?: { type: string; text?: string }[] };

    if (msg.stop_reason === "refusal") return odpoved(200, { ok: true, text: "Na tohle ti bohužel odpovědět nemůžu. Zkus otázku položit jinak." });
    let text = (msg.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
    if (msg.stop_reason === "max_tokens") text += "\n\n(Odpověď byla moc dlouhá a je zkrácená.)";
    return odpoved(200, { ok: true, text: text || "Nemám k tomu co dodat – zkus otázku upřesnit." });
  } catch (e) {
    console.error("poradce:", e);
    return odpoved(502, { ok: false, chyba: chybaClaude(e) });
  }
}

if (import.meta.main) {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const klic = Deno.env.get("ANTHROPIC_API_KEY");
  const client = klic ? new Anthropic({ apiKey: klic }) : null;
  const deps: Zavislosti = {
    jeAdmin: async (jwt) => {
      const { data: kdo } = await sb.auth.getUser(jwt);
      if (!kdo?.user) return false;
      const { data: muj } = await sb.from("profily").select("role, aktivni").eq("user_id", kdo.user.id).maybeSingle();
      return !!muj && muj.role === "admin" && !!muj.aktivni;
    },
    claude: client ? { create: (p) => client.beta.messages.create(p) } : null,
  };
  Deno.serve((req) => obsluha(req, deps));
}
