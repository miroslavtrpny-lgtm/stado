// Text pro Claude (vloží se do claude.ai / aplikace Claude – platí to stávající předplatné).
// Posílá jen jména a čísla. NIKDY rodná čísla, adresy, účty, telefony ani e-maily.
import { odhadBytu, bytFinancovani, bytNaklady, bytZisk, dnes, doporuceneTahy, doporuceni, kapitalFirmy, ziskFirmy, investorStav, jeAktivni, jmenoInvestora, jmenoKlienta, klientStav, klientskyFlip, nazevBytu } from "./calc";
import { jmenoPartnera, partnerStav } from "./partneri";
import { BYT_FAZE, INVESTOR_FAZE, UCEL_NAZEV, type DB } from "./types";

const k = (n: number | null | undefined) => (n == null ? "–" : Math.round(n).toLocaleString("cs-CZ") + " Kč");
const p = (n: number | null | undefined) => (n == null ? "–" : (n * 100).toLocaleString("cs-CZ", { maximumFractionDigits: 1 }) + " %");

export const OTAZKY = [
  { id: "volne", text: "Co mám teď udělat s volnými penězi investorů? Navrhni konkrétně, koho dát do kterého bytu a kolik." },
  { id: "plan", text: "Udělej mi plán na příští měsíc: co je nejdůležitější, co hlídat a co odložit." },
  { id: "klienti", text: "Jak nejlépe využít volné úvěry úvěrových klientů? Který byt by měl koupit kdo." },
  { id: "rizika", text: "Zhodnoť portfolio: kde vidíš rizika (koncentrace, končící období, dlouhé prodeje, přetažené rekonstrukce) a co s tím." },
  { id: "konec", text: "Kterým investorům končí období a co jim mám navrhnout (pokračovat / vyplatit)? Napiš i krátkou zprávu, kterou jim můžu poslat." },
] as const;

/** Text pro claude.ai: přehled dat + otázka. */
export function textProClaude(db: DB, otazka: string, bytId?: string): string {
  return `${kontextProClaude(db, bytId)}\n\nOTÁZKA: ${otazka}\n\nOdpověz stručně a konkrétně (jména, částky, pořadí kroků). Pokud ti něco v datech chybí nebo nesedí, řekni to.`;
}

/** Přehled všech dat (bez otázky) – pro claude.ai i pro Poradce v aplikaci. */
export function kontextProClaude(db: DB, bytId?: string): string {
  const d = dnes();
  const radky: string[] = [];
  radky.push(
    "Jsem správce kapitálu investorů. Flipujeme byty v severních Čechách (Ústí, Most, Litvínov, Krupka, Varnsdorf…).",
    "Pravidla:",
    "- Investoři posílají peníze firmě jako zápůjčku do společného poolu. Období je zpravidla 24 měsíců, ve smlouvě je předpokládaný roční výnos (cca 20 %).",
    "- Zisk z prodaného bytu se investorovi reinvestuje do poolu, vyplácí se na konci období. Pak buď pokračuje, nebo si vše vybere.",
    "- Podíl na zisku bytu = jeho částka v bytě ÷ všechny peníze v bytě. Co nepokryjí investoři, platí firma ze svého a bere z toho podíl na zisku.",
    "- Hlavní model: firma koupí byt levně, prodá ho úvěrovému klientovi dráž (marže firmy) – klient platí hypotékou. Pak se byt (dokud je rezerva pod odhadem z Vala – teď, nebo po rekonstrukci) prodá dalšímu klientovi; zisk se dělí: dohodnutá část prodávajícímu klientovi, zbytek firmě. Cíl: firma bere 30–40 % z každého bytu a využívá se co nejvíc schválených úvěrů klientů.",
    "- Investor může mít peníze „jen na byt“, „jen na rekonstrukci“ nebo „na obojí“.",
    "- Investora, kterému období končí do 150 dní, už do nového bytu nedávám (flip trvá cca půl roku).",
    "- Úvěroví klienti flipují s námi na vlastní hypotéku; bereme si 25 % ze zisku, 35 % když kupce najdeme my. Byt jednoho klienta lze prodat jinému klientovi s volným úvěrem.",
    `Dnešní datum: ${d}.`,
    "",
    "INVESTOŘI (jméno | fáze | účel peněz | kapitál v poolu | volné | v bytech | konec období | výnos dle smlouvy → skutečný p.a.):",
  );
  for (const i of db.investori) {
    const s = investorStav(i, db, d);
    const faze = INVESTOR_FAZE.find((f) => f.id === i.faze)?.nazev ?? i.faze;
    radky.push(`- ${jmenoInvestora(i)}${i.je_firma ? " (VLASTNÍ KAPITÁL FIRMY)" : ""} | ${faze} | ${UCEL_NAZEV[i.ucel]} | ${k(s.kapital)} | ${k(s.volne)} | ${k(s.alokovano)} | ${i.je_firma ? "–" : `${s.konec ?? "?"}${s.dnyDoKonce != null ? ` (za ${s.dnyDoKonce} dní)` : ""}`} | ${i.ocekavany_vynos ?? "–"} % → ${p(s.vynosPa)}${i.poznamky ? ` | pozn.: ${i.poznamky.replace(/\s+/g, " ").slice(0, 120)}` : ""}`);
  }
  if (!db.investori.length) radky.push("- (zatím žádní)");

  radky.push("", "BYTY (název | fáze | financování | kupní cena | náklady celkem vč. reko | rozpočet reko | pokryto | předpokl./skutečná prodejní | odhad Valo teď / po reko (rezerva) | zisk | podíly / rozdělení):");
  for (const b of db.byty) {
    const n = bytNaklady(b, db);
    const f = bytFinancovani(b, db);
    const z = bytZisk(b, db);
    const faze = BYT_FAZE.find((x) => x.id === b.faze)?.nazev ?? b.faze;
    const podily = [...f.poInvestorech.entries()].map(([id, c]) => {
      const inv = db.investori.find((x) => x.id === id);
      return `${inv ? jmenoInvestora(inv) : "?"} ${k(c)}`;
    }).join(", ");
    const klient = b.klient_id ? db.klienti.find((x) => x.id === b.klient_id) : null;
    const fin = b.financovani === "klient" ? `úvěrový klient ${klient ? jmenoKlienta(klient) : "?"} (poplatek ${b.kupce_nasla_firma ? 35 : 25} %${klientskyFlip(b, db).poplatek != null ? ` ≈ ${k(klientskyFlip(b, db).poplatek)}` : ""})` : "investoři";
    radky.push(`- ${nazevBytu(b)}${b.dispozice ? ` (${b.dispozice})` : ""}${b.id === bytId ? " ← TENTO BYT ŘEŠÍM" : ""} | ${faze}${b.faze_od ? ` od ${b.faze_od}` : ""} | ${fin} | ${k(b.kupni_cena)} | ${k(n.celkem)} | ${k(b.rozpocet_reko)} | ${b.financovani === "investori" ? `${k(f.celkem)}${n.celkem - f.celkem > 1000 ? ` (CHYBÍ ${k(n.celkem - f.celkem)})` : ""}` : "–"} | ${k(b.prodejni_cena ?? b.predpokladana_cena)} | ${k(b.odhad)} / ${k(b.odhad_po_reko)}${(() => { const o = odhadBytu(b, db); return o.rezerva != null ? ` (rezerva ${k(o.rezerva)})` : ""; })()} | ${z.zisk == null ? "–" : `${z.odhad ? "≈ " : ""}${k(z.zisk)}`} | ${b.vyplata_klientovi != null ? `klientovi ${k(b.vyplata_klientovi)}${b.vyplaceno_klientovi ? " (vyplaceno)" : " (k vyplacení)"}, zbytek firmě` : podily || "–"}`);
  }
  if (!db.byty.length) radky.push("- (zatím žádné)");

  radky.push("", "ÚVĚROVÍ KLIENTI (jméno | schválené úvěry | čeká se | využito | zbývá ze schválených | jednotlivé úvěry | rozjeté byty):");
  for (const c of db.klienti) {
    const s = klientStav(c, db);
    const uv = s.uvery.map((u) => `${k(u.castka)} ${u.banka ?? ""} [${u.stav === "schvalen" ? "schválen" : u.stav === "ceka" ? "čeká se" : "zamítnut"}]`.replace("  ", " ")).join("; ");
    radky.push(`- ${jmenoKlienta(c)} | ${k(s.vyse)} | ${k(s.ceka)} | ${k(s.vyuzito)} | ${k(s.zbyva)} | ${uv || "–"} | ${s.byty.filter(jeAktivni).map(nazevBytu).join(", ") || "žádné"}`);
  }
  if (!db.klienti.length) radky.push("- (zatím žádní)");

  const zf = ziskFirmy(db);
  const kf = kapitalFirmy(db);
  radky.push("", `K VYPLACENÍ KLIENTŮM (jejich podíly ze zisku): ${k(kf.kVyplaceni)}.`);
  radky.push("", `ZISK FIRMY: hotovo ${k(zf.realizovano)}, očekávaný z rozjetých ${k(zf.ocekavano)} (marže z bytů za peníze firmy + poplatky 25/35 % z flipů klientů).`);
  for (const r of zf.radky) radky.push(`- ${nazevBytu(r.byt)}: ${r.druh === "marze" ? "marže" : "poplatek"} ${k(r.castka)}${r.odhad ? " (odhad)" : ""}`);

  const tahy = doporuceneTahy(db);
  if (tahy.length) {
    radky.push("", "TAHY, KTERÉ NAVRHUJE APLIKACE (cíl marže 30–40 %, max. odhad banky):");
    for (const t of tahy) radky.push(`- ${t.text}`);
  }

  const dop = doporuceni(db, d);
  if (dop.length) {
    radky.push("", "UPOZORNĚNÍ, KTERÁ UŽ HLÁSÍ MOJE APLIKACE:");
    for (const x of dop) radky.push(`- [${x.uroven}] ${x.titulek}: ${x.text}`);
  }

  if (db.partneri.length) {
    radky.push("", "PARTNEŘI (jméno | firma | byty na jejich firmu | přivedení lidé | odměny celkem / vyplaceno / dlužíme):");
    for (const r of db.partneri) {
      const s = partnerStav(r, db);
      const lide = [...s.investori.map(jmenoInvestora), ...s.klienti.map(jmenoKlienta)].join(", ");
      radky.push(`- ${jmenoPartnera(r)} | ${r.nazev_firmy ?? "–"} | ${s.byty.map(nazevBytu).join(", ") || "–"} | ${lide || "–"} | ${k(s.celkem)} / ${k(s.vyplaceno)} / ${k(s.dluzime)}`);
    }
  }

  return radky.join("\n");
}
