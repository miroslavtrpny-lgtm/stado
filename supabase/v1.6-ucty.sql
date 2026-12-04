-- v1.6: účty pro investory a klienty, úkoly, role a zámek (RLS: vše jen admin, člen jen přes RPC)
begin;

create table if not exists profily (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','clen')),
  investor_id uuid unique references investori(id) on delete cascade,
  klient_id uuid unique references klienti(id) on delete cascade,
  jmeno_uctu text not null unique,
  aktivni boolean not null default true,
  created_at timestamptz not null default now(),
  check (role = 'admin' or investor_id is not null or klient_id is not null)
);

create table if not exists ukoly (
  id uuid primary key default gen_random_uuid(),
  nazev text not null,
  popis text,
  investor_id uuid references investori(id) on delete cascade,
  klient_id uuid references klienti(id) on delete cascade,
  termin date,
  body int not null default 10 check (body >= 0),
  stav text not null default 'otevreno' check (stav in ('otevreno','odevzdano','splneno','vraceno')),
  odevzdano_at timestamptz,
  poznamka_resitele text,
  potvrzeno_at timestamptz,
  ziskane_body int,
  poznamka_admina text,
  created_at timestamptz not null default now(),
  check ((investor_id is null) <> (klient_id is null))
);

create table if not exists nastaveni (
  id uuid primary key default gen_random_uuid(),
  klic text not null unique,
  hodnota text not null,
  created_at timestamptz not null default now()
);
insert into nastaveni (klic, hodnota) values ('kc_za_bod', '10000') on conflict (klic) do nothing;

-- dnešní jediný uživatel = admin
insert into profily (user_id, role, jmeno_uctu)
select id, 'admin', 'admin' from auth.users where email not like '%@stado.local' order by created_at limit 1
on conflict (user_id) do nothing;

-- pomocné funkce (security definer, aby nečetly přes RLS)
create or replace function je_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profily where user_id = auth.uid() and role = 'admin' and aktivni);
$$;
create or replace function moje_investor_id() returns uuid language sql stable security definer set search_path = public as $$
  select investor_id from profily where user_id = auth.uid() and aktivni;
$$;
create or replace function moje_klient_id() returns uuid language sql stable security definer set search_path = public as $$
  select klient_id from profily where user_id = auth.uid() and aktivni;
$$;

-- zámek: všechny tabulky jen pro admina
do $$
declare t text;
begin
  foreach t in array array['investori','pohyby','klienti','byty','naklady','alokace','uvery','historie','ukoly','nastaveni','profily'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "prihlaseny" on %I', t);
    execute format('drop policy if exists "admin" on %I', t);
    execute format('create policy "admin" on %I for all to authenticated using (je_admin()) with check (je_admin())', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('revoke all on %I from anon', t);
  end loop;
end $$;
drop policy if exists "vlastni" on profily;
create policy "vlastni" on profily for select to authenticated using (user_id = auth.uid());

-- portál: data jednoho člověka, jen fakta (bez odhadů, poznámek, štítků, dodavatelů)
create or replace function moje_data() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  inv uuid := moje_investor_id();
  kl uuid := moje_klient_id();
begin
  if inv is null and kl is null then return null; end if;
  return jsonb_build_object(
    'investor', (select to_jsonb(i) - 'poznamky' - 'stitky' from investori i where i.id = inv),
    'klient', (select to_jsonb(k) - 'poznamky' - 'stitky' from klienti k where k.id = kl),
    'pohyby', coalesce((select jsonb_agg(to_jsonb(p) - 'poznamka' order by p.datum) from pohyby p where p.investor_id = inv), '[]'::jsonb),
    'uvery', coalesce((select jsonb_agg(to_jsonb(u) - 'poznamka' order by u.created_at) from uvery u where u.klient_id = kl), '[]'::jsonb),
    'byty', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id, 'nazev', b.nazev, 'adresa', b.adresa, 'mesto', b.mesto, 'dispozice', b.dispozice,
        'faze', b.faze, 'financovani', b.financovani, 'kupni_cena', b.kupni_cena, 'ostatni_naklady', b.ostatni_naklady,
        'reko_celkem', x.reko,
        'prodejni_cena', case when b.faze = 'prodano' then b.prodejni_cena end,
        'datum_koupe', b.datum_koupe,
        'datum_prodeje', case when b.faze = 'prodano' then b.datum_prodeje end,
        'moje_castka', x.moje,
        'ostatni_castka', case when x.moje > 0 then greatest(x.financovano, coalesce(b.kupni_cena,0) + coalesce(b.ostatni_naklady,0) + x.reko) - x.moje else 0 end,
        'kupce_nasla_firma', b.kupce_nasla_firma,
        'vyplata_klientovi', b.vyplata_klientovi,
        'vyplaceno_klientovi', coalesce(b.vyplaceno_klientovi, false)
      ) order by b.created_at)
      from byty b
      cross join lateral (
        select
          coalesce((select sum(n.castka) from naklady n where n.byt_id = b.id), 0) as reko,
          coalesce((select sum(a.castka) from alokace a where a.byt_id = b.id and a.investor_id = inv), 0) as moje,
          coalesce((select sum(a.castka) from alokace a where a.byt_id = b.id), 0) as financovano
      ) x
      where (inv is not null and exists (select 1 from alokace a where a.byt_id = b.id and a.investor_id = inv))
         or (kl is not null and b.financovani = 'klient' and b.klient_id = kl)
    ), '[]'::jsonb)
  );
end $$;

create or replace function moje_ukoly() returns setof ukoly language sql stable security definer set search_path = public as $$
  select * from ukoly
  where (investor_id is not null and investor_id = moje_investor_id()) or (klient_id is not null and klient_id = moje_klient_id())
  order by coalesce(termin, '9999-12-31'), created_at;
$$;

create or replace function odevzdat_ukol(p_id uuid, p_poznamka text) returns void language plpgsql security definer set search_path = public as $$
begin
  update ukoly set stav = 'odevzdano', odevzdano_at = now(), poznamka_resitele = p_poznamka
  where id = p_id and stav in ('otevreno','vraceno')
    and ((investor_id is not null and investor_id = moje_investor_id()) or (klient_id is not null and klient_id = moje_klient_id()));
  if not found then raise exception 'Úkol nenalezen nebo už odevzdán'; end if;
end $$;

revoke all on function moje_data(), moje_ukoly(), odevzdat_ukol(uuid, text), je_admin(), moje_investor_id(), moje_klient_id() from public, anon;
grant execute on function moje_data(), moje_ukoly(), odevzdat_ukol(uuid, text), je_admin(), moje_investor_id(), moje_klient_id() to authenticated;

-- Edge Function sprava-uctu (service_role) čte a zapisuje profily
grant select, insert, update, delete on profily to service_role;

commit;

select (select count(*) from profily where role = 'admin') as admini, (select count(*) from nastaveni) as nastaveni;
