-- Stádo – databázové schéma pro Supabase.
-- Spusť jednou v Supabase → SQL Editor → New query → vložit → Run.
-- Přístup má jen přihlášený uživatel (účet založíš v Authentication → Users → Add user).

create extension if not exists pgcrypto;

create table if not exists investori (
  id uuid primary key default gen_random_uuid(),
  je_firma boolean not null default false,
  typ text not null default 'fo' check (typ in ('fo','po')),
  titul text,
  jmeno text not null default '',
  prijmeni text not null default '',
  nazev_firmy text,
  ico text,
  dic text,
  rodne_cislo text,
  datum_narozeni date,
  cislo_op text,
  ulice text,
  mesto text,
  psc text,
  email text,
  telefon text,
  cislo_uctu text,
  cislo_smlouvy text,
  datum_smlouvy date,
  ocekavany_vynos numeric,
  delka_mesice int not null default 24,
  ucel text not null default 'oboje' check (ucel in ('byt','reko','oboje')),
  faze text not null default 'novy',
  stitky text[] not null default '{}',
  poznamky text,
  created_at timestamptz not null default now()
);

create table if not exists pohyby (
  id uuid primary key default gen_random_uuid(),
  investor_id uuid not null references investori(id) on delete cascade,
  datum date not null default current_date,
  typ text not null check (typ in ('vklad','vyber','vyplata')),
  castka numeric not null check (castka >= 0),
  poznamka text,
  created_at timestamptz not null default now()
);

create table if not exists klienti (
  id uuid primary key default gen_random_uuid(),
  jmeno text not null default '',
  prijmeni text not null default '',
  rodne_cislo text,
  datum_narozeni date,
  ulice text,
  mesto text,
  psc text,
  email text,
  telefon text,
  banka text,
  vyse_uveru numeric,
  datum_schvaleni date,
  faze text not null default 'novy',
  stitky text[] not null default '{}',
  poznamky text,
  created_at timestamptz not null default now()
);

create table if not exists byty (
  id uuid primary key default gen_random_uuid(),
  nazev text,
  adresa text,
  mesto text,
  dispozice text,
  faze text not null default 'hledani',
  faze_od date default current_date,
  financovani text not null default 'investori' check (financovani in ('investori','klient')),
  klient_id uuid references klienti(id) on delete set null,
  kupce_nasla_firma boolean not null default false,
  kupni_cena numeric,
  ostatni_naklady numeric,
  rozpocet_reko numeric,
  predpokladana_cena numeric,
  prodejni_cena numeric,
  datum_koupe date,
  datum_prodeje date,
  stitky text[] not null default '{}',
  poznamky text,
  created_at timestamptz not null default now()
);

create table if not exists naklady (
  id uuid primary key default gen_random_uuid(),
  byt_id uuid not null references byty(id) on delete cascade,
  popis text not null default '',
  castka numeric not null,
  datum date,
  dodavatel text,
  created_at timestamptz not null default now()
);

create table if not exists alokace (
  id uuid primary key default gen_random_uuid(),
  byt_id uuid not null references byty(id) on delete cascade,
  investor_id uuid not null references investori(id) on delete cascade,
  castka numeric not null check (castka > 0),
  ucel text not null default 'byt' check (ucel in ('byt','reko')),
  datum date default current_date,
  created_at timestamptz not null default now()
);

-- Bezpečnost: bez přihlášení nikdo nic nevidí.
do $$
declare t text;
begin
  foreach t in array array['investori','pohyby','klienti','byty','naklady','alokace'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "prihlaseny" on %I', t);
    execute format('create policy "prihlaseny" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Práva pro API (projekt má vypnuté automatické zpřístupnění tabulek): jen přihlášený uživatel.
grant usage on schema public to authenticated;
grant select, insert, update, delete on investori, pohyby, klienti, byty, naklady, alokace to authenticated;
revoke all on investori, pohyby, klienti, byty, naklady, alokace from anon;

-- Keepalive (GitHub Actions každé 3 dni) – nečte žádná data, jen udrží projekt vzhůru.
create or replace function public.ping() returns int language sql stable as $$ select 1 $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- v1.1: vzhled koně v Dostizích
alter table investori add column if not exists kun text;

-- v1.2: víc úvěrů na klienta se stavem (čeká se / schválen / zamítnut) + kůň pro klienty
create table if not exists uvery (
  id uuid primary key default gen_random_uuid(),
  klient_id uuid not null references klienti(id) on delete cascade,
  banka text,
  castka numeric not null check (castka >= 0),
  stav text not null default 'ceka' check (stav in ('ceka','schvalen','zamitnut')),
  datum date,
  poznamka text,
  created_at timestamptz not null default now()
);
alter table uvery enable row level security;
drop policy if exists "prihlaseny" on uvery;
create policy "prihlaseny" on uvery for all to authenticated using (true) with check (true);
grant select, insert, update, delete on uvery to authenticated;
revoke all on uvery from anon;
alter table klienti add column if not exists kun text;

-- v1.3: obchody s klienty – odhad banky, rozdělení zisku při prodeji, řetěz bytů
alter table byty add column if not exists odhad numeric;
alter table byty add column if not exists vyplata_klientovi numeric;
alter table byty add column if not exists vyplaceno_klientovi boolean not null default false;
alter table byty add column if not exists predchozi_id uuid references byty(id) on delete set null;

-- v1.4: odhad po rekonstrukci (Valo)
alter table byty add column if not exists odhad_po_reko numeric;

-- v1.5: historie prodejů (krok zpět)
create table if not exists historie (
  id uuid primary key default gen_random_uuid(),
  typ text not null,
  data jsonb not null,
  vraceno boolean not null default false,
  created_at timestamptz not null default now()
);
alter table historie enable row level security;
drop policy if exists "prihlaseny" on historie;
create policy "prihlaseny" on historie for all to authenticated using (true) with check (true);
grant select, insert, update, delete on historie to authenticated;
revoke all on historie from anon;

-- v1.6: viz supabase/v1.6-ucty.sql (účty, úkoly, role, RLS jen admin, RPC portálu)
-- v1.6.2: viz supabase/v1.6.2-mazani.sql (smazání osoby s účtem → odpojit / smazat i přihlášení)
-- v1.7: viz supabase/v1.7-partneri.sql (partneři, odměny, účty a úkoly partnerů)
