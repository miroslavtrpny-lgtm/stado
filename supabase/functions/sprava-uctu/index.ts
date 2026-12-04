// Edge Function „sprava-uctu“: admin zakládá a spravuje účty investorů, klientů a partnerů.
// Service klíč je jen tady na serveru (proměnná prostředí od Supabase), nikdy v prohlížeči.
import { createClient } from "npm:@supabase/supabase-js@2";

const POVOLENE = ["https://miroslavtrpny-lgtm.github.io", "http://localhost:5180"];
const DOMENA = "stado.local";
const REZERVOVANA = ["admin", "administrator", "spravce", "root"];

/** Lidská hláška pro porušení unikátnosti v profilech. */
function duplicita(zprava: string): string | null {
  if (!zprava.includes("duplicate")) return null;
  if (zprava.includes("jmeno_uctu")) return "Toto jméno už existuje.";
  return "Tento člověk už má jiný účet.";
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

Deno.serve(async (req) => {
  const h = cors(req);
  const odpoved = (stav: number, telo: Record<string, unknown>) =>
    new Response(JSON.stringify(telo), { status: stav, headers: { ...h, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return odpoved(405, { ok: false, chyba: "Jen POST" });

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // 1) je volající přihlášený admin?
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: kdo } = await sb.auth.getUser(jwt);
  if (!kdo?.user) return odpoved(401, { ok: false, chyba: "Nepřihlášen" });
  const { data: muj } = await sb.from("profily").select("role, aktivni").eq("user_id", kdo.user.id).maybeSingle();
  if (!muj || muj.role !== "admin" || !muj.aktivni) return odpoved(403, { ok: false, chyba: "Jen pro admina" });

  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const akce = String(b.akce ?? "");

  if (akce === "vytvorit") {
    const jmeno = String(b.jmeno ?? "").trim().toLowerCase();
    const heslo = String(b.heslo ?? "");
    const investor_id = (b.investor_id as string) || null;
    const klient_id = (b.klient_id as string) || null;
    const partner_id = (b.partner_id as string) || null;
    if (!/^[a-z0-9.-]{3,30}$/.test(jmeno)) return odpoved(400, { ok: false, chyba: "Jméno: 3–30 znaků, malá písmena, číslice, tečka, pomlčka." });
    if (REZERVOVANA.includes(jmeno)) return odpoved(400, { ok: false, chyba: "Toto jméno nejde použít, zvol jiné." });
    if (heslo.length < 8) return odpoved(400, { ok: false, chyba: "Heslo musí mít aspoň 8 znaků." });
    if ([investor_id, klient_id, partner_id].filter(Boolean).length !== 1) return odpoved(400, { ok: false, chyba: "Vyber jednoho investora, klienta nebo partnera." });
    const { data: nov, error } = await sb.auth.admin.createUser({ email: `${jmeno}@${DOMENA}`, password: heslo, email_confirm: true });
    if (error || !nov.user) {
      const m = (error?.message ?? "").toLowerCase();
      return odpoved(400, { ok: false, chyba: m.includes("already") ? "Toto jméno už existuje." : `Účet nejde založit: ${error?.message}` });
    }
    // role je vždy „clen“ – admina tato funkce nikdy nevytvoří
    const { error: e2 } = await sb.from("profily").insert({ user_id: nov.user.id, role: "clen", investor_id, klient_id, partner_id, jmeno_uctu: jmeno });
    if (e2) {
      await sb.auth.admin.deleteUser(nov.user.id);
      return odpoved(400, { ok: false, chyba: duplicita(e2.message) ?? e2.message });
    }
    return odpoved(200, { ok: true, user_id: nov.user.id });
  }

  // ostatní akce míří na existující účet člena (nikdy na admina)
  const user_id = String(b.user_id ?? "");
  const { data: cil } = await sb.from("profily").select("role").eq("user_id", user_id).maybeSingle();
  if (!cil) return odpoved(404, { ok: false, chyba: "Účet nenalezen" });
  if (cil.role !== "clen") return odpoved(403, { ok: false, chyba: "Účet admina se tu nemění" });

  if (akce === "zmenit_heslo") {
    const heslo = String(b.heslo ?? "");
    if (heslo.length < 8) return odpoved(400, { ok: false, chyba: "Heslo musí mít aspoň 8 znaků." });
    const { error } = await sb.auth.admin.updateUserById(user_id, { password: heslo });
    return error ? odpoved(400, { ok: false, chyba: error.message }) : odpoved(200, { ok: true });
  }
  if (akce === "aktivni") {
    const aktivni = !!b.aktivni;
    // nejdřív profil (ten hned zavře data přes RPC), pak přihlášení; když se druhý krok nepovede, profil vrátit
    const { error: e1 } = await sb.from("profily").update({ aktivni }).eq("user_id", user_id);
    if (e1) return odpoved(400, { ok: false, chyba: e1.message });
    const { error } = await sb.auth.admin.updateUserById(user_id, { ban_duration: aktivni ? "none" : "876000h" });
    if (error) {
      await sb.from("profily").update({ aktivni: !aktivni }).eq("user_id", user_id);
      return odpoved(400, { ok: false, chyba: error.message });
    }
    return odpoved(200, { ok: true });
  }
  if (akce === "propojit") {
    const zmena: Record<string, string> = {};
    if (b.investor_id) zmena.investor_id = String(b.investor_id);
    if (b.klient_id) zmena.klient_id = String(b.klient_id);
    if (b.partner_id) zmena.partner_id = String(b.partner_id);
    if (Object.keys(zmena).length !== 1) return odpoved(400, { ok: false, chyba: "Vyber jednoho investora, klienta nebo partnera." });
    const { error } = await sb.from("profily").update(zmena).eq("user_id", user_id);
    return error ? odpoved(400, { ok: false, chyba: duplicita(error.message) ?? error.message }) : odpoved(200, { ok: true });
  }
  if (akce === "smazat") {
    const { error } = await sb.auth.admin.deleteUser(user_id);
    return error ? odpoved(400, { ok: false, chyba: error.message }) : odpoved(200, { ok: true });
  }
  return odpoved(400, { ok: false, chyba: "Neznámá akce" });
});
