# Stádo – správa kapitálu investorov

Interná webová aplikácia (čeština v UI): investori (pool, zápůjčky, 2-ročné obdobie), byty (fázy, rekonštrukcia, rozdelenie zisku podľa podielu), úveroví klienti (poplatok 25 % / 35 %), nástenka s presúvaním, prehľad a výpis pre investora do PDF.

## Lokálne

```bash
npm install
npm run dev      # http://localhost:5180
npm test         # testy výpočtov (src/lib/calc.test.ts)
```

Bez súboru `.env` beží **demo režim**: ukážkové dáta sa ukladajú len v prehliadači a prihlásenie prijme čokoľvek.

## Ostrá prevádzka – zadarmo, ako Fundly (GitHub Pages + Supabase)

**Beží na:** https://miroslavtrpny-lgtm.github.io/stado/ · GitHub `miroslavtrpny-lgtm/stado` · Supabase projekt `stado` (org Stado, Frankfurt). Úplne oddelené od Fundly. Push cez SSH alias `github-stado`.

Postup založenia (už hotový):

1. **Supabase** → New project, región **Frankfurt (EU)**, plán Free.
2. SQL Editor → vlož obsah `supabase/schema.sql` → Run.
3. Authentication → Sign In / Providers → **vypni „Allow new users to sign up“**. Potom Users → Add user → tvoj e-mail a heslo (zaškrtni Auto Confirm).
4. Project Settings → API → skopíruj `Project URL` a `anon public` kľúč.
5. **GitHub** → nový repozitár `stado` → nahraj tento priečinok (vetva `main`).
6. V repozitári: Settings → Pages → Source: **GitHub Actions**.
7. Settings → Secrets and variables → Actions → záložka **Variables** → pridaj `VITE_SUPABASE_URL` a `VITE_SUPABASE_ANON_KEY`.
8. Actions → „Nasadenie na GitHub Pages“ → Run workflow. Adresa bude `https://<účet>.github.io/stado/`.

`anon` kľúč nie je tajný, pretože dáta chráni prihlásenie a RLS v databáze. Workflow `keepalive` každé 3 dni pingne Supabase, aby projekt zadarmo neuspal.

Všetky výpočty sú v `src/lib/calc.ts`. Dátový model je v `src/lib/types.ts` a zodpovedá tabuľkám v `supabase/schema.sql`.
