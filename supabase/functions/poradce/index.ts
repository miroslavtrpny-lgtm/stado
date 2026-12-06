// Edge Function „poradce“: chat s Claude Sonnet nad daty Stáda – jen pro přihlášeného admina.
// Spuštění serveru; logika je v obsluha.ts. API klíč: Supabase → Edge Functions → Secrets → ANTHROPIC_API_KEY.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";
import { obsluha, type Zavislosti } from "./obsluha.ts";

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
