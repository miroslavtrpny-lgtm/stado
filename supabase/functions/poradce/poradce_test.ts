// deno test supabase/functions/poradce/ – testy bez skutečného volání Claude (nic se neplatí)
import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { MODEL, obsluha, type Zavislosti } from "./obsluha.ts";

const pozadavek = (telo: unknown, jwt = "token") =>
  new Request("https://x/functions/v1/poradce", {
    method: "POST",
    headers: { Authorization: `Bearer ${jwt}`, Origin: "http://localhost:5180", "Content-Type": "application/json" },
    body: JSON.stringify(telo),
  });

const dobre = { kontext: "INVESTOŘI: Iva Malá volné 500 000 Kč", zpravy: [{ role: "user", content: "Kdo má volné peníze?" }] };

function falesny(odpoved: Record<string, unknown>, admin = true) {
  const volani: Record<string, unknown>[] = [];
  const deps: Zavislosti = {
    jeAdmin: async (jwt) => admin && jwt === "token",
    claude: { create: async (p) => { volani.push(p as unknown as Record<string, unknown>); return odpoved; } },
  };
  return { deps, volani };
}

Deno.test("cizí nebo nepřihlášený nedostane odpověď a Claude se nevolá", async () => {
  const { deps, volani } = falesny({}, false);
  const r = await obsluha(pozadavek(dobre), deps);
  assertEquals(r.status, 403);
  assertEquals(volani.length, 0);
});

Deno.test("bez API klíče srozumitelná hláška", async () => {
  const { deps } = falesny({});
  const r = await obsluha(pozadavek(dobre), { ...deps, claude: null });
  assertEquals(r.status, 503);
  assertStringIncludes((await r.json()).chyba, "API klíč");
});

Deno.test("špatný požadavek se odmítne", async () => {
  const { deps, volani } = falesny({});
  for (const telo of [{}, { kontext: "x", zpravy: [] }, { kontext: "x", zpravy: [{ role: "assistant", content: "a" }] }, { kontext: "x", zpravy: [{ role: "user", content: "x".repeat(9000) }] }]) {
    assertEquals((await obsluha(pozadavek(telo), deps)).status, 400);
  }
  assertEquals(volani.length, 0);
});

Deno.test("volá Sonnet s daty v systému (cache) a vrátí text", async () => {
  const { deps, volani } = falesny({ stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "Iva Malá má 500 000 Kč." }] });
  const r = await obsluha(pozadavek(dobre), deps);
  assertEquals(r.status, 200);
  assertEquals(await r.json(), { ok: true, text: "Iva Malá má 500 000 Kč." });
  const p = volani[0];
  assertEquals(p.model, MODEL);
  assertEquals(MODEL, "claude-sonnet-5-5");
  assertEquals(p.messages, dobre.zpravy);
  const system = p.system as { text: string; cache_control?: unknown }[];
  assertStringIncludes(system.at(-1)!.text, "Iva Malá volné 500 000 Kč");
  assert(system.at(-1)!.cache_control, "data mají být v cache");
});

Deno.test("odmítnutí modelu = lidská hláška místo prázdna", async () => {
  const { deps } = falesny({ stop_reason: "refusal", content: [] });
  const j = await (await obsluha(pozadavek(dobre), deps)).json();
  assertEquals(j.ok, true);
  assertStringIncludes(j.text, "nemůžu");
});
